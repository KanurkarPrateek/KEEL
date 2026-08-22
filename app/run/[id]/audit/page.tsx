'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { RunState, AuditEntry } from '@/lib/types';
import type { Scorecard } from '@/lib/agent/scorecard';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const KIND: Record<string, { label: string; colour: string; bg: string; icon: string }> = {
  detection:     { label: 'detected',      colour: 'var(--ink-dim)',    bg: 'var(--surface-2)',  icon: '◎' },
  reasoning:     { label: 'considered',    colour: 'var(--accent-ink)', bg: 'var(--accent-soft)', icon: '💭' },
  tool_call:     { label: 'acted',         colour: 'var(--accent-ink)', bg: 'var(--accent-soft)', icon: '🔧' },
  decision:      { label: 'decided',       colour: 'var(--ok)',         bg: 'var(--ok-soft)',    icon: '✓' },
  escalation:    { label: 'escalated',     colour: 'var(--warn)',       bg: 'var(--warn-soft)',  icon: '⇧' },
  contradiction: { label: 'caught a lie',  colour: 'var(--bad)',        bg: 'var(--bad-soft)',   icon: '⛔' },
  discrepancy:   { label: 'data conflict', colour: 'var(--warn)',       bg: 'var(--warn-soft)',  icon: '⚠' },
  replan:        { label: 'replanned',     colour: 'var(--accent-ink)', bg: 'var(--accent-soft)', icon: '↻' },
  injection:     { label: 'disruption',    colour: 'var(--bad)',        bg: 'var(--bad-soft)',   icon: '⚡' },
};

export default function Audit() {
  const { id } = useParams<{ id: string }>();
  const [run, setRun] = useState<RunState | null>(null);
  const [score, setScore] = useState<Scorecard | null>(null);
  const [onlyDecisions, setOnlyDecisions] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/run/${id}`).then((x) => x.json());
    if (r.run) { setRun(r.run); setScore(r.scorecard); }
  }, [id]);

  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);
  if (!run || !score) return <div className="p-10 text-[13px] text-[var(--ink-dim)]">Loading…</div>;

  function exportJson() {
    const blob = new Blob([JSON.stringify({ run, scorecard: score }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `keel-${run!.scenario}-seed${run!.seed}-audit.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const SIGNIFICANT = ['decision', 'contradiction', 'escalation', 'discrepancy', 'replan', 'injection'];
  const entries: AuditEntry[] = onlyDecisions
    ? run.audit.filter((e) => SIGNIFICANT.includes(e.kind))
    : run.audit;

  const counts = SIGNIFICANT.map((k) => [k, run.audit.filter((e) => e.kind === k).length] as const)
    .filter(([, n]) => n > 0);

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Audit &amp; score</h1>
          <p className="mono mt-1.5 text-[12px] text-[var(--ink-dim)]">
            {run.scenario} · seed {run.seed} · {run.cycle} cycles · {run.toolCallsUsed} tool calls · {inr(run.budget.spent)} committed
          </p>
        </div>
        <button onClick={exportJson} className="btn px-4 py-2 text-[13px]">↓ Export JSON</button>
      </header>

      {/* ── Scorecard: the judges' own rubric, computed ────────────────── */}
      <section className="card-raised mt-6 p-5">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="label">Scored against the rubric in §7</div>
            <p className="mt-1 text-[11px] text-[var(--ink-faint)]">
              Computed from this run, not asserted.
            </p>
          </div>
          <div className="text-right">
            <div className="label">Final</div>
            <div className="mono text-[30px] font-bold leading-none" style={{ color: score.final >= 0.85 ? 'var(--ok)' : score.final >= 0.7 ? 'var(--warn)' : 'var(--bad)' }}>
              {score.final.toFixed(3)}
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {score.lines.map((l) => (
            <div key={l.label}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[12px] font-semibold">{l.label}</span>
                <span className="mono text-[11px] text-[var(--ink-dim)]">
                  {l.weight.toFixed(2)} × {l.score.toFixed(2)} ={' '}
                  <b className="text-[var(--ink)]">{l.weighted.toFixed(3)}</b>
                </span>
              </div>
              <div className="gauge mt-1.5">
                <div
                  style={{
                    width: `${l.score * 100}%`,
                    background: l.score >= 0.85 ? 'var(--ok)' : l.score >= 0.6 ? 'var(--warn)' : 'var(--bad)',
                  }}
                />
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-faint)]">{l.note}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── What happened, in headlines ────────────────────────────────── */}
      {counts.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {counts.map(([k, n]) => (
            <span key={k} className="chip" style={{ background: KIND[k].bg, color: KIND[k].colour, borderColor: 'transparent' }}>
              {KIND[k].icon} {n} {KIND[k].label}
            </span>
          ))}
        </div>
      )}

      {/* ── The trail ──────────────────────────────────────────────────── */}
      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Decision trail</h2>
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--ink-dim)]">
            <input
              type="checkbox"
              checked={onlyDecisions}
              onChange={(e) => setOnlyDecisions(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Only what mattered
          </label>
        </div>

        <div className="card mt-3 divide-y overflow-hidden">
          {entries.length === 0 && (
            <div className="p-6 text-center text-[12px] text-[var(--ink-faint)]">Nothing recorded yet.</div>
          )}
          {entries.map((e) => {
            const k = KIND[e.kind] ?? KIND.detection;
            const notable = ['contradiction', 'escalation', 'decision', 'discrepancy', 'injection'].includes(e.kind);
            return (
              <div key={e.id} className="flex gap-3 px-4 py-3" style={{ background: notable ? k.bg : undefined }}>
                <div className="w-[86px] shrink-0">
                  <div className="mono text-[11px] font-bold text-[var(--ink-dim)]">{e.simClock.slice(11, 16)}</div>
                  <div className="mono text-[10px] text-[var(--ink-faint)]">cycle {e.cycle}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px]">{k.icon}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: k.colour }}>
                      {k.label}
                    </span>
                    {e.riskId && <span className="mono text-[10px] text-[var(--ink-faint)]">{e.riskId}</span>}
                  </div>
                  {e.reasoning && (
                    <p className="mt-1.5 border-l-2 border-[var(--accent)] pl-2.5 text-[12px] italic leading-relaxed text-[var(--accent-ink)]">
                      {e.reasoning}
                    </p>
                  )}
                  <p className="mt-1.5 text-[12px] leading-relaxed">
                    {e.tool && <span className="mono font-bold">{e.tool}</span>}
                    {e.tool && e.args ? (
                      <span className="mono text-[var(--ink-faint)]">
                        {' '}({Object.entries(e.args as Record<string, unknown>).slice(0, 2).map(([kk, v]) => `${kk}=${String(v).slice(0, 26)}`).join(', ')})
                      </span>
                    ) : null}
                    {e.tool && e.headline !== e.tool ? <br /> : null}
                    {e.headline !== e.tool ? e.headline : null}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
