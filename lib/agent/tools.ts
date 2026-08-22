import type { RunState, Plan, ApprovalBrief } from '@/lib/types';
import type { ToolSpec } from './llm';
import { computeCoverage } from '@/lib/solve/coverage';
import { solveRecovery, type Quote } from '@/lib/solve/recovery';
import { costOfDelay } from '@/lib/solve/costOfDelay';
import { parseCommitment, verifyClaim } from '@/lib/solve/claims';
import { addMinutes } from './clock';
import { composeOutbound, deliverIfEnabled } from '@/lib/sim/mail';

/** Simulated minutes each tool costs. Reading is cheap, acting is expensive,
 *  and the deterministic solvers are FREE — so thinking costs nothing and
 *  committing costs time, exactly as it does in a real plant. */
export const CLOCK_COST: Record<string, number> = {
  get_inventory: 5,
  get_purchase_orders: 5,
  get_suppliers: 5,
  get_production_schedule: 5,
  get_messages: 5,
  get_shipment_events: 10,
  check_budget: 5,
  compute_coverage: 0,
  solve_recovery: 0,
  cost_of_delay: 0,
  send_supplier_message: 15,
  request_rfq: 30,
  erp_update: 10,
  request_approval: 10,
  reschedule_production: 10,
};

export const TOOL_SCHEMAS: ToolSpec[] = [
  {
    name: 'get_inventory',
    description: 'Current ERP inventory. NOTE: the ERP view can be stale or overstated — reconcile it, do not trust it alone.',
    input_schema: { type: 'object', properties: { component_id: { type: 'string' } } },
  },
  {
    name: 'get_purchase_orders',
    description: 'Open and historical purchase orders. The `trusted` flag is false where a backing supplier claim failed verification.',
    input_schema: { type: 'object', properties: { component_id: { type: 'string' }, status: { type: 'string' } } },
  },
  {
    name: 'get_suppliers',
    description: 'Supplier catalogue for a component: price, lead time, quality, reliability, certifications, MOQ. Catalogue figures, not a live quote.',
    input_schema: { type: 'object', properties: { component_id: { type: 'string' } }, required: ['component_id'] },
  },
  {
    name: 'get_production_schedule',
    description: 'Production orders with deadlines, priorities, revenue value and whether each may be rescheduled.',
    input_schema: { type: 'object', properties: { component_id: { type: 'string' } } },
  },
  {
    name: 'get_messages',
    description: 'Supplier correspondence. Inbound messages arrive with a parsed commitment showing whether the supplier actually committed to anything.',
    input_schema: { type: 'object', properties: { supplier_id: { type: 'string' } } },
  },
  {
    name: 'get_shipment_events',
    description: 'Carrier scan events for a purchase order. This is the independent evidence source — use it to check any supplier claim that goods have shipped.',
    input_schema: { type: 'object', properties: { po_id: { type: 'string' } }, required: ['po_id'] },
  },
  {
    name: 'check_budget',
    description: 'Whether an action can proceed autonomously or needs human approval.',
    input_schema: {
      type: 'object',
      properties: { action: { type: 'string' }, estimated_cost: { type: 'number' } },
      required: ['action', 'estimated_cost'],
    },
  },
  {
    name: 'compute_coverage',
    description: 'DETERMINISTIC. Days of production cover for a component. Reconciles every stock signal and uses the most pessimistic. Returns any discrepancy, affected production orders and the shortfall. Call this for every stock number you use — do not calculate it yourself.',
    input_schema: {
      type: 'object',
      properties: { component_id: { type: 'string' }, use_safety_stock: { type: 'boolean' } },
      required: ['component_id'],
    },
  },
  {
    name: 'solve_recovery',
    description: 'DETERMINISTIC. Given a component and its shortfall, returns the three best recovery plans ranked by continuity probability and cost. Applies the certification and quality gate first, considers splitting across up to three suppliers, evaluates expedite options, and considers delaying low-priority production. Returns full arithmetic and every rejected option with its reason.',
    input_schema: {
      type: 'object',
      properties: {
        component_id: { type: 'string' },
        include_expedite: { type: 'boolean', description: 'Default true. Set false to force non-expedited plans.' },
      },
      required: ['component_id'],
    },
  },
  {
    name: 'cost_of_delay',
    description: 'DETERMINISTIC. For a plan, compares the cost of buying speed (expedite fees plus price premium) against the cost of the delay it avoids (downtime plus expected revenue loss). Use before choosing to expedite.',
    input_schema: {
      type: 'object',
      properties: { plan_id: { type: 'string' } },
      required: ['plan_id'],
    },
  },
  {
    name: 'send_supplier_message',
    description: 'Send an email to a supplier. Use to demand a firm date and quantity when a reply is vague, or to challenge a claim. The reply arrives after a delay.',
    input_schema: {
      type: 'object',
      properties: { supplier_id: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' } },
      required: ['supplier_id', 'subject', 'body'],
    },
  },
  {
    name: 'request_rfq',
    description: 'Request a live quote from a supplier for a quantity by a date. Returns price, availability, delivery days and expedite terms.',
    input_schema: {
      type: 'object',
      properties: {
        supplier_id: { type: 'string' }, component_id: { type: 'string' },
        quantity: { type: 'number' }, by_date: { type: 'string' },
      },
      required: ['supplier_id', 'component_id', 'quantity'],
    },
  },
  {
    name: 'erp_update',
    description: 'Write to the ERP. Use execute_plan to raise the purchase orders for a costed recovery plan — that is how orders get created; there is no separate create_po. Also marks a PO delayed or untrusted, attaches a note, or sets a risk status.',
    input_schema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['mark_po_delayed', 'distrust_po', 'attach_note', 'set_risk_status', 'execute_plan'],
        },
        po_id: { type: 'string' },
        plan_id: { type: 'string' },
        risk_id: { type: 'string' },
        status: { type: 'string' },
        note: { type: 'string' },
      },
      required: ['action'],
    },
  },
  {
    name: 'request_approval',
    description: 'Escalate to a human. REJECTED unless the brief is complete: recommended action, total cost, overage versus threshold, impact if approved, impact if rejected, alternatives considered with reasons, and residual risk. Escalate only when a business rule requires it — never to avoid deciding.',
    input_schema: {
      type: 'object',
      properties: {
        risk_id: { type: 'string' },
        plan_id: { type: 'string' },
        recommended_action: { type: 'string' },
        total_cost: { type: 'number' },
        impact_if_approved: { type: 'string' },
        impact_if_rejected: { type: 'string' },
        alternatives_considered: {
          type: 'array',
          items: {
            type: 'object',
            properties: { label: { type: 'string' }, cost: { type: 'number' }, why_not: { type: 'string' } },
            required: ['label', 'why_not'],
          },
        },
        residual_risk: { type: 'string' },
      },
      required: ['risk_id', 'plan_id', 'recommended_action', 'total_cost',
                 'impact_if_approved', 'impact_if_rejected', 'alternatives_considered', 'residual_risk'],
    },
  },
  {
    name: 'reschedule_production',
    description: 'Delay a production order. Fails if the order does not permit rescheduling. Often cheaper than expediting.',
    input_schema: {
      type: 'object',
      properties: { production_order_id: { type: 'string' }, delay_days: { type: 'number' } },
      required: ['production_order_id', 'delay_days'],
    },
  },
];

type Args = Record<string, any>;

export interface ToolOutcome {
  result: unknown;
  /** Side-effect headline worth its own audit line, if any. */
  event?: { kind: 'contradiction' | 'discrepancy' | 'escalation' | 'decision'; headline: string };
}

export async function executeTool(run: RunState, name: string, args: Args): Promise<ToolOutcome> {
  switch (name) {
    // ── READ ────────────────────────────────────────────────────────────────
    case 'get_inventory': {
      const rows = run.components
        .filter((c) => !args.component_id || c.id === args.component_id)
        .map(({ _physicalStock, ...safe }) => safe);   // never leak ground truth
      return { result: rows };
    }

    case 'get_purchase_orders':
      return {
        result: run.purchaseOrders.filter(
          (p) => (!args.component_id || p.componentId === args.component_id) &&
                 (!args.status || p.status === args.status),
        ),
      };

    case 'get_suppliers':
      return {
        result: run.suppliers
          .filter((s) => s.componentId === args.component_id)
          .map(({ _persona, _trueLeadTimeDays, portalToken, ...safe }) => ({
            ...safe,
            effectiveReliability: run.supplierMemory[safe.id]?.effectiveReliability ?? safe.reliabilityScore,
            contradictionsOnRecord: run.supplierMemory[safe.id]?.contradictions.length ?? 0,
          })),
      };

    case 'get_production_schedule':
      return {
        result: run.productionOrders.filter(
          (p) => !args.component_id || p.requiredComponent === args.component_id,
        ),
      };

    case 'get_messages': {
      const visible = run.messages
        .filter((m) => m.sentAt <= run.simClock)
        .filter((m) => !args.supplier_id || m.supplierId === args.supplier_id)
        .map((m) => {
          if (m.direction === 'inbound' && !m.parsedCommitment) {
            m.parsedCommitment = parseCommitment(m.body);
          }
          return m;
        });
      return { result: visible };
    }

    case 'get_shipment_events': {
      const events = run.shipmentEvents.filter((e) => e.poId === args.po_id);
      const po = run.purchaseOrders.find((p) => p.id === args.po_id);

      // Auto-verify any outstanding dispatch claim for this PO.
      // Most recent claim wins. If a supplier said it twice, the latest
      // statement is the one they are standing behind.
      const claimMsg = [...run.messages]
        .filter((m) => m.direction === 'inbound' && m.supplierId === po?.supplierId && m.sentAt <= run.simClock)
        .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
        .find((m) => (m.parsedCommitment ?? parseCommitment(m.body)).claims.some((c) => c.kind === 'dispatched'));

      if (claimMsg && po) {
        const parsed = claimMsg.parsedCommitment ?? parseCommitment(claimMsg.body);
        const claim = parsed.claims.find((c) => c.kind === 'dispatched')!;
        const v = verifyClaim(claim, run.shipmentEvents, po.id);
        if (v.contradicted) {
          const mem = ensureMemory(run, po.supplierId);
          const already = mem.contradictions.some((c) => c.claim === claim.raw);
          if (!already) {
            mem.contradictions.push({ claim: claim.raw, evidence: v.evidence, atISO: run.simClock });
            mem.effectiveReliability = Math.round(mem.effectiveReliability * 0.6 * 100) / 100;
            po.trusted = false;
            return {
              result: { events, verification: v, po_now_untrusted: true, supplier_reliability: mem.effectiveReliability },
              event: {
                kind: 'contradiction',
                headline: `${po.supplierId} claimed "${claim.raw}" — ${v.evidence} Reliability cut to ${mem.effectiveReliability}. ${po.id} excluded from coverage. Alternate sourcing CONTINUES.`,
              },
            };
          }
        }
        return { result: { events, verification: v } };
      }
      return { result: { events } };
    }

    case 'check_budget': {
      const cost = Number(args.estimated_cost ?? 0);
      const remaining = run.budget.emergencyTotal - run.budget.spent;
      return {
        result: {
          action: args.action,
          estimated_cost: cost,
          approval_required: cost > run.budget.autonomousThreshold,
          approval_reason: cost > run.budget.autonomousThreshold
            ? `Cost exceeds autonomous purchase threshold of ${run.budget.autonomousThreshold}`
            : null,
          remaining_emergency_budget: remaining,
          within_total_budget: cost <= remaining,
        },
      };
    }

    // ── SOLVE (deterministic, free) ─────────────────────────────────────────
    case 'compute_coverage': {
      const component = run.components.find((c) => c.id === args.component_id);
      if (!component) return { result: { error: `Unknown component ${args.component_id}` } };
      const cov = computeCoverage({
        component,
        purchaseOrders: run.purchaseOrders,
        productionOrders: run.productionOrders,
        nowISO: run.simClock,
        useSafetyStock: args.use_safety_stock ?? false,
      });
      return {
        result: cov,
        event: cov.discrepancy > 0
          ? { kind: 'discrepancy', headline: cov.discrepancyDetail! }
          : undefined,
      };
    }

    case 'solve_recovery': {
      const component = run.components.find((c) => c.id === args.component_id);
      if (!component) return { result: { error: `Unknown component ${args.component_id}` } };

      const cov = computeCoverage({
        component, purchaseOrders: run.purchaseOrders,
        productionOrders: run.productionOrders, nowISO: run.simClock,
      });

      const includeExpedite = args.include_expedite ?? true;
      const quotes: Quote[] = run.suppliers
        .filter((s) => s.componentId === component.id)
        .map((s) => ({
          supplierId: s.id,
          supplierName: s.name,
          unitPrice: s.unitPrice,
          quantityAvailable: s.availableQuantity,
          deliveryDays: s.leadTimeDays,
          minOrderQuantity: s.minOrderQuantity,
          qualityScore: s.qualityScore,
          reliabilityScore: run.supplierMemory[s.id]?.effectiveReliability ?? s.reliabilityScore,
          certifications: s.certifications,
          expediteAvailable: includeExpedite && s.expediteAvailable,
          expediteFee: s.expediteFee,
          expediteDaysSaved: s.expediteDaysSaved,
        }));

      const out = solveRecovery({
        componentId: component.id,
        nowISO: run.simClock,
        onHand: cov.availableForProduction,
        trustedInbound: cov.trustedInbound,
        productionOrders: run.productionOrders,
        quotes,
        constraints: {
          requiredCerts: component.requiredCerts,
          minQualityScore: component.minQualityScore,
          budgetRemaining: run.budget.emergencyTotal - run.budget.spent,
          autonomousThreshold: run.budget.autonomousThreshold,
        },
        baselineUnitPrice: component.unitCostBaseline,
        seed: run.seed,
      });

      // Persist plans so later tools can reference them by id.
      for (const p of out.plans) {
        if (!run.plans.find((x) => x.id === p.id)) run.plans.push(p);
        else run.plans[run.plans.findIndex((x) => x.id === p.id)] = p;
      }

      return { result: { plans: out.plans, rejected_options: out.rejectedOptions, shortfall_units: out.shortfallUnits } };
    }

    case 'cost_of_delay': {
      const plan = run.plans.find((p) => p.id === args.plan_id);
      if (!plan) return { result: unknownPlan(run, String(args.plan_id)) };
      const component = run.components.find((c) => c.id === plan.componentId)!;
      const affected = run.productionOrders.filter((o) => o.requiredComponent === plan.componentId);
      return {
        result: costOfDelay({
          plan,
          baselineUnitPrice: component.unitCostBaseline,
          affectedOrders: affected,
          nowISO: run.simClock,
        }),
      };
    }

    // ── ACT ─────────────────────────────────────────────────────────────────
    case 'send_supplier_message': {
      const supplier = run.suppliers.find((s) => s.id === args.supplier_id);
      if (!supplier) return { result: { error: `Unknown supplier ${args.supplier_id}` } };
      const outbound = composeOutbound(run, supplier, String(args.subject), String(args.body));
      run.messages.push(outbound);
      const delivery = await deliverIfEnabled(outbound);
      if (delivery.attempted) outbound.delivered = { ok: delivery.ok, detail: delivery.detail };
      const mem = ensureMemory(run, supplier.id);
      mem.promisesMade += 1;
      return {
        result: {
          sent: true,
          to: `${supplier.name} <${supplier.email}>`,
          subject: outbound.subject,
          delivered_externally: delivery.attempted ? delivery.ok : false,
          note: 'Reply will arrive after a delay — check get_messages on a later cycle.',
        },
      };
    }

    case 'request_rfq': {
      const s = run.suppliers.find((x) => x.id === args.supplier_id && x.componentId === args.component_id);
      if (!s) return { result: { error: `${args.supplier_id} does not supply ${args.component_id}` } };
      const qty = Math.min(Number(args.quantity ?? 0), s.availableQuantity);
      return {
        result: {
          supplier_id: s.id,
          supplier_name: s.name,
          component_id: s.componentId,
          quantity_available: s.availableQuantity,
          quantity_quoted: qty,
          unit_price: s.unitPrice,
          delivery_days: s.leadTimeDays,
          min_order_quantity: s.minOrderQuantity,
          quality_score: s.qualityScore,
          certifications: s.certifications,
          expedite_available: s.expediteAvailable,
          expedite_fee: s.expediteFee,
          expedite_days_saved: s.expediteDaysSaved,
          quote_valid_hours: 6,
        },
      };
    }

    case 'erp_update':
      return erpUpdate(run, args);

    case 'request_approval': {
      // One open request per risk. Re-escalating something a human is already
      // looking at spends tool budget and tells them nothing new.
      const outstanding = run.approvals.find(
        (a) => a.brief.riskId === args.risk_id && a.decision === 'pending',
      );
      if (outstanding) {
        return {
          result: {
            rejected: true,
            reason: `${outstanding.id} is already awaiting a human decision for ${args.risk_id}. Work another risk until it is answered.`,
          },
        };
      }

      const missing = ['risk_id', 'plan_id', 'recommended_action', 'total_cost',
                       'impact_if_approved', 'impact_if_rejected', 'residual_risk']
        .filter((k) => args[k] === undefined || args[k] === null || args[k] === '');
      if (!Array.isArray(args.alternatives_considered) || args.alternatives_considered.length === 0) {
        missing.push('alternatives_considered');
      }
      if (missing.length) {
        return {
          result: {
            rejected: true,
            reason: `Escalation refused — an approval brief must be a decision, not an alert. Missing: ${missing.join(', ')}.`,
          },
        };
      }

      const brief: ApprovalBrief = {
        riskId: args.risk_id,
        planId: args.plan_id,
        recommendedAction: args.recommended_action,
        totalCost: Number(args.total_cost),
        overageVsThreshold: Math.max(0, Number(args.total_cost) - run.budget.autonomousThreshold),
        impactIfApproved: args.impact_if_approved,
        impactIfRejected: args.impact_if_rejected,
        alternativesConsidered: args.alternatives_considered.map((a: Args) => ({
          label: a.label, cost: Number(a.cost ?? 0), whyNot: a.why_not,
        })),
        residualRisk: args.residual_risk,
        decideByISO: addMinutes(run.simClock, 14 * 60),
      };

      const id = `APR-${String(run.approvals.length + 1).padStart(3, '0')}`;
      run.approvals.push({ id, brief, decision: 'pending', decidedAt: null });
      run.status = 'awaiting_approval';

      const risk = run.risks.find((r) => r.id === args.risk_id);
      if (risk) risk.status = 'escalated';

      return {
        result: { approval_id: id, status: 'pending', note: 'Awaiting a human decision. Continue working other risks.' },
        event: {
          kind: 'escalation',
          headline: `Approval requested — ${brief.recommendedAction} at ₹${brief.totalCost.toLocaleString('en-IN')}, ₹${brief.overageVsThreshold.toLocaleString('en-IN')} over threshold`,
        },
      };
    }

    case 'reschedule_production': {
      const o = run.productionOrders.find((p) => p.id === args.production_order_id);
      if (!o) return { result: { error: `Unknown production order ${args.production_order_id}` } };
      if (!o.rescheduleAllowed) {
        const movable = run.productionOrders
          .filter((p) => p.rescheduleAllowed && p.requiredComponent === o.requiredComponent)
          .map((p) => `${p.id} (${p.priority})`);
        return {
          result: {
            ok: false,
            reason: `${o.id} is ${o.priority} priority and is fixed — it cannot be moved.`,
            orders_that_can_move: movable.length ? movable : 'none for this component',
          },
        };
      }
      const days = Number(args.delay_days ?? 0);
      o.deadline = new Date(new Date(o.deadline).getTime() + days * 86400000).toISOString();
      o.rescheduledByDays += days;
      return {
        result: { ok: true, production_order_id: o.id, new_deadline: o.deadline, delayed_by_days: days },
        event: { kind: 'decision', headline: `${o.id} delayed ${days}d to ${o.deadline.slice(0, 10)} — frees cover for higher-priority demand` },
      };
    }

    default:
      return { result: { error: `Unknown tool ${name}` } };
  }
}

function erpUpdate(run: RunState, args: Args): ToolOutcome {
  switch (args.action) {
    case 'mark_po_delayed': {
      const po = run.purchaseOrders.find((p) => p.id === args.po_id);
      if (!po) return { result: { error: `Unknown PO ${args.po_id}` } };
      po.status = 'delayed';
      return { result: { ok: true, po_id: po.id, status: po.status } };
    }
    case 'distrust_po': {
      const po = run.purchaseOrders.find((p) => p.id === args.po_id);
      if (!po) return { result: { error: `Unknown PO ${args.po_id}` } };
      po.trusted = false;
      return {
        result: { ok: true, po_id: po.id, trusted: false },
        event: { kind: 'decision', headline: `${po.id} excluded from coverage — backing claim unverified` },
      };
    }
    case 'execute_plan': {
      const plan = run.plans.find((p) => p.id === args.plan_id);
      if (!plan) return { result: unknownPlan(run, String(args.plan_id)) };
      if (plan.requiresApproval) {
        const approved = run.approvals.find((a) => a.brief.planId === plan.id && a.decision === 'approved');
        if (!approved) {
          return { result: { ok: false, reason: `${plan.id} costs ₹${plan.totalCost.toLocaleString('en-IN')}, above the ₹${run.budget.autonomousThreshold.toLocaleString('en-IN')} autonomous threshold. Request approval first.` } };
        }
      }
      const created: string[] = [];
      for (const a of plan.allocations) {
        const id = `PO-${9000 + run.purchaseOrders.length}`;
        run.purchaseOrders.push({
          id,
          componentId: plan.componentId,
          supplierId: a.supplierId,
          quantity: a.qty,
          expectedDelivery: new Date(new Date(run.simClock).getTime() + a.arrivesDay * 86400000).toISOString(),
          status: 'open',
          unitPrice: a.unitPrice,
          totalValue: a.lineCost,
          trusted: true,
          createdBy: 'agent',
        });
        run.shipmentEvents.push({ poId: id, event: 'label_created', occurredAt: run.simClock });
        created.push(id);
      }
      for (const c of plan.productionChanges) {
        const o = run.productionOrders.find((p) => p.id === c.productionOrderId);
        if (o?.rescheduleAllowed) {
          o.deadline = new Date(new Date(o.deadline).getTime() + c.byDays * 86400000).toISOString();
          o.rescheduledByDays += c.byDays;
        }
      }
      run.budget.spent += plan.totalCost;
      const risk = run.risks.find((r) => r.planId === plan.id) ?? run.risks.find((r) => r.componentId === plan.componentId);
      if (risk) { risk.status = 'executing'; risk.planId = plan.id; }
      return {
        result: { ok: true, purchase_orders_created: created, budget_spent: run.budget.spent },
        event: {
          kind: 'decision',
          headline: `Executed ${plan.id} — ${created.join(', ')} raised, ₹${plan.totalCost.toLocaleString('en-IN')} committed, continuity ${plan.continuityProbability.toFixed(2)}`,
        },
      };
    }
    case 'set_risk_status': {
      const r = run.risks.find((x) => x.id === args.risk_id);
      if (!r) return { result: { error: `Unknown risk ${args.risk_id}` } };
      r.status = args.status;
      return { result: { ok: true, risk_id: r.id, status: r.status } };
    }
    case 'attach_note': {
      const r = run.risks.find((x) => x.id === args.risk_id);
      if (r && args.note) r.openQuestions.push(args.note);
      return { result: { ok: true } };
    }
    default:
      return {
        result: {
          error: `There is no erp_update action "${args.action}".`,
          valid_actions: ['mark_po_delayed', 'distrust_po', 'attach_note', 'set_risk_status', 'execute_plan'],
          hint: 'To raise purchase orders, cost a plan with solve_recovery and then call execute_plan.',
        },
      };
  }
}

/**
 * A plan id the agent remembers but the world no longer holds.
 *
 * Plans are discarded whenever the world changes underneath them — an
 * injection, a spreadsheet edit — but the agent's own recent-actions window
 * still mentions them, and it spent five consecutive cycles trying to execute
 * one that had been cleared. Refusing is not enough; the refusal has to say
 * what to do instead.
 */
function unknownPlan(run: RunState, planId: string) {
  const live = run.plans.filter((p) => p.feasible);
  return {
    error: `Plan ${planId} no longer exists — it was discarded when the world changed beneath it.`,
    plans_available_now: live.length
      ? live.map((p) => ({ id: p.id, component: p.componentId, cost: p.totalCost, requires_approval: p.requiresApproval }))
      : [],
    hint: live.length
      ? 'Use one of the plans listed above.'
      : 'Call solve_recovery to cost fresh plans before trying to execute one.',
  };
}

export function ensureMemory(run: RunState, supplierId: string) {
  if (!run.supplierMemory[supplierId]) {
    const s = run.suppliers.find((x) => x.id === supplierId);
    run.supplierMemory[supplierId] = {
      supplierId,
      promisesMade: 0,
      promisesKept: 0,
      vagueResponses: 0,
      contradictions: [],
      effectiveReliability: s?.reliabilityScore ?? 0.8,
    };
  }
  return run.supplierMemory[supplierId];
}

export function planSummary(p: Plan) {
  return {
    id: p.id,
    total_cost: p.totalCost,
    cost_delta_pct: p.costDeltaPct,
    continuity_probability: p.continuityProbability,
    requires_approval: p.requiresApproval,
    allocations: p.allocations.map((a) => `${a.supplierName} ${a.qty}u @₹${a.unitPrice} day ${a.arrivesDay}${a.expedited ? ' (expedited)' : ''}`),
    production_changes: p.productionChanges.map((c) => `${c.productionOrderId} +${c.byDays}d`),
  };
}
