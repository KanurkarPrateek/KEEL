import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { composeInbound } from '@/lib/sim/mail';
import { parseCommitment } from '@/lib/solve/claims';

export const dynamic = 'force-dynamic';

/**
 * Inbound webhook for real replies.
 *
 * Providers differ in payload shape, so this reads the few fields they all
 * agree on and falls back to the subject when the supplier cannot be matched by
 * address. Deliberately tolerant: a reply that arrives in a shape we did not
 * anticipate should still reach the agent rather than 400 into the void.
 */
export async function POST(req: Request) {
  let payload: Record<string, any> = {};
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: 'expected json' }, { status: 400 });
  }

  const body = String(
    payload.text ?? payload.plain ?? payload.TextBody ?? payload.body ?? payload.html ?? '',
  ).replace(/<[^>]+>/g, ' ').replace(/\s*—\s*—\s*—[\s\S]*$/, '').trim();

  const subject = String(payload.subject ?? payload.Subject ?? '');
  const fromAddr = String(payload.from ?? payload.From ?? payload.sender ?? '')
    .match(/[\w.+-]+@[\w.-]+/)?.[0]?.toLowerCase() ?? '';

  // The supplier id travels in a header we set on the way out, and in the
  // subject prefix as a fallback for providers that strip custom headers.
  const headerId = String(payload.headers?.['X-KEEL-Supplier'] ?? payload['X-KEEL-Supplier'] ?? '');
  const subjectId = subject.match(/\[(SUP-\d+)\]/i)?.[1] ?? '';
  const supplierId = (headerId || subjectId).toUpperCase();

  const runId = String(payload.runId ?? new URL(req.url).searchParams.get('runId') ?? '');
  const runs = runId ? [await store.get(runId)] : await Promise.all(
    (await store.list()).slice(0, 5).map((r) => store.get(r.id)),
  );

  for (const run of runs) {
    if (!run) continue;
    const supplier =
      run.suppliers.find((s) => s.id === supplierId) ??
      run.suppliers.find((s) => s.email.toLowerCase() === fromAddr);
    if (!supplier) continue;

    const msg = composeInbound(run, supplier, subject || 'Your enquiry', body, run.simClock, true);
    msg.parsedCommitment = parseCommitment(body);
    supplier.humanControlled = true;
    run.messages.push(msg);
    await store.set(run);

    return NextResponse.json({ ok: true, runId: run.id, supplierId: supplier.id });
  }

  return NextResponse.json(
    { error: 'could not match this reply to a supplier in any active run', fromAddr, supplierId },
    { status: 404 },
  );
}
