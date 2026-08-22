'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { RunState } from '@/lib/types';
import type { Counterfactual } from '@/lib/agent/counterfactual';

const inr = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(2)} lakh` : `₹${Math.round(n).toLocaleString('en-IN')}`);

export default function Impact() {
  const { id } = useParams<{ id: string }>();
  const [run, setRun] = useState<RunState | null>(null);
  const [cf, setCf] = useState<Counterfactual | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/run/${id}`).then((x) => x.json());
    if (r.run) { setRun(r.run); setCf(r.counterfactual); }
  }, [id]);

  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);
  if (!run || !cf) return <div className="p-10 text-[13px] text-[var(--ink-dim)]">Loading…</div>;

  const fired = cf.catches.filter((c) => c.fired);

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">What this prevented</h1>
        <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[var(--ink-dim)]">
          The same Tuesday, run two ways. The counterfactual buyer is not careless — they open the ERP,
          divide stock by daily usage, see a comfortable number and move on to the other 339 part
          numbers. That is competent behaviour given a system reporting {run.components[0]?.currentStock} units.
        </p>
      </header>

      {/* The fork */}
      <section className="mt-7 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#F0C9CB] bg-[var(--bad-soft)] p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--bad)]">
            Without the agent
          </div>
          <div className="mono mt-3 text-[34px] font-bold leading-none text-[var(--bad)]">
            {cf.believedCoverageDays}d
          </div>
          <div className="mt-1 text-[12px] text-[var(--ink-dim)]">
            of cover, as the ERP screen reports it
          </div>

          <ul className="mt-4 space-y-2 text-[12px] leading-relaxed">
            <Li>Delay email filed as “supplier responded”. No action.</Li>
            <Li>Delivery keeps counting as inbound stock.</Li>
            {cf.discoveryISO && (
              <Li>
                Problem discovered <b>at the stockout</b> — {cf.discoveryISO.slice(8, 10)} Sep{' '}
                {cf.discoveryISO.slice(11, 16)}, when the bin is empty.
              </Li>
            )}
            <Li>Line down <b>{cf.downtimeHours} hours</b> waiting for the delayed delivery.</Li>
            <Li>Emergency air freight booked at panic prices.</Li>
          </ul>

          <div className="mt-4 space-y-1.5 border-t border-[#F0C9CB] pt-3">
            <Row k="Downtime" v={inr(cf.downtimeCost)} />
            <Row k="Emergency freight" v={inr(cf.panicFreightCost)} />
            <Row k="Revenue exposed" v={inr(cf.revenueAtRisk)} dim />
            <div className="flex items-baseline justify-between pt-1.5">
              <span className="text-[12px] font-bold">Exposure</span>
              <span className="mono text-[19px] font-bold text-[var(--bad)]">{inr(cf.totalExposure)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#C9DED2] bg-[var(--ok-soft)] p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ok)]">
            With the agent
          </div>
          <div className="mono mt-3 text-[34px] font-bold leading-none text-[var(--ok)]">
            {cf.actualCoverageDays}d
          </div>
          <div className="mt-1 text-[12px] text-[var(--ink-dim)]">
            of cover, reconciled and pessimistic
          </div>

          <ul className="mt-4 space-y-2 text-[12px] leading-relaxed">
            <Li>Delay email parsed: no date, no quantity, hedged. Excluded.</Li>
            <Li>Three stock signals reconciled. Lowest used.</Li>
            <Li>Problem known <b>within minutes</b> of the email arriving.</Li>
            <Li>Alternates sourced in parallel, certification checked first.</Li>
            <Li>Recovery committed, or escalated with a costed brief.</Li>
          </ul>

          <div className="mt-4 space-y-1.5 border-t border-[#C9DED2] pt-3">
            <Row k="Recovery spend" v={inr(cf.actualSpend)} />
            <Row k="Downtime" v="0 hours" />
            <Row k="Detected" v={`${run.cycle} cycles in`} dim />
            <div className="flex items-baseline justify-between pt-1.5">
              <span className="text-[12px] font-bold">Net avoided</span>
              <span className="mono text-[19px] font-bold text-[var(--ok)]">{inr(cf.netSaved)}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Module by module */}
      <section className="mt-9">
        <h2 className="text-[15px] font-semibold">What each part caught</h2>
        <p className="mt-1 text-[12px] text-[var(--ink-dim)]">
          {fired.length} of {cf.catches.length} fired in this run. Remove any one and the row on the
          right is what follows.
        </p>

        <div className="mt-4 space-y-2.5">
          {cf.catches.map((c) => (
            <div
              key={c.module}
              className={'rounded-xl border p-4 ' + (c.fired ? 'bg-[var(--surface)]' : 'bg-[var(--bg)] opacity-60')}
            >
              <div className="flex items-center gap-2">
                <span className={`chip ${c.fired ? 'chip-ok' : 'chip-neutral'}`}>
                  {c.fired ? '✓ fired' : 'not triggered'}
                </span>
                <span className="text-[13px] font-semibold">{c.module}</span>
              </div>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="label">What it caught</div>
                  <p className="mt-1 text-[12px] leading-relaxed">{c.caught}</p>
                </div>
                <div className="rounded-lg bg-[var(--bad-soft)] p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--bad)]">
                    Without it
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-dim)]">{c.withoutIt}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function Li({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-current opacity-40" />
      <span>{children}</span>
    </li>
  );
}
function Row({ k, v, dim }: { k: string; v: string; dim?: boolean }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className={'text-[11px] ' + (dim ? 'text-[var(--ink-faint)]' : 'text-[var(--ink-dim)]')}>{k}</span>
      <span className="mono text-[12px] font-semibold">{v}</span>
    </div>
  );
}
