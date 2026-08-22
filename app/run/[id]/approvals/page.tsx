'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { RunState, Approval } from '@/lib/types';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export default function Approvals() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [run, setRun] = useState<RunState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/run/${id}`).then((x) => x.json());
    if (r.run) setRun(r.run);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function decide(approvalId: string, decision: 'approved' | 'rejected') {
    setBusy(approvalId);
    try {
      await fetch('/api/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId: id, approvalId, decision }),
      });
      await load();
    } finally { setBusy(null); }
  }

  if (!run) return <div className="p-10 text-[13px] text-[var(--ink-dim)]">Loading…</div>;

  const pending = run.approvals.filter((a) => a.decision === 'pending');
  const decided = run.approvals.filter((a) => a.decision !== 'pending');

  return (
    <main className="mx-auto max-w-3xl px-8 py-10">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Approvals</h1>
          <p className="mt-1.5 text-[14px] text-[var(--ink-dim)]">
            The agent decides everything under {inr(run.budget.autonomousThreshold)} by itself.
            This is what it cannot.
          </p>
        </div>
        <button onClick={() => router.push(`/run/${id}`)} className="btn px-3 py-1.5 text-[12px]">
          ← Console
        </button>
      </header>

      {pending.length === 0 && decided.length === 0 && (
        <div className="card mt-8 p-8 text-center">
          <div className="text-[14px] font-semibold">Nothing needs you</div>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-[var(--ink-dim)]">
            The agent escalates only when a business rule forces it — cost over the threshold, no
            feasible option, or an unavoidable stoppage. Everything else it handles and logs.
          </p>
        </div>
      )}

      {pending.map((a) => (
        <BriefCard
          key={a.id}
          approval={a}
          threshold={run.budget.autonomousThreshold}
          busy={busy === a.id}
          onDecide={(d) => decide(a.id, d)}
        />
      ))}

      {decided.length > 0 && (
        <section className="mt-10">
          <div className="label">Decided</div>
          <div className="card mt-3 divide-y overflow-hidden">
            {decided.map((a) => (
              <div key={a.id} className="flex items-center gap-3 px-4 py-3">
                <span className="mono text-[12px] font-bold">{a.id}</span>
                <span className="flex-1 truncate text-[12px] text-[var(--ink-dim)]">
                  {a.brief.recommendedAction}
                </span>
                <span className="mono text-[12px]">{inr(a.brief.totalCost)}</span>
                <span className={`chip ${a.decision === 'approved' ? 'chip-ok' : 'chip-bad'}`}>
                  {a.decision}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function BriefCard({
  approval, threshold, busy, onDecide,
}: {
  approval: Approval;
  threshold: number;
  busy: boolean;
  onDecide: (d: 'approved' | 'rejected') => void;
}) {
  const b = approval.brief;
  return (
    <article className="card-raised mt-6 overflow-hidden">
      <div className="flex items-center justify-between border-b bg-[var(--accent-soft)] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="chip chip-accent">approval required</span>
          <span className="mono text-[12px] font-bold">{approval.id}</span>
          <span className="mono text-[11px] text-[var(--ink-dim)]">
            {b.riskId} · {b.planId}
          </span>
        </div>
        <span className="text-[11px] text-[var(--ink-dim)]">
          decide by {b.decideByISO.slice(11, 16)}
        </span>
      </div>

      <div className="p-5">
        <div className="label">Recommend</div>
        <p className="mt-1.5 text-[15px] font-semibold leading-snug">{b.recommendedAction}</p>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2 rounded-xl bg-[var(--surface-2)] px-4 py-3">
          <div>
            <div className="label">Cost</div>
            <div className="mono text-[18px] font-bold">{inr(b.totalCost)}</div>
          </div>
          {b.overageVsThreshold > 0 && (
            <div>
              <div className="label">Over your limit</div>
              <div className="mono text-[18px] font-bold text-[var(--bad)]">
                +{inr(b.overageVsThreshold)}
              </div>
            </div>
          )}
          <div>
            <div className="label">Your limit</div>
            <div className="mono text-[14px] text-[var(--ink-dim)]">{inr(threshold)}</div>
          </div>
        </div>

        {/* The two futures, side by side — this is the whole point of a brief */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#C9DED2] bg-[var(--ok-soft)] p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ok)]">
              If you approve
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed">{b.impactIfApproved}</p>
          </div>
          <div className="rounded-xl border border-[#F0C9CB] bg-[var(--bad-soft)] p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--bad)]">
              If you reject
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed">{b.impactIfRejected}</p>
          </div>
        </div>

        {b.alternativesConsidered.length > 0 && (
          <div className="mt-5">
            <div className="label">Also considered</div>
            <div className="mt-2 space-y-2">
              {b.alternativesConsidered.map((alt, i) => (
                <div key={i} className="rounded-lg border px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[12px] font-semibold">{alt.label}</span>
                    {alt.cost > 0 && <span className="mono text-[12px]">{inr(alt.cost)}</span>}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-dim)]">
                    {alt.whyNot}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5">
          <div className="label">Residual risk</div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--ink-dim)]">{b.residualRisk}</p>
        </div>

        <div className="mt-6 flex items-center gap-3 border-t pt-5">
          <button
            onClick={() => onDecide('approved')}
            disabled={busy}
            className="btn btn-ok px-6 py-2.5 text-[14px]"
          >
            ✓ Approve
          </button>
          <button
            onClick={() => onDecide('rejected')}
            disabled={busy}
            className="btn btn-bad px-6 py-2.5 text-[14px]"
          >
            ✗ Reject
          </button>
          <p className="ml-2 text-[11px] leading-relaxed text-[var(--ink-faint)]">
            Rejecting does not end it. The risk reopens and the agent has to find
            something under {inr(threshold)} — go back to the console and watch.
          </p>
        </div>
      </div>
    </article>
  );
}
