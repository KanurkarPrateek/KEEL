import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { syncSheet } from '@/lib/io/sheetSync';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Polled by the UI so an edit shows up even when the agent is paused. */
export async function POST(req: Request) {
  const { runId } = await req.json();
  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (!run.sheet) return NextResponse.json({ checked: false });

  const result = await syncSheet(run);
  if (result.changed) {
    run.audit.push({
      id: run.audit.length + 1,
      cycle: run.cycle,
      simClock: run.simClock,
      riskId: null,
      kind: 'injection',
      headline: `Spreadsheet edited — ${result.diff.join('; ')}`,
    });
    // The world moved underneath the plans, so they no longer describe it.
    run.plans = [];
  }
  await store.set(run);
  return NextResponse.json({ ...result, sheet: run.sheet });
}
