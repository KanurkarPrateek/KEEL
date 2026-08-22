export default function Gauge({
  label, value, max, unit, danger,
}: { label: string; value: number; max: number; unit?: string; danger?: boolean }) {
  const pct = Math.min(100, (value / Math.max(max, 1)) * 100);
  const colour = danger ? 'var(--bad)' : pct > 80 ? 'var(--warn)' : 'var(--accent)';
  return (
    <div className="min-w-[118px]">
      <div className="flex items-baseline justify-between gap-3">
        <span className="label">{label}</span>
        <span className="mono text-[11px] font-semibold" style={{ color: danger ? 'var(--bad)' : 'var(--ink)' }}>
          {unit === '₹' ? `₹${(value / 1000).toFixed(0)}k` : value}
          <span className="text-[var(--ink-faint)]">
            /{unit === '₹' ? `₹${(max / 100000).toFixed(1)}L` : max}
          </span>
        </span>
      </div>
      <div className="gauge mt-1.5"><div style={{ width: `${pct}%`, background: colour }} /></div>
    </div>
  );
}
