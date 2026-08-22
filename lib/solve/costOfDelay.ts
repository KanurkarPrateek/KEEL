import type { Plan, ProductionOrder } from '@/lib/types';
import { daysBetween } from './time';

export interface CostOfDelayResult {
  costOfSpeed: number;
  costOfDelay: number;
  delta: number;
  recommendExpedite: boolean;
  workings: string[];
}

/**
 * Cost of speed vs cost of delay.
 *
 * Top-performing supply chains hold expedite spend to 3% of total logistics
 * cost; bottom performers hit 10%. And 49% of expedite events trace to a
 * PLANNING failure, not a logistics one — nearly half of all emergency spend is
 * self-inflicted. Buyers expedite reflexively because nobody computes the
 * alternative. This does.
 *
 * Always returns BOTH numbers, so the agent can say "not expediting, and here
 * is the arithmetic" — and be right.
 */
export function costOfDelay(args: {
  plan: Plan;
  baselineUnitPrice: number;
  affectedOrders: ProductionOrder[];
  nowISO: string;
  /** Probability the plan misses, i.e. 1 - continuityProbability. */
  missProbability?: number;
}): CostOfDelayResult {
  const { plan, baselineUnitPrice, affectedOrders, nowISO } = args;
  const workings: string[] = [];

  // ── Cost of buying speed ────────────────────────────────────────────────
  const expediteFees = plan.allocations.reduce((s, a) => s + a.expediteFee, 0);
  const pricePremium = plan.allocations.reduce(
    (s, a) => s + Math.max(0, a.unitPrice - baselineUnitPrice) * a.qty, 0,
  );
  const costOfSpeed = expediteFees + pricePremium;

  if (expediteFees > 0) workings.push(`Expedite fees: ₹${expediteFees.toLocaleString('en-IN')}`);
  if (pricePremium > 0) {
    workings.push(`Price premium over baseline ₹${baselineUnitPrice}/unit: ₹${Math.round(pricePremium).toLocaleString('en-IN')}`);
  }
  workings.push(`Cost of speed = ₹${Math.round(costOfSpeed).toLocaleString('en-IN')}`);

  // ── Cost of NOT buying speed ────────────────────────────────────────────
  const missProbability = args.missProbability ?? 1 - plan.continuityProbability;
  let downtimeCost = 0;
  let revenueAtRisk = 0;

  for (const o of affectedOrders) {
    const slipDays = Math.max(
      0,
      ...plan.allocations.map((a) => a.arrivesDay - daysBetween(nowISO, o.deadline)),
    );
    if (slipDays <= 0) continue;
    const hours = slipDays * 24;
    const dt = hours * o.downtimeCostPerHour;
    downtimeCost += dt;
    revenueAtRisk += o.revenueValue;
    workings.push(
      `${o.id} (${o.priority}) slips ${slipDays.toFixed(1)}d → ${Math.round(hours)}h × ₹${o.downtimeCostPerHour.toLocaleString('en-IN')}/h = ₹${Math.round(dt).toLocaleString('en-IN')}`,
    );
  }

  const expectedRevenueLoss = revenueAtRisk * missProbability;
  if (expectedRevenueLoss > 0) {
    workings.push(
      `Revenue at risk ₹${revenueAtRisk.toLocaleString('en-IN')} × P(miss) ${missProbability.toFixed(2)} = ₹${Math.round(expectedRevenueLoss).toLocaleString('en-IN')}`,
    );
  }

  const costOfDelayTotal = downtimeCost + expectedRevenueLoss;
  workings.push(`Cost of delay = ₹${Math.round(costOfDelayTotal).toLocaleString('en-IN')}`);

  const recommendExpedite = costOfDelayTotal > costOfSpeed && costOfSpeed > 0;
  workings.push(
    recommendExpedite
      ? `Cost of delay exceeds cost of speed by ₹${Math.round(costOfDelayTotal - costOfSpeed).toLocaleString('en-IN')} → expediting is justified.`
      : `Cost of speed is not justified by the delay it avoids → do NOT expedite.`,
  );

  return {
    costOfSpeed: Math.round(costOfSpeed),
    costOfDelay: Math.round(costOfDelayTotal),
    delta: Math.round(costOfDelayTotal - costOfSpeed),
    recommendExpedite,
    workings,
  };
}
