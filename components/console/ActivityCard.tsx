import type { AuditEntry } from '@/lib/types';

const KIND_STYLE: Record<string, { chip: string; icon: string; border?: string; bg?: string }> = {
  detection:     { chip: 'chip-neutral', icon: '◎' },
  reasoning:     { chip: 'chip-accent',  icon: '💭' },
  tool_call:     { chip: 'chip-accent',  icon: '🔧' },
  decision:      { chip: 'chip-ok',      icon: '✓',  border: '#C9DED2', bg: 'var(--ok-soft)' },
  escalation:    { chip: 'chip-warn',    icon: '⇧',  border: '#EDD9B8', bg: 'var(--warn-soft)' },
  contradiction: { chip: 'chip-bad',     icon: '⛔', border: '#F0C9CB', bg: 'var(--bad-soft)' },
  discrepancy:   { chip: 'chip-warn',    icon: '⚠',  border: '#EDD9B8', bg: 'var(--warn-soft)' },
  replan:        { chip: 'chip-accent',  icon: '↻',  border: '#DED2E9', bg: 'var(--accent-soft)' },
  injection:     { chip: 'chip-bad',     icon: '⚡', border: '#F0C9CB', bg: 'var(--bad-soft)' },
};

export default function ActivityCard({ entry }: { entry: AuditEntry }) {
  const s = KIND_STYLE[entry.kind] ?? KIND_STYLE.detection;
  const highlight = !!s.border;

  return (
    <div
      className="slide-in rounded-xl border p-3"
      style={{
        borderColor: s.border ?? 'var(--border)',
        background: s.bg ?? 'var(--surface)',
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[12px]">{s.icon}</span>
          <span className="mono text-[10px] font-bold text-[var(--ink-faint)]">
            CYCLE {entry.cycle}
          </span>
        </div>
        <span className="mono text-[10px] text-[var(--ink-faint)]">
          {entry.simClock.slice(11, 16)}
        </span>
      </div>

      {entry.reasoning && (
        <p className="mt-2 border-l-2 border-[var(--accent)] pl-2.5 text-[12px] italic leading-relaxed text-[var(--accent-ink)]">
          {entry.reasoning}
        </p>
      )}

      <p
        className={
          'mt-2 text-[12px] leading-relaxed ' +
          (highlight ? 'font-medium' : 'text-[var(--ink-dim)]')
        }
      >
        {entry.tool && <span className="mono font-bold">{entry.tool}</span>}
        {entry.tool && entry.args ? (
          <span className="mono text-[var(--ink-faint)]">
            {' '}({Object.values(entry.args as object).slice(0, 2).join(', ')})
          </span>
        ) : null}
        {entry.tool ? <br /> : null}
        {entry.headline !== entry.tool ? entry.headline : null}
      </p>
    </div>
  );
}
