import type { Risk } from '@/lib/types';

const inr = (n: number) => n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : `₹${n.toLocaleString('en-IN')}`;

const STATUS_COPY: Record<string, string> = {
  open: 'not yet investigated',
  investigating: 'agent is working it',
  planned: 'plan selected',
  executing: 'plan in motion',
  escalated: 'waiting on a human',
  resolved: 'cover restored',
  accepted: 'accepted as-is',
};

export default function RiskCard({ risk, focused }: { risk: Risk; focused: boolean }) {
  const dying = risk.coverageDays < 3;
  return (
    <div
      className={
        'card p-3.5 transition ' +
        (focused ? 'border-[var(--accent)] shadow-[0_0_0_3px_var(--accent-soft)]' : '')
      }
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="mono text-[12px] font-bold">{risk.id}</span>
          {focused && <span className="chip chip-accent">in focus</span>}
        </div>
        <span className={`chip sev-${risk.severity}`}>{risk.severity}</span>
      </div>

      <div className="mono mt-1 text-[11px] text-[var(--ink-dim)]">{risk.componentId}</div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Metric k="cover" v={`${risk.coverageDays}d`} danger={dying} />
        <Metric k="short" v={`${risk.shortfallUnits}u`} danger={risk.shortfallUnits > 0} />
        <Metric
          k="stockout"
          v={risk.firstStockoutAt ? risk.firstStockoutAt.slice(5, 10).replace('-', '/') : '—'}
          danger={!!risk.firstStockoutAt}
        />
      </div>

      {risk.affectedOrders.length > 0 && (
        <div className="mt-3 space-y-1.5 border-t pt-2.5">
          {risk.affectedOrders.slice(0, 3).map((o) => (
            <div key={o.id} className="flex items-center justify-between text-[11px]">
              <span className="mono font-semibold">{o.id}</span>
              <span className="text-[var(--ink-dim)]">
                <span className={o.priority === 'high' ? 'font-semibold text-[var(--bad)]' : ''}>{o.priority}</span>
                {' · '}slips {o.slipsByDays}d · {inr(o.revenueAtRisk)}
              </span>
            </div>
          ))}
        </div>
      )}

      {risk.openQuestions.length > 0 && (
        <div className="mt-2.5 rounded-lg border border-[#EDD9B8] bg-[var(--warn-soft)] px-2.5 py-2 text-[11px] leading-relaxed text-[var(--warn)]">
          {risk.openQuestions[0]}
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between border-t pt-2 text-[10px]">
        <span className="text-[var(--ink-faint)]">{STATUS_COPY[risk.status] ?? risk.status}</span>
        <span className="mono text-[var(--ink-faint)]">{risk.trigger.slice(0, 34)}</span>
      </div>
    </div>
  );
}

function Metric({ k, v, danger }: { k: string; v: string; danger?: boolean }) {
  return (
    <div className="rounded-lg bg-[var(--surface-2)] px-2 py-1.5">
      <div className="text-[9px] font-bold uppercase tracking-wider text-[var(--ink-faint)]">{k}</div>
      <div className="mono text-[13px] font-semibold" style={{ color: danger ? 'var(--bad)' : 'var(--ink)' }}>{v}</div>
    </div>
  );
}
