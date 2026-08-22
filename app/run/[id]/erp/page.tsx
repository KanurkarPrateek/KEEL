'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { RunState } from '@/lib/types';

type Tab = 'inventory' | 'orders' | 'production' | 'suppliers';
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const day = (iso: string) => iso.slice(8, 10) + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+iso.slice(5, 7) - 1];

export default function Erp() {
  const { id } = useParams<{ id: string }>();
  const [run, setRun] = useState<RunState | null>(null);
  const [tab, setTab] = useState<Tab>('orders');
  const [kind, setKind] = useState<'file' | 'url'>('file');
  const [location, setLocation] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/run/${id}`).then((x) => x.json());
    if (r.run) setRun(r.run);
  }, [id]);

  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);

  // Poll the connected sheet independently of the agent, so an edit made while
  // it is paused still shows up here within a few seconds.
  useEffect(() => {
    if (!run?.sheet) return;
    const t = setInterval(() => {
      fetch('/api/sheet/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId: id }),
      }).then(() => load()).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [run?.sheet, id, load]);
  async function connect() {
    setConnecting(true);
    setConnectError(null);
    try {
      const res = await fetch('/api/sheet/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId: id, kind, location: location.trim() }),
      }).then((x) => x.json());
      if (res.error) setConnectError(res.error);
      else { setLocation(''); await load(); }
    } finally { setConnecting(false); }
  }

  async function syncNow() {
    setSyncing(true);
    try {
      await fetch('/api/sheet/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId: id }),
      });
      await load();
    } finally { setSyncing(false); }
  }

  async function disconnect() {
    await fetch('/api/sheet/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runId: id, disconnect: true }),
    });
    await load();
  }

  if (!run) return <div className="p-10 text-[13px] text-[var(--ink-dim)]">Loading…</div>;

  const agentPOs = run.purchaseOrders.filter((p) => p.createdBy === 'agent');
  const rescheduled = run.productionOrders.filter((p) => p.rescheduledByDays !== 0);

  const TABS: [Tab, string, number][] = [
    ['orders', 'Purchase orders', run.purchaseOrders.length],
    ['inventory', 'Inventory', run.components.length],
    ['production', 'Production', run.productionOrders.length],
    ['suppliers', 'Suppliers', run.suppliers.length],
  ];

  return (
    <main className="mx-auto max-w-6xl px-8 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">ERP records</h1>
          <p className="mt-1.5 text-[14px] text-[var(--ink-dim)]">
            The system of record. Rows marked <Sparkle /> were written by the agent.
          </p>
        </div>
        <div className="flex gap-3">
          <Kpi k="POs raised by agent" v={String(agentPOs.length)} />
          <Kpi k="Committed" v={inr(run.budget.spent)} />
          <Kpi k="Orders rescheduled" v={String(rescheduled.length)} />
        </div>
      </header>

      {/* ── Live spreadsheet connection ──────────────────────────────────── */}
      <section className="card mt-5 p-4">
        {!run.sheet ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="label">Data source</div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="chip chip-neutral">seeded scenario</span>
                  <span className="text-[12px] text-[var(--ink-dim)]">
                    Most mid-market plants run on a workbook, not a planning system.
                    Point the agent at yours and it re-reads it every cycle.
                  </span>
                </div>
              </div>
              <a href="/api/erp/template" className="btn px-3 py-1.5 text-[12px]">↓ Get a template</a>
            </div>

            <div className="mt-3.5 flex flex-wrap items-end gap-2 border-t pt-3.5">
              <div className="min-w-[300px] flex-1">
                <div className="label">Connect a live sheet</div>
                <div className="mt-1.5 flex gap-2">
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as 'file' | 'url')}
                    className="px-2.5 py-1.5 text-[12px]"
                  >
                    <option value="url">Google Sheets</option>
                    <option value="file">File on this machine</option>
                  </select>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={kind === 'file'
                      ? '/Users/you/Desktop/plant-stock.xlsx'
                      : 'Paste the link from your browser address bar'}
                    className="mono flex-1 px-2.5 py-1.5 text-[12px]"
                  />
                  <button onClick={connect} disabled={connecting || !location.trim()} className="btn btn-primary px-4 py-1.5 text-[12px]">
                    {connecting ? 'Checking…' : 'Connect'}
                  </button>
                </div>
                {kind === 'url' ? (
                  <div className="mt-2 rounded-lg bg-[var(--surface-2)] px-3 py-2.5">
                    <div className="text-[11px] font-semibold">Two steps in Google Sheets</div>
                    <ol className="mt-1 space-y-0.5 text-[11px] leading-relaxed text-[var(--ink-dim)]">
                      <li><b className="text-[var(--ink)]">1.</b> Share → General access → <b className="text-[var(--ink)]">Anyone with the link</b>, Viewer</li>
                      <li><b className="text-[var(--ink)]">2.</b> Copy the URL from your address bar and paste it above</li>
                    </ol>
                    <p className="mt-1.5 text-[11px] text-[var(--ink-faint)]">
                      Tab names must match the template: Inventory · Purchase Orders · Suppliers ·
                      Production Orders. Edit a cell in Google Sheets and the agent picks it up within seconds.
                    </p>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--ink-faint)]">
                    Keep the workbook open in Excel. Edit a cell, save, and the agent notices on its next cycle.
                  </p>
                )}
              </div>
            </div>
            {connectError && (
              <div className="mt-2.5 rounded-lg border border-[#F0C9CB] bg-[var(--bad-soft)] px-3 py-2 text-[12px] text-[var(--bad)]">
                {connectError}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="label">Live data source</div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="chip chip-ok">
                    <span className="pulse">●</span> connected
                  </span>
                  <span className="mono truncate text-[12px] font-semibold">
                    {run.sheet.kind === 'url' ? 'Google Sheets' : (run.sheet.displayLocation ?? run.sheet.location)}
                  </span>
                  {run.sheet.kind === 'url' && (
                    <a
                      href={run.sheet.displayLocation ?? run.sheet.location}
                      target="_blank" rel="noreferrer"
                      className="text-[11px] font-semibold text-[var(--accent-ink)] underline"
                    >
                      open sheet ↗
                    </a>
                  )}
                </div>
                <div className="mono mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--ink-dim)]">
                  <span>{run.sheet.checks} checks</span>
                  <span>{run.sheet.changes} change{run.sheet.changes === 1 ? '' : 's'} picked up</span>
                  {run.sheet.lastCheckedAt && (
                    <span>last checked {new Date(run.sheet.lastCheckedAt).toLocaleTimeString('en-IN', { hour12: false })}</span>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={syncNow} disabled={syncing} className="btn px-3 py-1.5 text-[12px]">
                  {syncing ? 'Checking…' : '↻ Check now'}
                </button>
                <a href={`/api/erp/export?runId=${id}`} className="btn px-3 py-1.5 text-[12px]">↓ Export</a>
                <button onClick={disconnect} className="btn px-3 py-1.5 text-[12px]">Disconnect</button>
              </div>
            </div>

            {run.sheet.lastError && (
              <div className="mt-2.5 rounded-lg border border-[#F0C9CB] bg-[var(--bad-soft)] px-3 py-2 text-[12px] text-[var(--bad)]">
                {run.sheet.lastError}
              </div>
            )}

            {run.sheet.lastDiff.length > 0 && (
              <div className="mt-3 rounded-lg border border-[#DED2E9] bg-[var(--accent-soft)] px-3 py-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-ink)]">
                  Last change picked up
                  {run.sheet.lastChangedAt && (
                    <span className="ml-2 font-normal normal-case text-[var(--ink-faint)]">
                      {new Date(run.sheet.lastChangedAt).toLocaleTimeString('en-IN', { hour12: false })}
                    </span>
                  )}
                </div>
                <ul className="mt-1.5 space-y-0.5">
                  {run.sheet.lastDiff.map((d) => (
                    <li key={d} className="mono text-[11px] text-[var(--ink)]">· {d}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      <div className="mt-6 flex gap-1 border-b">
        {TABS.map(([t, label, count]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              '-mb-px border-b-2 px-4 py-2.5 text-[13px] font-semibold transition ' +
              (tab === t
                ? 'border-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-transparent text-[var(--ink-dim)] hover:text-[var(--ink)]')
            }
          >
            {label} <span className="text-[var(--ink-faint)]">{count}</span>
          </button>
        ))}
      </div>

      <div className="card mt-5 overflow-hidden">
        <div className="overflow-x-auto">
          {tab === 'orders' && (
            <Table head={['PO', 'Component', 'Supplier', 'Qty', 'Unit', 'Value', 'Due', 'Status', 'Counted?']}>
              {run.purchaseOrders.map((p) => (
                <tr key={p.id} className={p.createdBy === 'agent' ? 'bg-[var(--accent-soft)]' : ''}>
                  <Td mono bold>{p.id} {p.createdBy === 'agent' && <Sparkle />}</Td>
                  <Td mono>{p.componentId}</Td>
                  <Td mono>{p.supplierId}</Td>
                  <Td mono right>{p.quantity}</Td>
                  <Td mono right>₹{p.unitPrice}</Td>
                  <Td mono right>{inr(p.totalValue)}</Td>
                  <Td>{day(p.expectedDelivery)}</Td>
                  <Td><span className={`chip ${p.status === 'delayed' ? 'chip-bad' : p.status === 'delivered' ? 'chip-ok' : 'chip-neutral'}`}>{p.status}</span></Td>
                  <Td>
                    {p.trusted
                      ? <span className="chip chip-ok">counted</span>
                      : <span className="chip chip-bad" title="Backing supplier claim failed verification">excluded</span>}
                  </Td>
                </tr>
              ))}
            </Table>
          )}

          {tab === 'inventory' && (
            <Table head={['Component', 'Name', 'ERP stock', 'Usable', 'Daily use', 'Safety', 'Min quality', 'Certs required', 'Updated']}>
              {run.components.map((c) => {
                const gap = c.currentStock - c.usableStock;
                return (
                  <tr key={c.id}>
                    <Td mono bold>{c.id}</Td>
                    <Td>{c.name}</Td>
                    <Td mono right>{c.currentStock}</Td>
                    <Td mono right>
                      <span style={{ color: gap > 0 ? 'var(--bad)' : 'inherit' }}>{c.usableStock}</span>
                      {gap > 0 && <span className="ml-1 text-[10px] text-[var(--bad)]">−{gap}</span>}
                    </Td>
                    <Td mono right>{c.dailyUsage}</Td>
                    <Td mono right>{c.safetyStock}</Td>
                    <Td mono right>{c.minQualityScore.toFixed(2)}</Td>
                    <Td>{c.requiredCerts.length ? c.requiredCerts.join(', ') : <span className="text-[var(--ink-faint)]">—</span>}</Td>
                    <Td>{c.lastUpdated.slice(11, 16)}</Td>
                  </tr>
                );
              })}
            </Table>
          )}

          {tab === 'production' && (
            <Table head={['Order', 'Product', 'Component', 'Units', 'Deadline', 'Priority', 'Revenue', 'Downtime/hr', 'Reschedulable']}>
              {run.productionOrders.map((p) => (
                <tr key={p.id} className={p.rescheduledByDays ? 'bg-[var(--accent-soft)]' : ''}>
                  <Td mono bold>{p.id} {p.rescheduledByDays !== 0 && <Sparkle />}</Td>
                  <Td>{p.product}</Td>
                  <Td mono>{p.requiredComponent}</Td>
                  <Td mono right>{p.unitsPlanned}</Td>
                  <Td>
                    {day(p.deadline)}
                    {p.rescheduledByDays !== 0 && (
                      <span className="ml-1 text-[10px] font-semibold text-[var(--accent-ink)]">
                        +{p.rescheduledByDays}d
                      </span>
                    )}
                  </Td>
                  <Td><span className={`chip sev-${p.priority === 'high' ? 'critical' : p.priority === 'medium' ? 'medium' : 'low'}`}>{p.priority}</span></Td>
                  <Td mono right>{inr(p.revenueValue)}</Td>
                  <Td mono right>{inr(p.downtimeCostPerHour)}</Td>
                  <Td>{p.rescheduleAllowed ? 'yes' : <span className="text-[var(--ink-faint)]">no</span>}</Td>
                </tr>
              ))}
            </Table>
          )}

          {tab === 'suppliers' && (
            <Table head={['Supplier', 'Name', 'Component', 'Price', 'Lead', 'Available', 'MOQ', 'Quality', 'Reliability', 'Certifications']}>
              {run.suppliers.map((s) => {
                const mem = run.supplierMemory[s.id];
                const cut = mem && mem.effectiveReliability < s.reliabilityScore;
                return (
                  <tr key={s.id} className={cut ? 'bg-[var(--bad-soft)]' : ''}>
                    <Td mono bold>{s.id}</Td>
                    <Td>{s.name}</Td>
                    <Td mono>{s.componentId}</Td>
                    <Td mono right>₹{s.unitPrice}</Td>
                    <Td mono right>{s.leadTimeDays}d</Td>
                    <Td mono right>{s.availableQuantity}</Td>
                    <Td mono right>{s.minOrderQuantity}</Td>
                    <Td mono right>{s.qualityScore.toFixed(2)}</Td>
                    <Td mono right>
                      {cut ? (
                        <span className="font-bold text-[var(--bad)]">
                          {mem!.effectiveReliability.toFixed(2)}
                          <span className="ml-1 font-normal text-[var(--ink-faint)] line-through">{s.reliabilityScore.toFixed(2)}</span>
                        </span>
                      ) : s.reliabilityScore.toFixed(2)}
                    </Td>
                    <Td>{s.certifications.join(', ') || <span className="text-[var(--ink-faint)]">none</span>}</Td>
                  </tr>
                );
              })}
            </Table>
          )}
        </div>
      </div>
    </main>
  );
}

function Sparkle() {
  return <span className="ml-1 text-[11px] text-[var(--accent-ink)]" title="Written by the agent">✦</span>;
}
function Kpi({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl border bg-[var(--surface)] px-4 py-2.5">
      <div className="label">{k}</div>
      <div className="mono mt-0.5 text-[16px] font-bold">{v}</div>
    </div>
  );
}
function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <table className="w-full text-[12px]">
      <thead>
        <tr className="border-b bg-[var(--surface-2)]">
          {head.map((h, i) => (
            <th key={h} className={'px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--ink-faint)] ' + (i > 2 ? 'text-right' : 'text-left')}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y">{children}</tbody>
    </table>
  );
}
function Td({ children, mono, bold, right }: { children: React.ReactNode; mono?: boolean; bold?: boolean; right?: boolean }) {
  return (
    <td className={`px-3 py-2 ${mono ? 'mono' : ''} ${bold ? 'font-bold' : ''} ${right ? 'text-right' : ''}`}>
      {children}
    </td>
  );
}
