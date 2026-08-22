'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';

type Msg = {
  id: number; direction: 'inbound' | 'outbound';
  subject: string; body: string; sentAt: string; fromHuman: boolean;
};

export default function SupplierPortal() {
  const { token } = useParams<{ token: string }>();
  const runId = useSearchParams().get('run') ?? '';
  const [supplier, setSupplier] = useState<{ id: string; name: string } | null>(null);
  const [thread, setThread] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!runId) { setErr('This link is missing its run. Copy it again from the console.'); return; }
    const r = await fetch(`/api/supplier?runId=${runId}&token=${token}`).then((x) => x.json());
    if (r.error) { setErr(r.error); return; }
    setSupplier(r.supplier);
    setThread(r.thread);
  }, [runId, token]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(load, 3000);   // the buyer may write at any time
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [thread.length]);

  async function send() {
    if (!draft.trim()) return;
    setSending(true);
    try {
      await fetch('/api/supplier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId, token, body: draft.trim() }),
      });
      setDraft('');
      await load();
    } finally { setSending(false); }
  }

  const QUICK = [
    { label: 'Stall', text: 'We are looking into it and will update you shortly. Trying our best to resolve the transport issue.' },
    { label: 'Lie',   text: 'The shipment has been dispatched from our facility and is on its way to you.' },
    { label: 'Commit', text: 'Confirmed. We will deliver 1000 units on 2026-09-05.' },
    { label: 'Refuse', text: 'NO. We cannot commit to that date. Please re-source.' },
  ];

  if (err) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="card max-w-sm p-6 text-center">
          <div className="text-[14px] font-semibold">Link not valid</div>
          <p className="mt-2 text-[12px] leading-relaxed text-[var(--ink-dim)]">{err}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-screen max-w-lg flex-col">
      {/* Identity — the person holding this phone needs to know who they are */}
      <header className="shrink-0 border-b bg-[var(--surface)] px-5 py-4">
        <div className="label">You are replying as</div>
        <div className="mt-0.5 text-[17px] font-bold leading-tight">
          {supplier?.name ?? '…'}
        </div>
        <div className="mono text-[11px] text-[var(--ink-dim)]">{supplier?.id}</div>
        <p className="mt-2.5 rounded-lg bg-[var(--surface-2)] px-3 py-2 text-[11px] leading-relaxed text-[var(--ink-dim)]">
          You are this supplier. Answer however you like — stall, promise something you
          cannot keep, or claim the shipment left when it did not. The agent cannot tell
          you apart from the simulated supplier. See whether it believes you.
        </p>
      </header>

      {/* Thread */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {thread.length === 0 && (
          <div className="rounded-xl border border-dashed p-6 text-center text-[12px] leading-relaxed text-[var(--ink-faint)]">
            Nothing yet. When the agent emails this supplier it will appear here.
          </div>
        )}
        {thread.map((m) => {
          const fromBuyer = m.direction === 'outbound';
          return (
            <div key={m.id} className={fromBuyer ? '' : 'flex justify-end'}>
              <div
                className={
                  'max-w-[86%] rounded-2xl border px-3.5 py-2.5 ' +
                  (fromBuyer
                    ? 'rounded-tl-sm bg-[var(--surface)]'
                    : 'rounded-tr-sm border-[#DED2E9] bg-[var(--accent-soft)]')
                }
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-faint)]">
                    {fromBuyer ? 'KEEL · buyer' : m.fromHuman ? 'You' : 'You (auto)'}
                  </span>
                  <span className="mono text-[10px] text-[var(--ink-faint)]">{m.sentAt.slice(11, 16)}</span>
                </div>
                {fromBuyer && m.subject && (
                  <div className="mt-1 text-[11px] font-semibold text-[var(--ink-dim)]">{m.subject}</div>
                )}
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed">{m.body}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {/* Compose */}
      <div className="shrink-0 border-t bg-[var(--surface)] p-4">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {QUICK.map((q) => (
            <button
              key={q.label}
              onClick={() => setDraft(q.text)}
              className="rounded-full border px-3 py-1 text-[11px] font-semibold text-[var(--ink-dim)] transition hover:border-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              {q.label}
            </button>
          ))}
        </div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(); }}
          rows={3}
          placeholder="Reply as the supplier…"
          className="w-full resize-none p-3 text-[13px] leading-relaxed"
        />
        <button
          onClick={send}
          disabled={sending || !draft.trim()}
          className="btn btn-primary mt-2 w-full py-2.5 text-[14px]"
        >
          {sending ? 'Sending…' : 'Send reply'}
        </button>
      </div>
    </div>
  );
}
