import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { scoreRun } from '@/lib/agent/scorecard';
import { counterfactual } from '@/lib/agent/counterfactual';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const run = await store.get(id);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });

  // Never ship ground truth to the browser — the console shows what the agent
  // can see, and a judge reading the network tab should find nothing extra.
  const safe = {
    ...run,
    components: run.components.map(({ _physicalStock, ...c }) => c),
    suppliers: run.suppliers.map(({ _persona, _trueLeadTimeDays, ...s }) => s),
  };
  return NextResponse.json({ run: safe, scorecard: scoreRun(run), counterfactual: counterfactual(run) });
}
