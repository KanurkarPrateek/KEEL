'use client';

import Link from 'next/link';
import { usePathname, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Nav is run-scoped: most screens only mean something once a run exists. */
const ITEMS = [
  { key: 'mission',   label: 'Mission Control', href: () => '/',                          icon: Target,   needsRun: false },
  { key: 'console',   label: 'Agent Console',   href: (r: string) => `/run/${r}`,         icon: Activity, needsRun: true  },
  { key: 'approvals', label: 'Approvals',       href: (r: string) => `/run/${r}/approvals`, icon: Stamp,  needsRun: true  },
  { key: 'mail',      label: 'Mail',            href: (r: string) => `/run/${r}/mail`,    icon: Mail,     needsRun: true  },
  { key: 'suppliers', label: 'Suppliers',       href: (r: string) => `/run/${r}/suppliers`, icon: Truck,  needsRun: true  },
  { key: 'erp',       label: 'ERP Records',     href: (r: string) => `/run/${r}/erp`,     icon: Table,    needsRun: true  },
  { key: 'impact',    label: 'What it prevented', href: (r: string) => `/run/${r}/impact`, icon: Shield, needsRun: true  },
  { key: 'audit',     label: 'Audit & Score',   href: (r: string) => `/run/${r}/audit`,   icon: Scroll,   needsRun: true  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const params = useParams();
  const runId = (params?.id as string) ?? '';
  const [pendingApprovals, setPending] = useState(0);

  // Poll for anything waiting on a human. The badge is the only signal that the
  // agent has stopped and needs you, so it has to keep up on its own.
  useEffect(() => {
    if (!runId) { setPending(0); return; }
    let alive = true;
    const check = async () => {
      try {
        const r = await fetch(`/api/run/${runId}`).then((x) => x.json());
        if (alive && r.run) {
          setPending(r.run.approvals.filter((a: { decision: string }) => a.decision === 'pending').length);
        }
      } catch { /* transient — the next poll will catch up */ }
    };
    check();
    const t = setInterval(check, 2500);
    return () => { alive = false; clearInterval(t); };
  }, [runId, pathname]);

  const isActive = (key: string) => {
    if (key === 'mission') return pathname === '/';
    if (key === 'console') return /^\/run\/[^/]+$/.test(pathname);
    return pathname.endsWith(`/${key === 'suppliers' ? 'suppliers' : key}`);
  };

  return (
    <aside className="flex w-[228px] shrink-0 flex-col border-r bg-[var(--surface)]">
      <div className="border-b px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-sm font-bold text-white">
            K
          </div>
          <div>
            <div className="text-[15px] font-bold leading-none tracking-tight">KEEL</div>
            <div className="mt-1 text-[10px] leading-none text-[var(--ink-faint)]">
              Disruption Control
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 p-3">
        {ITEMS.map((item) => {
          const disabled = item.needsRun && !runId;
          const active = isActive(item.key);
          const Icon = item.icon;
          const body = (
            <>
              <Icon active={active} />
              <span className="flex-1 text-left">{item.label}</span>
              {item.key === 'approvals' && pendingApprovals > 0 && (
                <span className="chip chip-bad pulse">{pendingApprovals}</span>
              )}
            </>
          );
          const cls =
            'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ' +
            (active
              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
              : disabled
                ? 'cursor-not-allowed text-[var(--ink-faint)]'
                : 'text-[var(--ink-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]');

          return disabled ? (
            <div key={item.key} className={cls} title="Start a run first">{body}</div>
          ) : (
            <Link key={item.key} href={item.href(runId)} className={cls}>{body}</Link>
          );
        })}
      </nav>

      <div className="space-y-0.5 border-t p-3">
        <Link
          href="/integrations"
          className={
            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ' +
            (pathname === '/integrations'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
              : 'text-[var(--ink-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]')
          }
        >
          <Plug active={pathname === '/integrations'} />
          <span>Integrations</span>
        </Link>
        <Link
          href="/lab"
          className={
            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ' +
            (pathname === '/lab'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
              : 'text-[var(--ink-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]')
          }
        >
          <Beaker active={pathname === '/lab'} />
          <span>Engine Lab</span>
        </Link>

      </div>
    </aside>
  );
}

/* ── Icons. Inline so there is no dependency and no flash. ──────────────── */
type IP = { active?: boolean };
const S = (a?: boolean) => ({
  width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none',
  stroke: a ? 'var(--accent-ink)' : 'currentColor',
  strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
});

function Target({ active }: IP) {
  return <svg {...S(active)}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></svg>;
}
function Activity({ active }: IP) {
  return <svg {...S(active)}><path d="M3 12h4l3 8 4-16 3 8h4" /></svg>;
}
function Stamp({ active }: IP) {
  return <svg {...S(active)}><path d="M9 3h6a3 3 0 0 1 3 3c0 2-2 3-2 5h-8c0-2-2-3-2-5a3 3 0 0 1 3-3Z" /><rect x="4" y="15" width="16" height="5" rx="1.5" /></svg>;
}
function Mail({ active }: IP) {
  return <svg {...S(active)}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>;
}
function Truck({ active }: IP) {
  return <svg {...S(active)}><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.6" /><circle cx="17" cy="18" r="1.6" /></svg>;
}
function Table({ active }: IP) {
  return <svg {...S(active)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 10v10" /></svg>;
}
function Shield({ active }: IP) {
  return <svg {...S(active)}><path d="M12 3l7 3v5c0 4.4-3 8.3-7 10-4-1.7-7-5.6-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></svg>;
}
function Scroll({ active }: IP) {
  return <svg {...S(active)}><path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2V4Z" /><path d="M6 4a2 2 0 0 0-2 2v2h2" /><path d="M10 9h6M10 13h6" /></svg>;
}
function Plug({ active }: IP) {
  return <svg {...S(active)}><path d="M9 3v6M15 3v6" /><path d="M6 9h12v3a6 6 0 0 1-12 0V9Z" /><path d="M12 18v3" /></svg>;
}
function Beaker({ active }: IP) {
  return <svg {...S(active)}><path d="M9 3v6L4.5 17A2 2 0 0 0 6.3 20h11.4a2 2 0 0 0 1.8-3L15 9V3" /><path d="M8 3h8M7.5 14h9" /></svg>;
}
