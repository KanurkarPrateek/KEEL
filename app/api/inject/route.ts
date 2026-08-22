import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { applyInjection, injectionAudit, invalidateAfterInjection, type InjectionKind } from '@/lib/sim/injections';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { runId, kind } = await req.json();
  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const headline = applyInjection(run, kind as InjectionKind);
  run.audit.push(injectionAudit(run, headline));

  // Force the replan. This is the mechanism §4.8 is asking for — the agent
  // adapting when new information invalidates its earlier plan.
  for (const line of invalidateAfterInjection(run)) {
    run.audit.push({
      id: run.audit.length + 1,
      cycle: run.cycle,
      simClock: run.simClock,
      riskId: null,
      kind: 'replan',
      headline: line,
    });
  }

  run.firedInjections.push(`${kind}@${run.cycle}`);
  if (run.status === 'done') run.status = 'running';
  await store.set(run);
  return NextResponse.json({ ok: true, headline });
}
