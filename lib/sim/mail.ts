import type { Message, RunState, Supplier } from '@/lib/types';

/** The plant's procurement mailbox. Everything the agent sends comes from here. */
export const BUYER_EMAIL = 'procurement@pune-plant-1.example';
export const BUYER_NAME = 'Procurement · Pune-Plant-1';

/** Suppliers get plausible addresses derived from their name. */
export function supplierEmail(name: string, id: string): string {
  const domain = name
    .toLowerCase()
    .replace(/\b(ltd|limited|pvt|private|co|inc)\b/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 22);
  return `${id.toLowerCase().replace('-', '')}@${domain || 'supplier'}.example`;
}

/** A thread is keyed on the subject with any Re:/Fwd: prefixes stripped. */
export function threadKey(subject: string): string {
  return subject.replace(/^(re|fwd|fw)\s*:\s*/gi, '').trim().toLowerCase();
}

export function composeOutbound(
  run: RunState,
  supplier: Supplier,
  subject: string,
  body: string,
): Message {
  return {
    id: run.messages.length + 1,
    direction: 'outbound',
    supplierId: supplier.id,
    from: BUYER_EMAIL,
    to: supplier.email,
    subject,
    threadId: threadKey(subject),
    body,
    sentAt: run.simClock,
    read: true,
  };
}

export function composeInbound(
  run: RunState,
  supplier: Supplier,
  subject: string,
  body: string,
  sentAt: string,
  fromHuman = false,
): Message {
  return {
    id: run.messages.length + 1,
    direction: 'inbound',
    supplierId: supplier.id,
    from: supplier.email,
    to: BUYER_EMAIL,
    subject: subject.match(/^re\s*:/i) ? subject : `Re: ${subject}`,
    threadId: threadKey(subject),
    body,
    sentAt,
    read: false,
    fromHuman,
  };
}

export interface DeliveryResult {
  attempted: boolean;
  ok: boolean;
  detail: string;
}

export function emailConfigured(): boolean {
  return process.env.SMTP_ENABLED === 'true'
    && Boolean(process.env.RESEND_API_KEY)
    && Boolean(process.env.SMTP_TEST_INBOX);
}

export function emailStatus(): { enabled: boolean; to: string | null; from: string; reason: string } {
  const enabled = emailConfigured();
  return {
    enabled,
    to: process.env.SMTP_TEST_INBOX ?? null,
    from: process.env.SMTP_FROM ?? 'KEEL <onboarding@resend.dev>',
    reason: enabled
      ? 'Outbound mail is being delivered for real.'
      : process.env.SMTP_ENABLED !== 'true'
        ? 'SMTP_ENABLED is not set to true — mail stays inside the sandbox, as §18 requires.'
        : !process.env.RESEND_API_KEY
          ? 'RESEND_API_KEY is missing.'
          : 'SMTP_TEST_INBOX is missing — real delivery only ever goes to your own address.',
  };
}

/**
 * Real delivery, off by default.
 *
 * §18 requires the hackathon run to stay simulated, so this does nothing unless
 * SMTP_ENABLED is explicitly set. Even then it delivers only to SMTP_TEST_INBOX
 * — an address the operator owns — never to an address taken from the supplier
 * table. The sandbox thread stays the source of truth either way; this is a
 * copy, so a delivery failure can never lose a message.
 */
export async function deliverIfEnabled(msg: Message): Promise<DeliveryResult> {
  if (!emailConfigured()) {
    return { attempted: false, ok: false, detail: emailStatus().reason };
  }
  const key = process.env.RESEND_API_KEY!;
  const to = process.env.SMTP_TEST_INBOX!;
  const from = process.env.SMTP_FROM ?? 'KEEL <onboarding@resend.dev>';

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: to,
        subject: `[${msg.supplierId}] ${msg.subject}`,
        text:
          `${msg.body}\n\n` +
          `— — —\n` +
          `Sent by KEEL on behalf of ${msg.from}\n` +
          `Intended recipient: ${msg.to}\n` +
          `Reply to this email to answer as ${msg.supplierId}.`,
        headers: {
          'X-KEEL-Supplier': msg.supplierId,
          'X-KEEL-Thread': msg.threadId,
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      return { attempted: true, ok: false, detail: `Resend ${res.status}: ${(await res.text()).slice(0, 160)}` };
    }
    return { attempted: true, ok: true, detail: `Delivered to ${to}` };
  } catch (e) {
    return { attempted: true, ok: false, detail: String(e).slice(0, 160) };
  }
}
