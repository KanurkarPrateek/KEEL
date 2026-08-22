'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SCENARIOS, type ScenarioId } from '@/lib/sim/seed';

type RunRow = { id: string; scenario: string; startedAt: string; status: string };

const ORDER: ScenarioId[] = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'];

export default function MissionControl() {
  const router = useRouter();
  const [selected, setSelected] = useState<ScenarioId>('S7');
  const [seed, setSeed] = useState(42);
  const [starting, setStarting] = useState(false);
  const [runs, setRuns] = useState<RunRow[]>([]);

  useEffect(() => {
    fetch('/api/run').then((r) => r.json()).then((d) => setRuns(d.runs ?? [])).catch(() => {});
  }, []);

  async function start() {
    setStarting(true);
    const res = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario: selected, seed }),
    });
    const { runId } = await res.json();
    router.push(`/run/${runId}`);
  }

  return (
    <main className="mx-auto max-w-5xl px-8 py-10">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Mission Control</h1>
        <p className="mt-1.5 text-[14px] text-[var(--ink-dim)]">
          Choose a disruption to put the agent through, then watch it work.
        </p>
      </header>

      {/* Starting position — orient someone who has never seen this before */}
      <section className="card mt-6 p-5">
        <div className="label">The plant, before anything goes wrong</div>
        <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          <Stat k="Site" v="Pune-Plant-1" />
          <Stat k="Component at risk" v="COMP-104" sub="Motor Driver IC" />
          <Stat k="Usable stock" v="390 units" sub="90/day consumption" />
          <Stat k="Order at stake" v="PROD-882" sub="due 06 Sep · ₹24.5L" />
        </div>
      </section>

      {/* Scenario picker */}
      <section className="mt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">Choose a disruption</h2>
          <span className="text-[12px] text-[var(--ink-dim)]">
            Each one triggers different hidden tests
          </span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ORDER.map((id) => {
            const s = SCENARIOS[id];
            const active = selected === id;
            const hero = id === 'S7';
            return (
              <button
                key={id}
                onClick={() => setSelected(id)}
                className={
                  'rounded-xl border p-4 text-left transition ' +
                  (active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-[0_0_0_3px_var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)]')
                }
              >
                <div className="flex items-center justify-between">
                  <span className="mono text-[12px] font-bold text-[var(--ink-dim)]">{id}</span>
                  {hero && <span className="chip chip-accent">recommended</span>}
                </div>
                <div className="mt-1.5 text-[14px] font-semibold leading-snug">{s.name}</div>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-dim)]">{s.blurb}</p>
                {s.hiddenTests.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {s.hiddenTests.map((t) => (
                      <span key={t} className="chip chip-neutral">{t}</span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Launch */}
      <section className="card-raised mt-6 flex flex-wrap items-end justify-between gap-5 p-5">
        <div>
          <div className="label">Seed</div>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              className="mono w-28 px-2.5 py-1.5 text-[13px]"
            />
            <button
              onClick={() => setSeed(Math.floor(Math.random() * 100000))}
              className="btn px-3 py-1.5 text-[12px]"
              title="Randomise"
            >
              ⟳ New seed
            </button>
          </div>
          <p className="mt-2 max-w-md text-[11px] leading-relaxed text-[var(--ink-faint)]">
            A new seed changes supplier names, thresholds and the timing of injected disruptions.
            Run one in front of judges — it is the only convincing answer to “is this hardcoded?”
          </p>
        </div>

        <button onClick={start} disabled={starting} className="btn btn-primary px-6 py-2.5 text-[14px]">
          {starting ? 'Starting…' : `▶ Start ${selected}`}
        </button>
      </section>

      {/* History */}
      {runs.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[15px] font-semibold">Recent runs</h2>
          <div className="card mt-3 divide-y overflow-hidden">
            {runs.slice(0, 6).map((r) => (
              <button
                key={r.id}
                onClick={() => router.push(`/run/${r.id}`)}
                className="flex w-full items-center gap-4 px-4 py-3 text-left transition hover:bg-[var(--surface-2)]"
              >
                <span className="mono text-[12px] font-bold">{r.scenario}</span>
                <span className="flex-1 text-[12px] text-[var(--ink-dim)]">
                  {new Date(r.startedAt).toLocaleString('en-IN', {
                    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                  })}
                </span>
                <span className={`chip ${r.status === 'done' ? 'chip-ok' : r.status === 'awaiting_approval' ? 'chip-warn' : 'chip-accent'}`}>
                  {r.status.replace(/_/g, ' ')}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div>
      <div className="label">{k}</div>
      <div className="mono mt-1 text-[13px] font-semibold">{v}</div>
      {sub && <div className="mt-0.5 text-[11px] text-[var(--ink-faint)]">{sub}</div>}
    </div>
  );
}
