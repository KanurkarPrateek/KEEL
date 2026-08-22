import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { tick } from '@/lib/agent/loop';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(req: Request) {
  const { runId } = await req.json();
  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });

  try {
    const result = await tick(run);
    await store.set(run);
    return NextResponse.json(result);
  } catch (e) {
    await store.set(run);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
