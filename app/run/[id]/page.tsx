'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import type { RunState } from '@/lib/types';
import RiskCard from '@/components/console/RiskCard';
import ActivityCard from '@/components/console/ActivityCard';
import Gauge from '@/components/console/Gauge';
import ShiftReport from '@/components/console/ShiftReport';
import { INJECTIONS } from '@/lib/sim/injections';
import Link from 'next/link';

type Tab = 'plans' | 'messages';

export default function AgentConsole() {
  const { id } = useParams<{ id: string }>();
  const [run, setRun] = useState<RunState | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(false);
  const [tab, setTab] = useState<Tab>('messages');
  const [injectOpen, setInjectOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoRef = useRef(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/run/${id}`).then((x) => x.json());
    if (r.run) setRun(r.run);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const step = useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/agent/tick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId: id }),
      }).then((x) => x.json());
      if (res.error) setError(String(res.error).slice(0, 200));
      else setError(null);
      setFocusId(res.riskId ?? null);
      if (res.done) setAuto(false);
      await load();
    } finally {
      setBusy(false);
    }
  }, [id, load]);

  // Auto-run: one step every 1.2s until stopped.
  useEffect(() => {
    autoRef.current = auto;
    if (!auto) return;
    let cancelled = false;
    (async () => {
      while (!cancelled && autoRef.current) {
        await step();
        await new Promise((r) => setTimeout(r, 700));
      }
    })();
    return () => { cancelled = true; };
  }, [auto, step]);

  async function inject(kind: string) {
    setInjectOpen(false);
    await fetch('/api/inject', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runId: id, kind }),
    });
    await load();
  }

  if (!run) {
    return <div className="p-10 text-[13px] text-[var(--ink-dim)]">Loading run…</div>;
  }

  const pendingApprovals = run.approvals.filter((a) => a.decision === 'pending').length;
  const openRisks = run.risks.filter((r) => !['resolved', 'accepted'].includes(r.status));
  const resolved = run.risks.length - openRisks.length;
  const activity = [...run.audit].reverse();
  const visibleMessages = run.messages.filter((m) => m.sentAt <= run.simClock);

  return (
    <div className="flex h-screen flex-col">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="shrink-0 border-b bg-[var(--surface)] px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <div>
              <div className="label">Sim clock</div>
              <div className="mono text-[15px] font-bold leading-tight">
                {run.simClock.slice(8, 10)} Sep {run.simClock.slice(11, 16)}
              </div>
            </div>
            <div>
              <div className="label">Cycle</div>
              <div className="mono text-[15px] font-bold leading-tight">{run.cycle}</div>
            </div>
            <Gauge label="Tool calls" value={run.toolCallsUsed} max={run.toolCallBudget} />
            <Gauge
              label="Committed"
              value={run.budget.spent}
              max={run.budget.emergencyTotal}
              unit="₹"
              danger={run.budget.spent > run.budget.autonomousThreshold}
            />
          </div>

          <div className="flex items-center gap-2">
            <button onClick={step} disabled={busy || auto} className="btn px-4 py-2">
              {busy && !auto ? '…' : '⏭ Step'}
            </button>
            <button
              onClick={() => setAuto((a) => !a)}
              className={'btn px-4 py-2 ' + (auto ? 'btn-bad' : 'btn-primary')}
            >
              {auto ? '⏸ Pause' : '▶ Run'}
            </button>

            <div className="relative">
              <button onClick={() => setInjectOpen((o) => !o)} className="btn px-4 py-2">
                ⚡ Inject ▾
              </button>
              {injectOpen && (
                <div className="card-raised absolute right-0 z-20 mt-1.5 w-[290px] overflow-hidden p-1">
                  <div className="label px-3 py-2">Break the world mid-run</div>
                  {INJECTIONS.map((inj) => (
                    <button
                      key={inj.kind}
                      onClick={() => inject(inj.kind)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[12px] transition hover:bg-[var(--surface-2)]"
                    >
                      <span>{inj.label}</span>
                      <span className="chip chip-neutral">{inj.hiddenTest}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        {pendingApprovals > 0 && (
          <Link
            href={`/run/${id}/approvals`}
            className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-[#DED2E9] bg-[var(--accent-soft)] px-4 py-2.5 transition hover:border-[var(--accent)]"
          >
            <div className="flex items-center gap-2.5">
              <span className="chip chip-accent pulse">waiting on you</span>
              <span className="text-[13px] font-semibold text-[var(--accent-ink)]">
                {pendingApprovals} decision{pendingApprovals > 1 ? 's' : ''} exceed the
                ₹{run.budget.autonomousThreshold.toLocaleString('en-IN')} autonomous limit
              </span>
            </div>
            <span className="text-[12px] font-semibold text-[var(--accent-ink)]">Review →</span>
          </Link>
        )}
        {error && (
          <div className="mt-2 rounded-lg border border-[#F0C9CB] bg-[var(--bad-soft)] px-3 py-2 text-[11px] text-[var(--bad)]">
            {error}
          </div>
        )}
      </header>

      <ShiftReport run={run} />

      {/* ── Three columns ──────────────────────────────────────────────── */}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_minmax(0,1fr)] divide-x">
        {/* Agent activity */}
        <section className="flex min-h-0 flex-col">
          <ColHeader
            title="Agent activity"
            sub="what it did overnight, and why"
            right={<span className="chip chip-neutral">{run.audit.length} events</span>}
          />
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {activity.length === 0 && (
              <Empty>Press <b>Step</b> to run one agent cycle: perceive &rarr; choose a tool &rarr; act.</Empty>
            )}
            {activity.map((e) => <ActivityCard key={e.id} entry={e} />)}
          </div>
        </section>

        {/* Risk register */}
        <section className="flex min-h-0 flex-col bg-[var(--bg)]">
          <ColHeader
            title="Risk register"
            sub="what is at stake"
            right={
              <span className="chip chip-neutral">
                {openRisks.length} open{resolved > 0 ? ` · ${resolved} resolved` : ''}
              </span>
            }
          />
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
            {run.risks.length === 0 && <Empty>No risks detected yet.</Empty>}
            {[...run.risks]
              .sort((a, b) => (a.id === focusId ? -1 : b.id === focusId ? 1 : 0))
              .map((r) => <RiskCard key={r.id} risk={r} focused={r.id === focusId} />)}
          </div>
        </section>

        {/* Decisions */}
        <section className="flex min-h-0 flex-col">
          <ColHeader
            title="Decisions"
            sub="options and rejections"
            right={
              <div className="flex gap-1">
                {(['plans', 'messages'] as Tab[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={
                      'rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ' +
                      (tab === t
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-faint)] hover:text-[var(--ink)]')
                    }
                  >
                    {t}
                  </button>
                ))}
              </div>
            }
          />
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
            {tab === 'plans' && (
              <>
                {run.plans.length === 0 && (
                  <Empty>
                    No plans yet. They appear once the agent calls <span className="mono">solve_recovery</span>.
                  </Empty>
                )}
                {run.plans.slice(0, 6).map((p) => (
                  <div key={p.id} className="card p-3">
                    <div className="flex items-center justify-between">
                      <span className="mono text-[12px] font-bold">{p.id}</span>
                      {p.requiresApproval && <span className="chip chip-warn">needs approval</span>}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-[var(--surface-2)] px-2 py-1.5">
                        <div className="label">cost</div>
                        <div className="mono text-[13px] font-semibold">
                          ₹{p.totalCost.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[var(--surface-2)] px-2 py-1.5">
                        <div className="label">continuity</div>
                        <div
                          className="mono text-[13px] font-semibold"
                          style={{ color: p.continuityProbability >= 0.8 ? 'var(--ok)' : 'var(--warn)' }}
                        >
                          {p.continuityProbability.toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 space-y-1">
                      {p.allocations.map((a, i) => (
                        <div key={i} className="flex justify-between text-[11px]">
                          <span className="mono">{a.supplierName}</span>
                          <span className="text-[var(--ink-dim)]">
                            {a.qty}u · day {a.arrivesDay}{a.expedited ? ' · exp' : ''}
                          </span>
                        </div>
                      ))}
                      {p.productionChanges.map((c, i) => (
                        <div key={i} className="text-[11px] text-[var(--accent-ink)]">
                          ↻ {c.productionOrderId} delayed {c.byDays}d
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
            {tab === 'messages' && (
              <>
                {visibleMessages.length === 0 && <Empty>No supplier correspondence yet.</Empty>}
                {visibleMessages.map((m) => (
                  <div
                    key={m.id}
                    className={
                      'rounded-xl border p-3 ' +
                      (m.direction === 'outbound'
                        ? 'border-[#DED2E9] bg-[var(--accent-soft)]'
                        : 'bg-[var(--surface)]')
                    }
                  >
                    <div className="flex items-center justify-between">
                      <span className="mono text-[11px] font-bold">
                        {m.direction === 'outbound' ? `→ ${m.supplierId}` : `← ${m.supplierId}`}
                      </span>
                      <span className="mono text-[10px] text-[var(--ink-faint)]">{m.sentAt.slice(11, 16)}</span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-[var(--ink-dim)]">{m.subject}</div>
                    <p className="mt-1.5 text-[12px] leading-relaxed">{m.body}</p>

                    {m.parsedCommitment && (
                      <div
                        className={
                          'mt-2.5 rounded-lg border px-2.5 py-2 text-[11px] ' +
                          (m.parsedCommitment.isFirm
                            ? 'border-[#C9DED2] bg-[var(--ok-soft)] text-[var(--ok)]'
                            : 'border-[#F0C9CB] bg-[var(--bad-soft)] text-[var(--bad)]')
                        }
                      >
                        <div className="font-bold">
                          {m.parsedCommitment.isFirm ? '✓ FIRM COMMITMENT' : '✗ NON-COMMITMENT'}
                        </div>
                        <div className="mt-0.5 leading-relaxed">
                          date {m.parsedCommitment.date ?? '—'} · qty {m.parsedCommitment.quantity ?? '—'}
                          {m.parsedCommitment.hedges.length > 0 && (
                            <> · hedges: {m.parsedCommitment.hedges.slice(0, 4).join(', ')}</>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function ColHeader({ title, sub, right }: { title: string; sub: string; right?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b bg-[var(--surface)] px-4 py-2.5">
      <div>
        <div className="text-[13px] font-bold leading-tight">{title}</div>
        <div className="text-[10px] text-[var(--ink-faint)]">{sub}</div>
      </div>
      {right}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed p-5 text-center text-[12px] leading-relaxed text-[var(--ink-faint)]">
      {children}
    </div>
  );
}
