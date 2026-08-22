import { NextResponse } from 'next/server';
import { emailStatus } from '@/lib/sim/mail';
import { llmConfigured, llmDescribe } from '@/lib/agent/llm';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mail = emailStatus();
  return NextResponse.json({
    llm: {
      connected: llmConfigured(),
      detail: llmDescribe(),
      endpoint: (process.env.LLM_ENDPOINT ?? '').replace(/^https?:\/\//, '') || null,
    },
    email: {
      connected: mail.enabled,
      to: mail.to,
      from: mail.from,
      reason: mail.reason,
    },
    spreadsheet: { connected: true, detail: 'xlsx import and export' },
    store: {
      connected: true,
      detail: process.env.KV_REST_API_URL ? 'Upstash Redis' : 'in-memory (dev)',
    },
  });
}
