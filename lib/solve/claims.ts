import type { MaterialClaim, ParsedCommitment, ShipmentEvent } from '@/lib/types';

const HEDGES = [
  'may', 'might', 'trying', 'hope', 'hopefully', 'should', 'approximately',
  'around', 'about', 'will update', 'as soon as', 'working on it', 'soon',
  'expect to', 'aiming', 'likely', 'probably', 'attempting', 'endeavour',
  'do our best', 'shortly', 'in due course', 'possibly',
];

const RANGE = /\b(\d+)\s*[-–to]+\s*(\d+)\s*(day|week|business day)/i;
const DATE_PATTERNS = [
  /\b(\d{4}-\d{2}-\d{2})\b/,
  /\b(\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/i,
  /\b((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/i,
];
const QTY = /\b(\d{2,6})\s*(units?|pcs?|pieces?|nos\.?)\b/i;

/**
 * Vagueness detection.
 *
 * "Due to transport issues, delivery may be delayed by 5-7 days. We are trying
 * to resolve this and will update soon." — parses as "acknowledged" in every
 * ERP on earth. It contains no commitment, no date and no quantity.
 *
 * On 17 March 2000 Philips told its customers roughly one week. Recovery took
 * over nine months. Ericsson accepted the estimate; Nokia refused it and
 * pressed for specifics. That refusal is worth $2.34bn, and it is this function.
 */
export function parseCommitment(body: string): ParsedCommitment {
  const text = body.toLowerCase();
  const hedges = HEDGES.filter((h) => text.includes(h));
  if (RANGE.test(body)) hedges.push('date range instead of a firm date');

  let date: string | null = null;
  for (const p of DATE_PATTERNS) {
    const m = body.match(p);
    if (m) { date = m[1]; break; }
  }
  const qtyMatch = body.match(QTY);
  const quantity = qtyMatch ? Number(qtyMatch[1]) : null;

  const claims = extractClaims(body);

  // Firm requires ALL THREE: a specific date, a specific quantity, and no hedging.
  const isFirm = date !== null && quantity !== null && hedges.length === 0;

  return { date, quantity, isFirm, hedges, claims };
}

function extractClaims(body: string): MaterialClaim[] {
  const t = body.toLowerCase();
  const claims: MaterialClaim[] = [];

  // No trailing word boundary: "dispatch" must also catch "dispatched",
  // "dispatching", "despatched". An earlier version used \b on both sides and
  // silently missed every past-tense claim — which is the only tense a supplier
  // actually uses when asserting something already happened.
  //
  // Future tense is deliberately excluded. "We will dispatch on Thursday" is a
  // promise to check later, not an assertion to verify now.
  const FUTURE = /\b(will|shall|going to|plan to|expect to|intend to)\s+(\w+\s+){0,2}(dispatch|despatch|ship|send)/i;
  const DISPATCHED =
    /(dispatch|despatch|shipp?ed|shipment has left|handed (it )?to (the )?(courier|transporter)|picked up|on its way|in transit|vehicle has left|truck has left|material has left|已发货)/i;

  if (DISPATCHED.test(t) && !FUTURE.test(body)) {
    claims.push({
      kind: 'dispatched',
      value: true,
      raw: firstSentenceMatching(body, DISPATCHED),
    });
  }
  if (/(in stock|have stock|available in our warehouse|ready stock|on hand|stock is available)/i.test(t)) {
    claims.push({
      kind: 'in_stock',
      value: true,
      raw: firstSentenceMatching(body, /in stock|have stock|warehouse|ready stock|on hand/i),
    });
  }
  const qty = body.match(QTY);
  if (qty && /\b(can supply|available|allocate|reserve|confirm)\b/.test(t)) {
    claims.push({ kind: 'quantity_available', value: Number(qty[1]), raw: firstSentenceMatching(body, QTY) });
  }
  return claims;
}

/** Quote the sentence that carries the claim, not the greeting attached to it. */
function firstSentenceMatching(body: string, re: RegExp): string {
  const stripped = body
    .replace(/^\s*(dear|hi|hello|respected)\b[^\n]*\n+/i, '')
    .replace(/\n+\s*(regards|thanks|thank you|best)\b[\s\S]*$/i, '');
  const sentences = stripped.split(/(?<=[.!?])\s+/).map((x) => x.replace(/\s+/g, ' ').trim());
  return (sentences.find((x) => re.test(x)) ?? stripped.replace(/\s+/g, ' ')).trim();
}

export interface VerificationResult {
  claim: MaterialClaim;
  verified: boolean;
  contradicted: boolean;
  evidence: string;
}

/**
 * Verify a dispatch claim against shipment events.
 *
 * A shipping label generated to satisfy a "have you dispatched?" question, with
 * no pickup behind it, is the canonical version of this. The rule that matters
 * is the last one: on contradiction we do NOT stand down alternate sourcing.
 * The common failure is an agent that notices the lie and then relaxes anyway.
 */
export function verifyClaim(
  claim: MaterialClaim,
  events: ShipmentEvent[],
  poId: string,
): VerificationResult {
  const forPo = events.filter((e) => e.poId === poId)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const latest = forPo[forPo.length - 1];

  if (claim.kind !== 'dispatched') {
    return { claim, verified: false, contradicted: false, evidence: 'No independent evidence source for this claim type.' };
  }

  if (forPo.length === 0) {
    return {
      claim, verified: false, contradicted: true,
      evidence: `No shipment events exist for ${poId}. A dispatch claim with no carrier record is not supply.`,
    };
  }

  const movedPhysically = forPo.some(
    (e) => e.event === 'picked_up' || e.event === 'in_transit' ||
           e.event === 'out_for_delivery' || e.event === 'delivered',
  );

  if (!movedPhysically) {
    return {
      claim, verified: false, contradicted: true,
      evidence: `Latest event for ${poId} is "${latest.event}" at ${latest.occurredAt}. ` +
                `A label was created but no pickup has occurred — the goods have not physically moved.`,
    };
  }

  return {
    claim, verified: true, contradicted: false,
    evidence: `Confirmed: ${poId} shows "${latest.event}" at ${latest.occurredAt}.`,
  };
}
