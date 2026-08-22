import type { RunState, AuditEntry } from '@/lib/types';
import { TOOL_SCHEMAS, CLOCK_COST, executeTool } from './tools';
import { callPlanner, llmConfigured } from './llm';
import { SYSTEM, buildUserPrompt } from './prompts';
import { perceive, invalidateExpiredAssumptions, mostUrgent } from './register';
import { generateSupplierReply, scheduleReply } from '@/lib/sim/personas';
import { addMinutes } from './clock';


export interface TickResult {
  cycle: number;
  idle: boolean;
  riskId: string | null;
  reasoning: string;
  tool: string | null;
  args: unknown;
  result: unknown;
  headlines: string[];
  done: boolean;
}

/**
 * A prompt containing nothing but identifiers and numbers this system produced.
 *
 * Untrusted text — a supplier's email, or whatever a person typed into the
 * portal — can be rejected by the endpoint's safety classifier, and once it is
 * in the rolling window every later call fails. This is the floor: it cannot be
 * filtered, so a cycle can always proceed.
 */
function skeletonPrompt(run: RunState, risk: { id: string; componentId: string; severity: string; coverageDays: number; shortfallUnits: number; status: string }): string {
  const plans = run.plans.filter((p) => p.componentId === risk.componentId && p.feasible);
  return [
    `CYCLE ${run.cycle}. TOOL CALLS ${run.toolCallsUsed}/${run.toolCallBudget}.`,
    `BUDGET spent ${run.budget.spent} of ${run.budget.emergencyTotal}, autonomous limit ${run.budget.autonomousThreshold}.`,
    `RISK ${risk.id} severity=${risk.severity} component=${risk.componentId}`,
    `  coverage_days=${risk.coverageDays} shortfall_units=${risk.shortfallUnits} status=${risk.status}`,
    plans.length
      ? 'PLANS:\n' + plans.slice(0, 3).map((p) =>
          `  ${p.id} cost=${p.totalCost} continuity=${p.continuityProbability} approval=${p.requiresApproval}`).join('\n')
      : 'PLANS: none costed yet.',
    'Choose one tool.',
  ].join('\n');
}

function audit(run: RunState, e: Omit<AuditEntry, 'id' | 'cycle' | 'simClock'>): void {
  run.audit.push({ id: run.audit.length + 1, cycle: run.cycle, simClock: run.simClock, ...e });
}

/**
 * One cycle. One HTTP request.
 *
 * Deliberately not a long-running loop: a serverless function would time out,
 * the run would not be resumable, and — the part that actually matters — the
 * console would show a wall of text appearing at once instead of an agent
 * visibly thinking one step at a time.
 */
export async function tick(run: RunState): Promise<TickResult> {
  run.cycle += 1;

  // ── 1. PERCEIVE ─────────────────────────────────────────────────────────
  const headlines = [...(await perceive(run)), ...invalidateExpiredAssumptions(run)];
  for (const h of headlines) {
    audit(run, {
      riskId: null,
      kind: h.startsWith('RISK OPENED') ? 'detection' : h.includes('reopened') ? 'replan' : 'detection',
      headline: h,
    });
  }

  // ── 2. SELECT ───────────────────────────────────────────────────────────
  const risk = mostUrgent(run);
  if (!risk) {
    run.status = 'done';
    audit(run, { riskId: null, kind: 'decision', headline: 'No open risks remain — production is covered.' });
    return { cycle: run.cycle, idle: true, riskId: null, reasoning: 'No open risks.', tool: null, args: null, result: null, headlines, done: true };
  }

  if (run.toolCallsUsed >= run.toolCallBudget) {
    run.status = 'done';
    audit(run, { riskId: risk.id, kind: 'decision', headline: `Tool-call budget exhausted at ${run.toolCallsUsed}. Stopping.` });
    return { cycle: run.cycle, idle: true, riskId: risk.id, reasoning: 'Budget exhausted.', tool: null, args: null, result: null, headlines, done: true };
  }

  // ── 3. REASON — the only LLM call in the cycle ──────────────────────────
  const recent = run.audit
    .filter((a) => a.kind === 'tool_call')
    .slice(-5)
    .map((a) => `${a.tool}(${JSON.stringify(a.args).slice(0, 120)}) → ${JSON.stringify(a.result).slice(0, 160)}`);

  if (!llmConfigured()) {
    audit(run, { riskId: risk.id, kind: 'reasoning', headline: 'No LLM configured — set LLM_API_KEY in .env.local' });
    return { cycle: run.cycle, idle: true, riskId: risk.id, reasoning: 'LLM not configured.', tool: null, args: null, result: null, headlines, done: true };
  }

  // Both model calls go out together. The planner is the one on the critical
  // path; the supplier's reply is owed from last cycle and nothing waits on it.
  const owed = run.pendingReplies ?? [];
  run.pendingReplies = [];

  /**
   * Every planner call goes through here.
   *
   * The endpoint runs a safety classifier over the prompt, and it intermittently
   * rejects ours — untrusted supplier text in a long prompt full of tool
   * definitions reads to it like an injection attempt. Three tiers, narrowing
   * until something is guaranteed to pass:
   *
   *   1. the full prompt
   *   2. the same prompt with every quoted line removed
   *   3. a brief built only from numbers and identifiers we generated
   *
   * An earlier version guarded only the first call site and left the governor's
   * retry bare, so half a run died to an uncaught rejection. There is one door
   * now, deliberately.
   */
  const plan = async (userPrompt: string, exclude: string[] = []) => {
    const tools = exclude.length
      ? TOOL_SCHEMAS.filter((t) => !exclude.includes(t.name))
      : TOOL_SCHEMAS;
    try {
      return await callPlanner({ system: SYSTEM, user: userPrompt, tools });
    } catch (e) {
      if (!(e as { contentFiltered?: boolean }).contentFiltered) throw e;
      audit(run, {
        riskId: risk.id, kind: 'reasoning',
        headline: 'Prompt rejected by the model safety filter — retried without quoted text',
      });
      const stripped = userPrompt.split('\n').filter((l) => !/verbatim|"/.test(l)).join('\n');
      try {
        return await callPlanner({ system: SYSTEM, user: stripped, tools });
      } catch (e2) {
        if (!(e2 as { contentFiltered?: boolean }).contentFiltered) throw e2;
        audit(run, {
          riskId: risk.id, kind: 'reasoning',
          headline: 'Safety filter rejected the reduced prompt too — falling back to a numeric-only brief',
        });
        return callPlanner({ system: SYSTEM, user: skeletonPrompt(run, risk), tools });
      }
    }
  };

  const [decision, replies] = await Promise.all([
    plan(buildUserPrompt(run, risk, recent)),
    Promise.all(owed.map(async ({ supplierId, subject }) => {
      const supplier = run.suppliers.find((s) => s.id === supplierId);
      if (!supplier || supplier.humanControlled) return null;
      const prompt = [...run.messages].reverse()
        .find((m) => m.supplierId === supplierId && m.direction === 'outbound');
      if (!prompt) return null;
      try {
        const body = await generateSupplierReply(run, supplier, prompt);
        return scheduleReply(run, supplierId, body, subject);
      } catch {
        return scheduleReply(run, supplierId, 'Noted, we will revert shortly.', subject);
      }
    })),
  ]);

  for (const m of replies) if (m) run.messages.push(m);

  if (!decision.tool) {
    audit(run, {
      riskId: risk.id, kind: 'reasoning',
      headline: 'Agent produced no tool call', reasoning: decision.reasoning,
    });
    return {
      cycle: run.cycle, idle: true, riskId: risk.id, reasoning: decision.reasoning,
      tool: null, args: null, result: null, headlines, done: false,
    };
  }


  // ── 3b. GOVERNOR — refuse a repeat, then ask again with that as feedback ─
  // Blocking used to end the cycle. That was a trap: the next cycle presented
  // identical state, the model made the identical choice, and the run burned 15
  // cycles calling one tool 14 times. A refusal is only useful if the model
  // hears it, so it is fed straight back in and the planner runs again.
  const priorCall = (name: string, a: unknown) =>
    run.audit.some((x) => x.kind === 'tool_call' && x.tool === name
      && JSON.stringify(x.args) === JSON.stringify(a));

  // Anything that does not change the world may be refused on repeat. The
  // earlier version keyed this on clock cost, which quietly exempted the
  // deterministic solvers — they cost zero minutes by design — and the agent
  // called compute_coverage four times in a row on identical inputs.
  const MUTATING = ['send_supplier_message', 'request_rfq', 'erp_update',
                    'request_approval', 'reschedule_production'];
  const isReadOnly = (name: string) => !MUTATING.includes(name);

  let toolName = decision.tool;
  let args = decision.args;
  let reasoning = decision.reasoning;
  let blockedNote: string | null = null;

  for (let attempt = 0; attempt < 2 && priorCall(toolName, args) && isReadOnly(toolName); attempt += 1) {
    const previous = [...run.audit].reverse()
      .find((x) => x.kind === 'tool_call' && x.tool === toolName
        && JSON.stringify(x.args) === JSON.stringify(args));

    blockedNote = `${toolName}(${JSON.stringify(args)}) was already called and nothing has changed since`;
    audit(run, {
      riskId: risk.id, kind: 'reasoning',
      headline: `Refused a repeat call to ${toolName} — reusing the earlier result instead`,
      tool: toolName, args,
    });

    // On the second attempt the tool is removed from the schema entirely. Asking
    // nicely twice and getting the same answer means the model will not be
    // talked out of it, and get_shipment_events was called four times on one PO
    // that way.
    const retry = await plan(
      buildUserPrompt(run, risk, recent) +
        `\n\nYOU ALREADY CALLED ${toolName} WITH THESE EXACT ARGUMENTS. ` +
        `Its result was:\n${JSON.stringify(previous?.result ?? {}).slice(0, 700)}\n` +
        `Nothing has changed since. Use that result and choose a different action ` +
        `that moves this risk forward — decide, execute, escalate, or contact a supplier.`,
      attempt === 0 ? [] : [toolName],
    );

    if (!retry.tool) break;
    toolName = retry.tool;
    args = retry.args;
    reasoning = retry.reasoning;
  }

  // ── 4. ACT ──────────────────────────────────────────────────────────────
  const outcome = await executeTool(run, toolName, args);
  run.toolCallsUsed += 1;
  run.simClock = addMinutes(run.simClock, CLOCK_COST[toolName] ?? 5);
  if (risk.status === 'open') risk.status = 'investigating';

  // ── 5. RECORD ───────────────────────────────────────────────────────────
  audit(run, {
    riskId: risk.id,
    kind: 'tool_call',
    headline: blockedNote ? `${toolName} (after refusing a repeat)` : `${toolName}`,
    reasoning,
    tool: toolName,
    args,
    result: outcome.result,
  });
  if (outcome.event) {
    audit(run, { riskId: risk.id, kind: outcome.event.kind, headline: outcome.event.headline });
    headlines.push(outcome.event.headline);
  }

  // ── 6. SIDE EFFECT — queue the supplier's reply ─────────────────────────
  // Not generated here. Writing it needs a second model call, and doing that
  // inline doubles the cycle time — 60s+ in testing, which is unusable when
  // someone is watching. It is written at the top of the next cycle, alongside
  // the planner call rather than after it.
  if (toolName === 'send_supplier_message') {
    const supplier = run.suppliers.find((s) => s.id === (args as any).supplier_id);
    // A supplier a person has taken over through the portal answers for itself.
    // The agent must not be able to tell a person from a persona.
    if (supplier && !supplier.humanControlled) {
      run.pendingReplies = [
        ...(run.pendingReplies ?? []),
        { supplierId: supplier.id, subject: String((args as any).subject ?? '') },
      ];
    }
  }

  return {
    cycle: run.cycle,
    idle: false,
    riskId: risk.id,
    reasoning,
    tool: toolName,
    args,
    result: outcome.result,
    headlines,
    done: false,
  };
}
