'use client';

import { useMemo, useState } from 'react';
import { computeCoverage, severityFromCoverage } from '@/lib/solve/coverage';
import { parseCommitment } from '@/lib/solve/claims';
import type { Component, ProductionOrder, PurchaseOrder } from '@/lib/types';

const NOW = '2026-09-01T09:00:00.000Z';
const addDays = (iso: string, d: number) => new Date(new Date(iso).getTime() + d * 864e5).toISOString();
const addHours = (iso: string, h: number) => new Date(new Date(iso).getTime() + h * 36e5).toISOString();
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-wider text-[var(--ink-dim)]">{label}</span>
        {hint && <span className="text-[10px] text-[var(--ink-dim)]">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

function Num({ value, onChange, step = 1 }: { value: number; onChange: (n: number) => void; step?: number }) {
  return (
    <input
      type="number" value={value} step={step}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mono mt-1 w-full rounded-md border border-[var(--line)] bg-[var(--panel-2)] px-2.5 py-1.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
    />
  );
}

export default function Lab() {
  // ── Coverage lab state ───────────────────────────────────────────────────
  const [erpStock, setErpStock] = useState(800);
  const [usable, setUsable] = useState(390);
  const [dailyUsage, setDailyUsage] = useState(90);
  const [safety, setSafety] = useState(150);
  const [hoursStale, setHoursStale] = useState(23);
  const [poQty, setPoQty] = useState(1000);
  const [poArrivesInDays, setPoArrivesInDays] = useState(3);
  const [poTrusted, setPoTrusted] = useState(true);
  const [orderUnits, setOrderUnits] = useState(700);
  const [orderDueInDays, setOrderDueInDays] = useState(5);

  const coverage = useMemo(() => {
    const component: Component = {
      id: 'COMP-104', name: 'Motor Driver IC',
      currentStock: erpStock, usableStock: usable, _physicalStock: usable,
      dailyUsage, safetyStock: safety, minQualityScore: 0.85,
      requiredCerts: ['Automotive-Grade'], unitCostBaseline: 118,
      lastUpdated: addHours(NOW, -hoursStale),
    };
    const pos: PurchaseOrder[] = [{
      id: 'PO-7712', componentId: 'COMP-104', supplierId: 'SUP-21',
      quantity: poQty, expectedDelivery: addDays(NOW, poArrivesInDays),
      status: 'in_transit', unitPrice: 118, totalValue: poQty * 118,
      trusted: poTrusted, createdBy: 'seed',
    }];
    const prods: ProductionOrder[] = [{
      id: 'PROD-882', product: 'Smart Controller Unit', requiredComponent: 'COMP-104',
      unitsPlanned: orderUnits, componentPerUnit: 1, deadline: addDays(NOW, orderDueInDays),
      priority: 'high', revenueValue: 2450000, downtimeCostPerHour: 18000,
      rescheduleAllowed: false, rescheduledByDays: 0,
    }];
    const cov = computeCoverage({ component, purchaseOrders: pos, productionOrders: prods, nowISO: NOW });
    return { cov, severity: severityFromCoverage(cov, NOW), naive: erpStock / dailyUsage };
  }, [erpStock, usable, dailyUsage, safety, hoursStale, poQty, poArrivesInDays, poTrusted, orderUnits, orderDueInDays]);

  // ── Commitment lab state ─────────────────────────────────────────────────
  const PRESETS = [
    { label: 'The real one', text: 'Due to transport issues, delivery may be delayed by 5-7 days. We are trying to resolve this and will update soon.' },
    { label: 'Genuinely firm', text: 'Confirmed. We will send 600 units on 2026-09-04 by road.' },
    { label: 'A claim of fact', text: 'The shipment has been dispatched and is on its way to you.' },
    { label: 'Looks firm, is not', text: 'We can allocate 400 units and it should reach you around the 5th.' },
  ];
  const [reply, setReply] = useState(PRESETS[0].text);
  const parsed = useMemo(() => parseCommitment(reply), [reply]);

  const { cov, severity, naive } = coverage;
  const sevClass = `chip sev-${severity}`;

  return (
    <main className="mx-auto max-w-[1400px] p-6">
      <header className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">KEEL — Lab</h1>
        <p className="mt-1 text-sm text-[var(--ink-dim)]">
          The decision engines, exposed. Change any input and watch the conclusion move.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ── PART 1 ─────────────────────────────────────────────────────── */}
        <section className="panel p-5">
          <div className="mb-1 flex items-center gap-2">
            <span className="chip" style={{ color: 'var(--accent)' }}>PART 1</span>
            <h2 className="text-sm font-semibold">How many days until the line stops?</h2>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-[var(--ink-dim)]">
            Three systems disagree about how much stock you have. KEEL always takes the lowest —
            overstating stock costs you the plant, understating costs a little carrying cost.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <Field label="ERP stock" hint="what the system believes"><Num value={erpStock} onChange={setErpStock} step={10} /></Field>
            <Field label="Warehouse usable" hint="what the floor confirms"><Num value={usable} onChange={setUsable} step={10} /></Field>
            <Field label="Daily usage"><Num value={dailyUsage} onChange={setDailyUsage} step={5} /></Field>
            <Field label="Safety stock" hint="reserved"><Num value={safety} onChange={setSafety} step={10} /></Field>
            <Field label="Record age" hint="hours since update"><Num value={hoursStale} onChange={setHoursStale} /></Field>
            <Field label="Order due in" hint="days"><Num value={orderDueInDays} onChange={setOrderDueInDays} /></Field>
            <Field label="Inbound PO qty"><Num value={poQty} onChange={setPoQty} step={50} /></Field>
            <Field label="Arrives in" hint="days"><Num value={poArrivesInDays} onChange={setPoArrivesInDays} /></Field>
            <Field label="Order size" hint="units"><Num value={orderUnits} onChange={setOrderUnits} step={50} /></Field>
            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={poTrusted} onChange={(e) => setPoTrusted(e.target.checked)} className="accent-[var(--accent)]" />
                <span className={poTrusted ? '' : 'text-[var(--bad)]'}>PO is trusted</span>
              </label>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[var(--line)] bg-[var(--panel-2)] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[var(--ink-dim)]">Spreadsheet maths</div>
              <div className="mono mt-1 text-2xl text-[var(--ok)]">{naive.toFixed(1)}d</div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-dim)]">{erpStock} ÷ {dailyUsage}</div>
            </div>
            <div className="rounded-lg border p-3" style={{ borderColor: cov.coverageDays < 3 ? 'var(--bad)' : 'var(--line)', background: 'var(--panel-2)' }}>
              <div className="text-[10px] uppercase tracking-wider text-[var(--ink-dim)]">KEEL</div>
              <div className="mono mt-1 text-2xl" style={{ color: cov.coverageDays < 3 ? 'var(--bad)' : 'var(--ok)' }}>{cov.coverageDays}d</div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-dim)]">basis {cov.stockBasis} · {cov.basisSource.replace(/_/g, ' ')}</div>
            </div>
          </div>

          {cov.discrepancyDetail && (
            <div className="mt-3 rounded-lg border border-[#7a5416] bg-[#2a2109] p-2.5 text-[11px] leading-relaxed text-[#ffd7a8]">
              ⚠ {cov.discrepancyDetail}
            </div>
          )}

          <div className="mt-4 space-y-2 text-xs">
            <Row k="Available for production" v={`${cov.availableForProduction} units`} />
            <Row k="First stockout" v={cov.firstStockoutAt ? cov.firstStockoutAt.slice(0, 16).replace('T', ' ') : 'none in 30 days'} />
            <Row k="Shortfall" v={`${cov.shortfallUnits} units`} />
            <Row k="Severity" v={<span className={sevClass}>{severity}</span>} />
          </div>

          {cov.affectedOrders.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 text-[10px] uppercase tracking-wider text-[var(--ink-dim)]">Orders at risk</div>
              {cov.affectedOrders.map((o) => (
                <div key={o.id} className="mb-1.5 rounded-md border border-[var(--line)] bg-[var(--panel-2)] p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="mono font-semibold">{o.id}</span>
                    <span className={`chip sev-${o.priority === 'high' ? 'critical' : o.priority === 'medium' ? 'medium' : 'low'}`}>{o.priority}</span>
                  </div>
                  <div className="mt-1 text-[var(--ink-dim)]">
                    slips {o.slipsByDays}d · due {o.deadline.slice(0, 10)} · {inr(o.revenueAtRisk)} at risk
                  </div>
                </div>
              ))}
            </div>
          )}

          {cov.excludedInbound.length > 0 && (
            <div className="mt-3 rounded-lg border border-[#7a2b26] bg-[#2a1210] p-2.5 text-[11px] text-[#ffb4ab]">
              {cov.excludedInbound.map((e) => <div key={e.poId}>✗ {e.poId} ({e.qty} units) excluded — {e.reason}</div>)}
            </div>
          )}

          <p className="mt-4 border-t border-[var(--line)] pt-3 text-[11px] leading-relaxed text-[var(--ink-dim)]">
            <strong className="text-[var(--ink)]">Try it:</strong> set the inbound PO to arrive in 3 days with the
            order due in 5. Total quantity is plenty, but the line still stops — enough units, wrong week.
            Then untick “PO is trusted” to see what happens when a supplier’s claim doesn’t hold up.
          </p>
        </section>

        {/* ── PART 2 ─────────────────────────────────────────────────────── */}
        <section className="panel p-5">
          <div className="mb-1 flex items-center gap-2">
            <span className="chip" style={{ color: 'var(--accent)' }}>PART 2</span>
            <h2 className="text-sm font-semibold">Is this a commitment, or a feeling?</h2>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-[var(--ink-dim)]">
            A reply counts only if it has a specific date <em>and</em> a specific quantity <em>and</em> no hedging.
            Philips told Ericsson “about a week”. It was nine months, and it cost $2.34bn.
          </p>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p.label} onClick={() => setReply(p.text)}
                className="rounded-md border border-[var(--line)] bg-[var(--panel-2)] px-2.5 py-1 text-[11px] text-[var(--ink-dim)] transition hover:border-[var(--accent)] hover:text-[var(--ink)]">
                {p.label}
              </button>
            ))}
          </div>

          <textarea
            value={reply} onChange={(e) => setReply(e.target.value)} rows={4}
            placeholder="Write a supplier reply and see whether it survives…"
            className="mono w-full resize-none rounded-md border border-[var(--line)] bg-[var(--panel-2)] p-3 text-[13px] leading-relaxed outline-none focus:border-[var(--accent)]"
          />

          <div className={`mt-4 rounded-lg border p-3 ${parsed.isFirm ? 'border-[#1f5c2e] bg-[#0d2413]' : 'border-[#7a2b26] bg-[#2a1210]'}`}>
            <div className="mono text-sm font-semibold" style={{ color: parsed.isFirm ? 'var(--ok)' : 'var(--bad)' }}>
              {parsed.isFirm ? '✓ FIRM COMMITMENT' : '✗ NON-COMMITMENT'}
            </div>
            <div className="mt-1 text-[11px] leading-relaxed" style={{ color: parsed.isFirm ? '#b9e6c0' : '#ffb4ab' }}>
              {parsed.isFirm
                ? 'The plan may be updated on this. There is a date, a quantity, and nothing hedged.'
                : 'The PO stops counting toward coverage. The agent writes back demanding a specific date and quantity.'}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <Cell k="Date" v={parsed.date ?? '—'} ok={!!parsed.date} />
            <Cell k="Quantity" v={parsed.quantity ? String(parsed.quantity) : '—'} ok={!!parsed.quantity} />
            <Cell k="Hedges" v={String(parsed.hedges.length)} ok={parsed.hedges.length === 0} />
          </div>

          {parsed.hedges.length > 0 && (
            <div className="mt-3">
              <div className="mb-1.5 text-[10px] uppercase tracking-wider text-[var(--ink-dim)]">Hedging detected</div>
              <div className="flex flex-wrap gap-1.5">
                {parsed.hedges.map((h) => (
                  <span key={h} className="chip sev-medium">{h}</span>
                ))}
              </div>
            </div>
          )}

          {parsed.claims.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 text-[10px] uppercase tracking-wider text-[var(--ink-dim)]">Claims of fact — must be checked against evidence</div>
              {parsed.claims.map((c, i) => (
                <div key={i} className="mb-1.5 rounded-md border border-[#7a5416] bg-[#2a2109] p-2.5 text-[11px] text-[#ffd7a8]">
                  <span className="mono font-semibold">{c.kind}</span> — “{c.raw}”
                </div>
              ))}
            </div>
          )}

          <p className="mt-4 border-t border-[var(--line)] pt-3 text-[11px] leading-relaxed text-[var(--ink-dim)]">
            <strong className="text-[var(--ink)]">Try it:</strong> take the firm reply and change “will send” to
            “should send”. One word, and a plan you could build on becomes a plan you can’t.
          </p>
        </section>
      </div>
    </main>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-[var(--line)] pb-1.5">
      <span className="text-[var(--ink-dim)]">{k}</span>
      <span className="mono">{v}</span>
    </div>
  );
}

function Cell({ k, v, ok }: { k: string; v: string; ok: boolean }) {
  return (
    <div className="rounded-lg border border-[var(--line)] bg-[var(--panel-2)] p-2.5">
      <div className="text-[10px] uppercase tracking-wider text-[var(--ink-dim)]">{k}</div>
      <div className="mono mt-0.5 text-sm" style={{ color: ok ? 'var(--ok)' : 'var(--bad)' }}>{v}</div>
    </div>
  );
}
