import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { perceive, invalidateExpiredAssumptions, mostUrgent } from '@/lib/agent/register';
import { addMinutes } from '@/lib/agent/clock';

export const dynamic = 'force-dynamic';

/**
 * PERCEIVE only — steps 1 and 2 of the cycle, no LLM.
 *
 * Split out from the full tick so the console is useful before the model is
 * wired in, and so it stays possible to demonstrate that detection is
 * deterministic: the same world always produces the same risks.
 */
export async function POST(req: Request) {
  const { runId, advanceMinutes = 0 } = await req.json();
  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });

  if (advanceMinutes > 0) run.simClock = addMinutes(run.simClock, advanceMinutes);
  run.cycle += 1;

  const headlines = [...(await perceive(run)), ...invalidateExpiredAssumptions(run)];
  for (const h of headlines) {
    run.audit.push({
      id: run.audit.length + 1,
      cycle: run.cycle,
      simClock: run.simClock,
      riskId: null,
      kind: h.includes('reopened') ? 'replan' : 'detection',
      headline: h,
    });
  }

  const focus = mostUrgent(run);
  await store.set(run);
  return NextResponse.json({ cycle: run.cycle, headlines, focusRiskId: focus?.id ?? null });
}
