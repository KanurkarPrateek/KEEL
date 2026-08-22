'use client';

import { useState } from 'react';
import type { RunState } from '@/lib/types';

const inr = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(2)}L` : `₹${n.toLocaleString('en-IN')}`);

/**
 * The console is not a dashboard someone drives — it is what a buyer reads when
 * they arrive in the morning. This is the first thing on the page for that
 * reason: the work already happened, and here is what it came to.
 */
export default function ShiftReport({ run }: { run: RunState }) {
  const [open, setOpen] = useState(true);

  const risksOpened = run.risks.length;
  const contradictions = Object.values(run.supplierMemory)
    .reduce((s, m) => s + m.contradictions.length, 0);
  const vague = Object.values(run.supplierMemory).reduce((s, m) => s + m.vagueResponses, 0);
  const discrepancies = run.audit.filter((a) => a.kind === 'discrepancy').length;
  const executed = run.audit.filter((a) => a.kind === 'decision' && a.headline.startsWith('Executed ')).length;
  const posRaised = run.purchaseOrders.filter((p) => p.createdBy === 'agent').length;
  const awaiting = run.approvals.filter((a) => a.decision === 'pending').length;
  const critical = run.risks.filter((r) => r.severity === 'critical' && !['resolved', 'accepted'].includes(r.status)).length;

  const worked = run.cycle > 0;
  if (!worked) return null;

  const from = run.startedAt;
  const elapsedH = Math.max(
    0,
    (new Date(run.simClock).getTime() - new Date('2026-09-01T09:00:00.000Z').getTime()) / 3_600_000,
  );

  const items: { n: number; label: string; tone?: 'bad' | 'warn' | 'ok' }[] = [
    { n: risksOpened, label: risksOpened === 1 ? 'risk detected' : 'risks detected', tone: critical > 0 ? ('bad' as const) : undefined },
    { n: discrepancies, label: discrepancies === 1 ? 'stock record found wrong' : 'stock records found wrong', tone: 'warn' as const },
    { n: vague, label: vague === 1 ? 'evasive supplier reply' : 'evasive supplier replies', tone: 'warn' as const },
    { n: contradictions, label: contradictions === 1 ? 'supplier claim disproved' : 'supplier claims disproved', tone: 'bad' as const },
    { n: executed, label: executed === 1 ? 'recovery executed' : 'recoveries executed', tone: 'ok' as const },
    { n: posRaised, label: posRaised === 1 ? 'purchase order raised' : 'purchase orders raised', tone: 'ok' as const },
  ].filter((i) => i.n > 0);

  return (
    <section className="border-b bg-[var(--surface)] px-6 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="chip chip-accent">shift report</span>
          <span className="text-[13px] font-semibold">
            While you were away
          </span>
          <span className="mono text-[11px] text-[var(--ink-dim)]">
            {elapsedH.toFixed(0)}h of plant time · {run.cycle} cycles · {run.toolCallsUsed} tool calls
          </span>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className="text-[11px] font-semibold text-[var(--ink-faint)] hover:text-[var(--ink)]"
        >
          {open ? 'hide' : 'show'}
        </button>
      </div>

      {open && (
        <>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2">
            {items.map((i) => (
              <div key={i.label} className="flex items-baseline gap-1.5">
                <span
                  className="mono text-[17px] font-bold leading-none"
                  style={{
                    color:
                      i.tone === 'bad' ? 'var(--bad)'
                      : i.tone === 'warn' ? 'var(--warn)'
                      : i.tone === 'ok' ? 'var(--ok)'
                      : 'var(--ink)',
                  }}
                >
                  {i.n}
                </span>
                <span className="text-[12px] text-[var(--ink-dim)]">{i.label}</span>
              </div>
            ))}
            {run.budget.spent > 0 && (
              <div className="flex items-baseline gap-1.5">
                <span className="mono text-[17px] font-bold leading-none">{inr(run.budget.spent)}</span>
                <span className="text-[12px] text-[var(--ink-dim)]">committed</span>
              </div>
            )}
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-[var(--ink-faint)]">
            {awaiting > 0
              ? `Everything above was handled without you. ${awaiting} decision${awaiting > 1 ? 's' : ''} exceeded the ₹${run.budget.autonomousThreshold.toLocaleString('en-IN')} limit and ${awaiting > 1 ? 'are' : 'is'} waiting.`
              : contradictions > 0
                ? 'All of it handled without you, including a supplier claim that turned out not to be true.'
                : 'All of it handled without you. Nothing has crossed your approval limit.'}
          </p>
          <p className="sr-only">{from}</p>
        </>
      )}
    </section>
  );
}
