import { NextResponse } from 'next/server';
import { seedRun, SCENARIOS, type ScenarioId } from '@/lib/sim/seed';
import { store } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ runs: await store.list(), scenarios: SCENARIOS });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const scenario = (body.scenario ?? 'S7') as ScenarioId;
  const seed = Number(body.seed ?? Math.floor(Math.random() * 100000));
  const run = seedRun(scenario, seed);
  await store.set(run);
  return NextResponse.json({ runId: run.id, scenario, seed });
}
