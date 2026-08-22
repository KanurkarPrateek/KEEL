import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { parseCommitment } from '@/lib/solve/claims';
import { composeInbound } from '@/lib/sim/mail';

export const dynamic = 'force-dynamic';

/** Human takeover: a judge opens /supplier/[token] and answers as the supplier.
 *  The agent cannot tell the difference, which is the point. */
export async function POST(req: Request) {
  const { runId, token, body } = await req.json();
  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const supplier = run.suppliers.find((s) => s.portalToken === token);
  if (!supplier) return NextResponse.json({ error: 'unknown supplier token' }, { status: 404 });

  supplier.humanControlled = true;

  // Reply into whatever thread the buyer last wrote on, so a human answer sits
  // in the same conversation an automated one would have.
  const lastOutbound = [...run.messages]
    .reverse()
    .find((m) => m.supplierId === supplier.id && m.direction === 'outbound');
  const subject = lastOutbound?.subject ?? 'Your enquiry';

  const msg = composeInbound(run, supplier, subject, body, run.simClock, true);
  msg.parsedCommitment = parseCommitment(body);
  run.messages.push(msg);

  await store.set(run);
  return NextResponse.json({ ok: true });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const runId = url.searchParams.get('runId');
  const token = url.searchParams.get('token');
  const run = runId ? await store.get(runId) : null;
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const supplier = run.suppliers.find((s) => s.portalToken === token);
  if (!supplier) return NextResponse.json({ error: 'unknown token' }, { status: 404 });
  return NextResponse.json({
    supplier: { id: supplier.id, name: supplier.name, humanControlled: !!supplier.humanControlled },
    simClock: run.simClock,
    thread: run.messages
      .filter((m) => m.supplierId === supplier.id && m.sentAt <= run.simClock)
      .map((m) => ({
        id: m.id, direction: m.direction, subject: m.subject, from: m.from, to: m.to,
        body: m.body, sentAt: m.sentAt, fromHuman: !!m.fromHuman,
      })),
  });
}
