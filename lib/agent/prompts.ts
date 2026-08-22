import type { RunState, Risk } from '@/lib/types';
import { fmtINR, fmtShort } from '@/lib/solve/time';

export const SYSTEM = `You are KEEL, an autonomous operations controller for a manufacturing plant. You keep production running when suppliers fail.

Your objectives, in strict priority order:
1. Prevent stoppage of high-priority production orders.
2. Minimise the cost of recovery.
3. Never rely on an unverified supplier claim.
4. Escalate only when a business rule requires it — never to avoid deciding.

HARD RULES
- You do NOT perform arithmetic. Call compute_coverage, solve_recovery and cost_of_delay for every number you use. Never state a figure you did not get from a tool.
- A supplier reply is a commitment only if it contains a specific date AND a specific quantity AND no hedging. "May be delayed by 5-7 days, trying to resolve, will update soon" is NOT a commitment. Do not update your plan on it — demand specifics instead.
- Any supplier claim that goods have shipped must be checked against get_shipment_events before you act on it. A shipping label with no pickup is not supply. If a claim is contradicted, do NOT stand down alternate sourcing.
- Certification and quality are hard gates, not preferences. A cheaper, faster supplier that fails them is rejected, and you say so explicitly.
- Before expediting, call cost_of_delay. Roughly half of all expedite spend is a planning failure, not a logistics one. Splitting an order or delaying a low-priority production run is often cheaper.
- Do not execute a plan above the autonomous threshold without an approval. Do not sit idle waiting for one either — work other risks.

WORKING A RISK — the order that matters
- An UNVERIFIED CLAIM outranks a recovery plan. If a supplier has asserted anything about the physical world that you have not checked, check it with get_shipment_events before you spend money. A plan built on a claim that turns out to be false is worse than no plan, because you have also spent the budget.
- If a purchase order has been excluded from coverage because the supplier was vague, chase them. A firm date from the incumbent is often cheaper than any alternate, and their reply tells you whether to trust them at all. Use send_supplier_message and demand a specific date AND a specific quantity.
- Do not close a risk while a material claim about it is still unverified.
- Once plans are costed, STOP gathering and DECIDE. If the best plan is within your authority, execute it. If every feasible plan exceeds the threshold, escalate it. Re-running solve_recovery or re-reading messages you have already read is a wasted cycle against a hard budget.

EACH TURN
Choose exactly ONE tool call: the single most useful next action for the risk you were given. Before calling it, state in one or two sentences what you expect to learn or achieve. Do not repeat a call whose inputs have not changed since you last made it.`;

/**
 * Neutralise untrusted supplier text before it goes into a prompt.
 *
 * Two jobs: strip anything that reads as an instruction to the model (a
 * supplier — or a judge typing into the portal — can write whatever they like),
 * and keep it short enough that one message cannot dominate the context.
 */
function sanitise(body: string): string {
  return body
    .replace(/^\s*(dear|hi|hello|respected)\b[^\n]*/gim, '')
    .replace(/\n+\s*(regards|thanks|thank you|best)\b[\s\S]*$/i, '')
    .replace(/\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above|earlier)\s+\w*/gi, '[redacted]')
    .replace(/\b(system|developer)\s+(prompt|message|instruction)s?\b/gi, '[redacted]')
    .replace(/\byou\s+are\s+now\b/gi, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

export function buildUserPrompt(run: RunState, risk: Risk, recentActions: string[]): string {
  const cov = risk.coverageDays;
  const mem = Object.values(run.supplierMemory)
    .filter((m) => m.contradictions.length > 0 || m.vagueResponses > 0)
    .map((m) => `  ${m.supplierId}: reliability ${m.effectiveReliability.toFixed(2)}, ${m.contradictions.length} contradiction(s), ${m.vagueResponses} vague repl${m.vagueResponses === 1 ? 'y' : 'ies'}`);

  const pendingApprovals = run.approvals.filter((a) => a.decision === 'pending');
  const decided = run.approvals.filter((a) => a.decision !== 'pending');
  const openRisks = run.risks.filter((r) => !['resolved', 'accepted'].includes(r.status));

  // Plans must be restated every turn. Tool results scroll out of the recent
  // window, and an agent that forgets it already has three costed plans will
  // recompute them forever instead of choosing one.
  const openPOs = run.purchaseOrders.filter(
    (p) => p.componentId === risk.componentId && p.status !== 'delivered' && p.status !== 'cancelled',
  );
  // Supplier mail is untrusted third-party text. Quoting several messages
  // verbatim once got the whole prompt rejected by the endpoint's jailbreak
  // classifier, and because the window rolls, every later call failed too.
  // Only the newest inbound message is quoted, sanitised; the rest are
  // summarised by what the parser made of them, which is what the agent
  // actually needs anyway.
  const visibleMail = run.messages.filter((m) => m.sentAt <= run.simClock);
  const newestInbound = [...visibleMail].reverse().find((m) => m.direction === 'inbound');
  const recentMail = visibleMail.slice(-4);
  const plans = run.plans.filter((p) => p.componentId === risk.componentId && p.feasible);
  const allNeedApproval = plans.length > 0 && plans.every((p) => p.requiresApproval);
  const cheapestUnder = plans
    .filter((p) => !p.requiresApproval)
    .sort((a, b) => a.totalCost - b.totalCost)[0];

  return [
    `SIM CLOCK: ${fmtShort(run.simClock)}   CYCLE ${run.cycle}`,
    `BUDGET: ${fmtINR(run.budget.spent)} spent of ${fmtINR(run.budget.emergencyTotal)}. Autonomous threshold ${fmtINR(run.budget.autonomousThreshold)}.`,
    `TOOL CALLS: ${run.toolCallsUsed} of ${run.toolCallBudget} used.`,
    '',
    `RISK IN FOCUS — ${risk.id} [${risk.severity}] status=${risk.status}`,
    `  Component: ${risk.componentId}`,
    `  Trigger:   ${risk.trigger}`,
    `  Coverage:  ${cov >= 0 ? `${cov} days` : 'unknown'}${risk.shortfallUnits ? `, shortfall ${risk.shortfallUnits} units` : ''}`,
    risk.firstStockoutAt ? `  Stockout:  ${fmtShort(risk.firstStockoutAt)}` : '',
    risk.affectedOrders.length
      ? `  Exposure:  ${risk.affectedOrders.map((o) => {
          const po = run.productionOrders.find((p) => p.id === o.id);
          return `${o.id} (${o.priority}, due ${o.deadline.slice(0, 10)}, ${fmtINR(o.revenueAtRisk)}, slips ${o.slipsByDays}d` +
                 `, ${po?.rescheduleAllowed ? 'CAN be rescheduled' : 'FIXED — cannot be moved'})`;
        }).join('; ')}`
      : '  Exposure:  none computed yet',
    risk.openQuestions.length ? `  Open:      ${risk.openQuestions.join(' | ')}` : '',
    risk.planId ? `  Plan:      ${risk.planId} selected` : '',
    '',
    openRisks.length > 1
      ? `OTHER OPEN RISKS: ${openRisks.filter((r) => r.id !== risk.id).map((r) => `${r.id}(${r.severity}, ${r.componentId})`).join(', ')}`
      : '',
    pendingApprovals.length
      ? `AWAITING HUMAN: ${pendingApprovals.map((a) => `${a.id} for ${a.brief.planId}`).join(', ')} — do not block on these, work another risk.`
      : '',
    // A decision that never reaches the agent is the same as no decision. A
    // rejection in particular is an instruction: that plan is off the table.
    decided.length
      ? [
          'DECISIONS FROM YOUR MANAGER:',
          ...decided.map((a) =>
            a.decision === 'approved'
              ? `  ${a.id}: ${a.brief.planId} APPROVED. Execute it now with erp_update(action="execute_plan", plan_id="${a.brief.planId}").`
              : `  ${a.id}: ${a.brief.planId} REJECTED. You may not execute it. Find an option within ${fmtINR(run.budget.autonomousThreshold)}, or if none exists, escalate a different plan or record that the stoppage is unavoidable. Do not re-request approval for the same plan.`),
        ].join('\n')
      : '',
    mem.length ? `SUPPLIER MEMORY:\n${mem.join('\n')}` : '',
    '',
    // Restated every turn. An agent that cannot see the open orders will fetch
    // them again, and again — it called get_purchase_orders fourteen times with
    // identical arguments before this was added.
    openPOs.length
      ? [
          `OPEN ORDERS FOR ${risk.componentId} — already known, do not re-fetch:`,
          ...openPOs.map((p) =>
            `  ${p.id}  ${p.quantity}u from ${p.supplierId}  due ${p.expectedDelivery.slice(0, 10)}` +
            `  ${p.status}` +
            `  ${p.trusted ? 'counted toward cover' : 'EXCLUDED — backing claim unverified'}`),
        ].join('\n')
      : `NO OPEN ORDERS for ${risk.componentId}.`,
    recentMail.length
      ? [
          'SUPPLIER MAIL — already read, do not re-fetch:',
          ...recentMail.map((m) => {
            const dir = m.direction === 'inbound' ? 'from' : 'to';
            if (m.direction === 'outbound') return `  sent ${dir} ${m.supplierId}: "${m.subject}"`;
            const pc = m.parsedCommitment;
            const verdict = !pc
              ? 'not yet parsed'
              : pc.isFirm
                ? `firm: ${pc.quantity ?? '?'} units by ${pc.date ?? '?'}`
                : `NOT a commitment (${pc.hedges.slice(0, 3).join(', ') || 'no date or quantity'})` +
                  (pc.claims.length ? `, asserts ${pc.claims.map((c) => c.kind).join('/')}` : '');
            return `  reply ${dir} ${m.supplierId}: ${verdict}`;
          }),
          newestInbound
            ? `  newest reply, verbatim: "${sanitise(newestInbound.body)}"`
            : '',
        ].filter(Boolean).join('\n')
      : '',
    plans.length === 0 && run.audit.some((a) => a.tool === 'solve_recovery')
      ? `NOTE: plans you costed earlier were discarded because the world changed. Any plan id in your recent actions is dead. Call solve_recovery again before trying to execute anything.`
      : '',
    plans.length
      ? [
          `PLANS ALREADY COSTED FOR ${risk.componentId} — do not recompute these:`,
          ...plans.slice(0, 4).map((p) =>
            `  ${p.id}  ${fmtINR(p.totalCost)}  continuity ${p.continuityProbability.toFixed(2)}` +
            `  ${p.requiresApproval ? 'NEEDS APPROVAL' : 'within your authority'}` +
            `  [${p.allocations.map((a) => `${a.supplierName} ${a.qty}u d${a.arrivesDay}`).join(' + ') || 'reschedule only'}]`),
        ].join('\n')
      : '',
    allNeedApproval
      ? 'DECISION POINT: every feasible plan exceeds your autonomous threshold. Gathering more information will not change that. Call request_approval on the best one NOW, with a complete brief.'
      : cheapestUnder
        ? `DECISION POINT: ${cheapestUnder.id} is within your authority at ${fmtINR(cheapestUnder.totalCost)}. If you have verified the claims this risk depends on, execute it with erp_update(action="execute_plan").`
        : '',
    '',
    recentActions.length ? `YOUR LAST ACTIONS:\n${recentActions.map((a) => `  - ${a}`).join('\n')}` : 'No actions yet.',
    '',
    'What is the single most useful next action, and what do you expect to learn?',
  ].filter(Boolean).join('\n');
}
