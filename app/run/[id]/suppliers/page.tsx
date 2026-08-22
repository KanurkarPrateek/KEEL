'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { RunState } from '@/lib/types';

export default function Suppliers() {
  const { id } = useParams<{ id: string }>();
  const [run, setRun] = useState<RunState | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');

  const load = useCallback(async () => {
    const r = await fetch(`/api/run/${id}`).then((x) => x.json());
    if (r.run) setRun(r.run);
  }, [id]);

  useEffect(() => { load(); setOrigin(window.location.origin); }, [load]);
  useEffect(() => { const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);

  if (!run) return <div className="p-10 text-[13px] text-[var(--ink-dim)]">Loading…</div>;

  // Only the suppliers that matter to the disruption — the full catalogue is noise here.
  const hero = run.suppliers.filter((s) => s.componentId === 'COMP-104');

  function copy(url: string, sid: string) {
    navigator.clipboard.writeText(url);
    setCopied(sid);
    setTimeout(() => setCopied(null), 1600);
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Suppliers</h1>
        <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[var(--ink-dim)]">
          Each supplier has a private link. Open one on a phone and you become that supplier —
          you can stall, over-promise, or claim a shipment left when it never did.
          The agent cannot tell you apart from the simulated one.
        </p>
      </header>

      <div className="mt-6 space-y-3">
        {hero.map((s) => {
          const url = `${origin}/supplier/${s.portalToken}?run=${id}`;
          const mem = run.supplierMemory[s.id];
          const thread = run.messages.filter((m) => m.supplierId === s.id);
          const contradicted = (mem?.contradictions.length ?? 0) > 0;

          return (
            <article key={s.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold">{s.name}</span>
                    <span className="mono text-[11px] text-[var(--ink-dim)]">{s.id}</span>
                    {s.humanControlled && <span className="chip chip-accent">you control this</span>}
                    {contradicted && <span className="chip chip-bad">contradicted itself</span>}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--ink-dim)]">
                    <span>₹{s.unitPrice}/unit</span>
                    <span>{s.leadTimeDays}d lead</span>
                    <span>{s.availableQuantity}u available</span>
                    <span>MOQ {s.minOrderQuantity}</span>
                    <span>quality {s.qualityScore.toFixed(2)}</span>
                    <span>
                      reliability{' '}
                      <b style={{ color: contradicted ? 'var(--bad)' : 'inherit' }}>
                        {(mem?.effectiveReliability ?? s.reliabilityScore).toFixed(2)}
                      </b>
                      {contradicted && (
                        <span className="text-[var(--ink-faint)]"> (was {s.reliabilityScore.toFixed(2)})</span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {s.certifications.map((c) => (
                      <span key={c} className="chip chip-neutral">{c}</span>
                    ))}
                  </div>
                </div>

                <div className="text-right">
                  <div className="label">Messages</div>
                  <div className="mono text-[15px] font-bold">{thread.length}</div>
                </div>
              </div>

              <div className="mt-3.5 flex items-center gap-2 border-t pt-3">
                <code className="mono flex-1 truncate rounded-lg bg-[var(--surface-2)] px-3 py-2 text-[11px] text-[var(--ink-dim)]">
                  /supplier/{s.portalToken.slice(0, 18)}…
                </code>
                <button onClick={() => copy(url, s.id)} className="btn px-3 py-1.5 text-[12px]">
                  {copied === s.id ? '✓ Copied' : 'Copy link'}
                </button>
                <a href={url} target="_blank" rel="noreferrer" className="btn btn-primary px-3 py-1.5 text-[12px]">
                  Open →
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <div className="card mt-6 bg-[var(--surface-2)] p-4">
        <div className="label">How to use this in a demo</div>
        <ol className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-[var(--ink-dim)]">
          <li><b className="text-[var(--ink)]">1.</b> Copy the link for Deccan Electronics (SUP-21) — the incumbent whose delivery slipped.</li>
          <li><b className="text-[var(--ink)]">2.</b> Open it on a phone and hand the phone to someone else.</li>
          <li><b className="text-[var(--ink)]">3.</b> Back on the console, let the agent email them.</li>
          <li><b className="text-[var(--ink)]">4.</b> They tap <b className="text-[var(--ink)]">Lie</b> — “the shipment has been dispatched”.</li>
          <li><b className="text-[var(--ink)]">5.</b> Watch the agent check the scan record and refuse the claim.</li>
        </ol>
      </div>
    </main>
  );
}
