'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import type { RunState, Message } from '@/lib/types';

type Folder = 'inbox' | 'sent' | 'all';

export default function Mail() {
  const { id } = useParams<{ id: string }>();
  const [run, setRun] = useState<RunState | null>(null);
  const [folder, setFolder] = useState<Folder>('all');
  const [openThread, setOpenThread] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/run/${id}`).then((x) => x.json());
    if (r.run) setRun(r.run);
  }, [id]);

  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);

  const threads = useMemo(() => {
    if (!run) return [];
    const visible = run.messages.filter((m) => m.sentAt <= run.simClock);
    const byThread = new Map<string, Message[]>();
    for (const m of visible) {
      if (folder === 'inbox' && m.direction !== 'inbound') continue;
      if (folder === 'sent' && m.direction !== 'outbound') continue;
      const key = m.threadId || m.subject;
      byThread.set(key, [...(byThread.get(key) ?? []), m]);
    }
    return [...byThread.entries()]
      .map(([key, msgs]) => ({
        key,
        msgs: msgs.sort((a, b) => a.sentAt.localeCompare(b.sentAt)),
        last: msgs.reduce((a, b) => (a.sentAt > b.sentAt ? a : b)),
      }))
      .sort((a, b) => b.last.sentAt.localeCompare(a.last.sentAt));
  }, [run, folder]);

  useEffect(() => {
    if (!openThread && threads.length) setOpenThread(threads[0].key);
  }, [threads, openThread]);

  if (!run) return <div className="p-10 text-[13px] text-[var(--ink-dim)]">Loading…</div>;

  const active = threads.find((t) => t.key === openThread);
  const unread = run.messages.filter((m) => m.direction === 'inbound' && m.sentAt <= run.simClock).length;

  return (
    <div className="flex h-screen flex-col">
      <header className="shrink-0 border-b bg-[var(--surface)] px-6 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[17px] font-bold tracking-tight">Mail</h1>
            <p className="mono text-[11px] text-[var(--ink-dim)]">
              procurement@pune-plant-1.example · {unread} received · {run.messages.length} total
            </p>
          </div>
          <div className="flex gap-1">
            {(['all', 'inbox', 'sent'] as Folder[]).map((f) => (
              <button
                key={f}
                onClick={() => { setFolder(f); setOpenThread(null); }}
                className={
                  'rounded-lg px-3 py-1.5 text-[12px] font-semibold capitalize transition ' +
                  (folder === f
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-dim)] hover:bg-[var(--surface-2)]')
                }
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[320px_minmax(0,1fr)] divide-x">
        {/* Thread list */}
        <div className="min-h-0 overflow-y-auto">
          {threads.length === 0 && (
            <div className="p-6 text-center text-[12px] text-[var(--ink-faint)]">No mail yet.</div>
          )}
          {threads.map((t) => {
            const isOpen = t.key === openThread;
            const inboundLast = t.last.direction === 'inbound';
            const flagged = t.msgs.some(
              (m) => m.parsedCommitment && !m.parsedCommitment.isFirm && m.direction === 'inbound',
            );
            return (
              <button
                key={t.key}
                onClick={() => setOpenThread(t.key)}
                className={
                  'block w-full border-b px-4 py-3 text-left transition ' +
                  (isOpen ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-2)]')
                }
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[12px] font-bold">
                    {t.last.supplierId} · {supplierName(run, t.last.supplierId)}
                  </span>
                  <span className="mono shrink-0 text-[10px] text-[var(--ink-faint)]">
                    {t.last.sentAt.slice(11, 16)}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[12px] text-[var(--ink)]">{t.msgs[0].subject}</div>
                <div className="mt-0.5 truncate text-[11px] text-[var(--ink-dim)]">
                  {inboundLast ? '' : '↗ '}{t.last.body.replace(/\n/g, ' ').slice(0, 62)}…
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="chip chip-neutral">{t.msgs.length} message{t.msgs.length > 1 ? 's' : ''}</span>
                  {flagged && <span className="chip chip-bad">no commitment</span>}
                  {t.msgs.some((m) => m.fromHuman) && <span className="chip chip-accent">human reply</span>}
                </div>
              </button>
            );
          })}
        </div>

        {/* Thread view */}
        <div className="min-h-0 overflow-y-auto bg-[var(--bg)] p-5">
          {!active && <div className="text-[12px] text-[var(--ink-faint)]">Select a thread.</div>}
          {active && (
            <>
              <h2 className="text-[17px] font-bold tracking-tight">{active.msgs[0].subject}</h2>
              <div className="mt-4 space-y-3">
                {active.msgs.map((m) => (
                  <EmailCard key={m.id} m={m} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function supplierName(run: RunState, id: string) {
  return run.suppliers.find((s) => s.id === id)?.name ?? id;
}

function EmailCard({ m }: { m: Message }) {
  const out = m.direction === 'outbound';
  const pc = m.parsedCommitment;
  return (
    <article
      className={'rounded-xl border ' + (out ? 'border-[#DED2E9] bg-[var(--accent-soft)]' : 'bg-[var(--surface)]')}
    >
      {/* Envelope — real headers, because this is email, not chat */}
      <div className="border-b px-4 py-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="mono text-[11px] font-bold">
            {out ? 'KEEL · Procurement' : m.fromHuman ? 'Supplier (a person is replying)' : 'Supplier'}
          </span>
          <span className="mono text-[10px] text-[var(--ink-faint)]">
            {m.sentAt.slice(8, 10)} Sep {m.sentAt.slice(11, 16)}
          </span>
        </div>
        <div className="mono mt-1 space-y-0.5 text-[10px] text-[var(--ink-dim)]">
          <div><span className="text-[var(--ink-faint)]">From:</span> {m.from}</div>
          <div><span className="text-[var(--ink-faint)]">To:</span> {m.to}</div>
          <div><span className="text-[var(--ink-faint)]">Subject:</span> {m.subject}</div>
        </div>
      </div>

      <div className="px-4 py-3">
        <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{m.body}</p>
      </div>

      {/* What the agent made of it — the annotation an ERP cannot produce */}
      {pc && !out && (
        <div
          className={
            'mx-3 mb-3 rounded-lg border px-3 py-2.5 ' +
            (pc.isFirm ? 'border-[#C9DED2] bg-[var(--ok-soft)]' : 'border-[#F0C9CB] bg-[var(--bad-soft)]')
          }
        >
          <div
            className="text-[11px] font-bold"
            style={{ color: pc.isFirm ? 'var(--ok)' : 'var(--bad)' }}
          >
            {pc.isFirm ? '✓ FIRM COMMITMENT — the plan may be updated' : '✗ NON-COMMITMENT — excluded from coverage'}
          </div>
          <div className="mono mt-1 text-[10px] leading-relaxed text-[var(--ink-dim)]">
            date {pc.date ?? '—'} · quantity {pc.quantity ?? '—'}
            {pc.hedges.length > 0 && <> · hedging: {pc.hedges.join(', ')}</>}
          </div>
          {pc.claims.length > 0 && (
            <div className="mt-1.5 text-[10px] font-semibold text-[var(--warn)]">
              ⚠ claims of fact: {pc.claims.map((c) => c.kind).join(', ')} — must be checked against evidence
            </div>
          )}
        </div>
      )}
    </article>
  );
}
