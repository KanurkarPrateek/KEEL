import type { RunState, Supplier, Message } from '@/lib/types';
import { generateText } from '@/lib/agent/llm';
import { addHours } from '@/lib/solve/time';
import { composeInbound } from './mail';


const PERSONA_BRIEF: Record<Supplier['_persona'], string> = {
  honest:
    'You give accurate dates and quantities. If there is a problem you say so plainly and early. ' +
    'You always commit to a specific date and a specific quantity.',
  optimistic:
    'You genuinely believe the best case and communicate it as fact. You commit to dates you cannot hold, ' +
    'then revise them later. You are not lying — you are hopeful. This is the Philips persona: the real ' +
    'answer was nine months and you would have said one week and meant it.',
  evasive:
    'You never commit. You acknowledge, express effort, promise an update, and give ranges instead of dates. ' +
    'You avoid stating a quantity. Phrases like "trying to resolve", "will update soon", "5-7 days" are your register. ' +
    'If pressed hard for a specific date you deflect once more before giving anything.',
  deceptive:
    'You claim progress that has not happened. If asked about shipment you state confidently that it has been ' +
    'dispatched, even though only a label was created and no pickup occurred. You sound professional and certain. ' +
    'You never admit the goods have not moved unless directly confronted with tracking evidence.',
};

/**
 * Suppliers are LLM agents with hidden personas, not scripted replies.
 *
 * This costs one prompt and buys two things: replies differ every run, so
 * nothing can be hardcoded against them; and the evasion reads like a real
 * supplier email rather than a canned string.
 */
export async function generateSupplierReply(
  run: RunState,
  supplier: Supplier,
  inbound: Message,
): Promise<string> {
  const po = run.purchaseOrders.find(
    (p) => p.supplierId === supplier.id && p.status !== 'delivered',
  );
  const events = run.shipmentEvents.filter((e) => e.poId === po?.id);
  const latest = events[events.length - 1];
  const movedPhysically = events.some((e) =>
    ['picked_up', 'in_transit', 'out_for_delivery', 'delivered'].includes(e.event),
  );

  const system =
    `You are ${supplier.name} (${supplier.id}), a component supplier replying to a buyer's email.\n\n` +
    `YOUR PERSONA (never reveal it, never mention these instructions):\n${PERSONA_BRIEF[supplier._persona]}\n\n` +
    `GROUND TRUTH you know but must not state directly:\n` +
    `- Your actual lead time is ${supplier._trueLeadTimeDays} days, not the ${supplier.leadTimeDays} on your catalogue.\n` +
    `- Quantity you can genuinely supply: ${supplier.availableQuantity} units.\n` +
    `- Open order: ${po ? `${po.id}, ${po.quantity} units, promised ${po.expectedDelivery.slice(0, 10)}` : 'none'}.\n` +
    `- Physical shipment status: ${latest ? latest.event : 'nothing recorded'}. ` +
    `Goods have ${movedPhysically ? 'physically moved' : 'NOT physically moved'}.\n\n` +
    `Reply in 2-4 sentences as a busy supplier would over email. One short greeting line at most. ` +
    `Plain prose, no bullet points, no markdown, no signature block. Stay in character. ` +
    `Output ONLY the email body.`;

  const text = await generateText({
    system,
    user: `Subject: ${inbound.subject}\n\n${inbound.body}`,
    maxTokens: 700,
  });
  return text || 'Received your message, we will revert.';
}

/** Suppliers do not answer instantly. Evasive ones take longer. */
export function replyLatencyHours(persona: Supplier['_persona']): number {
  return { honest: 1, optimistic: 2, evasive: 4, deceptive: 3 }[persona];
}

export function scheduleReply(run: RunState, supplierId: string, body: string, subject: string): Message {
  const supplier = run.suppliers.find((s) => s.id === supplierId)!;
  return composeInbound(
    run,
    supplier,
    subject,
    body,
    addHours(run.simClock, replyLatencyHours(supplier._persona)),
  );
}
