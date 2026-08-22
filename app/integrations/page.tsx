'use client';

import { useEffect, useState } from 'react';

type Status = {
  llm: { connected: boolean; detail: string; endpoint: string | null };
  email: { connected: boolean; to: string | null; from: string; reason: string };
  spreadsheet: { connected: boolean; detail: string };
  store: { connected: boolean; detail: string };
};

export default function Integrations() {
  const [s, setS] = useState<Status | null>(null);
  useEffect(() => { fetch('/api/integrations').then((r) => r.json()).then(setS); }, []);
  if (!s) return <div className="p-10 text-[13px] text-[var(--ink-dim)]">Loading…</div>;

  return (
    <main className="mx-auto max-w-3xl px-8 py-10">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Integrations</h1>
        <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[var(--ink-dim)]">
          What the agent is actually connected to. Everything here is a transport — the reasoning
          above it does not change when you swap one out.
        </p>
      </header>

      <div className="mt-7 space-y-3">
        <Card
          title="Reasoning model"
          on={s.llm.connected}
          badge={s.llm.detail}
          body={
            s.llm.connected
              ? <>Planner calls go to <code className="mono">{s.llm.endpoint}</code>. This is the only LLM call in the cycle — the arithmetic underneath it is deterministic TypeScript.</>
              : <>Set <code className="mono">LLM_API_KEY</code> and <code className="mono">LLM_ENDPOINT</code> in <code className="mono">.env.local</code>. Without it the agent can perceive but not decide.</>
          }
        />

        <Card
          title="Email"
          on={s.email.connected}
          badge={s.email.connected ? 'live delivery' : 'sandbox only'}
          body={
            s.email.connected ? (
              <>
                Outbound mail is being delivered for real, to <b>{s.email.to}</b> from{' '}
                <code className="mono">{s.email.from}</code>. Replies to that address come back
                through <code className="mono">/api/email/inbound</code> and land in the run as if a
                supplier had written them.
              </>
            ) : (
              <>
                {s.email.reason} Envelopes are real either way — addresses, subjects and threads —
                so turning delivery on is a transport change and nothing above it moves.
              </>
            )
          }
          setup={
            !s.email.connected && (
              <pre className="mono mt-2.5 overflow-x-auto rounded-lg bg-[var(--surface-2)] p-3 text-[11px] leading-relaxed">{`# .env.local
SMTP_ENABLED=true
RESEND_API_KEY=re_...
SMTP_TEST_INBOX=you@yourdomain.com
SMTP_FROM=KEEL <onboarding@resend.dev>`}</pre>
            )
          }
          note="Delivery only ever goes to the address you own, never to an address from the supplier table. §18 of the brief requires the hackathon run to stay simulated, so this is off unless you turn it on."
        />

        <Card
          title="Spreadsheet"
          on
          badge={s.spreadsheet.detail}
          body={
            <>
              Most mid-market plants do not have a planning system — they have a workbook. Inventory
              on one tab, open orders on another, a supplier list someone maintains by hand. Load one
              on the <b>ERP Records</b> page and the agent works off it directly.
            </>
          }
          actions={
            <div className="mt-3 flex gap-2">
              <a href="/api/erp/template" className="btn px-3 py-1.5 text-[12px]">↓ Download template</a>
            </div>
          }
        />

        <Card
          title="Run store"
          on
          badge={s.store.detail}
          body={
            <>
              Run state is one document per run. In-memory in development; set{' '}
              <code className="mono">KV_REST_API_URL</code> and{' '}
              <code className="mono">KV_REST_API_TOKEN</code> to move it to Upstash for a deploy.
            </>
          }
        />
      </div>
    </main>
  );
}

function Card({
  title, on, badge, body, setup, actions, note,
}: {
  title: string; on: boolean; badge: string;
  body: React.ReactNode; setup?: React.ReactNode; actions?: React.ReactNode; note?: string;
}) {
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ background: on ? 'var(--ok)' : 'var(--ink-faint)' }}
        />
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <span className={`chip ${on ? 'chip-ok' : 'chip-neutral'}`}>{badge}</span>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-[var(--ink-dim)]">{body}</p>
      {setup}
      {actions}
      {note && (
        <p className="mt-3 border-t pt-2.5 text-[11px] leading-relaxed text-[var(--ink-faint)]">{note}</p>
      )}
    </section>
  );
}
