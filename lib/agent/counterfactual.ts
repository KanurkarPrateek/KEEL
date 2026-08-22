import type { RunState } from '@/lib/types';
import { daysBetween } from '@/lib/solve/time';

export interface Counterfactual {
  /** What a buyer working from the ERP screen would have believed. */
  believedCoverageDays: number;
  /** What was actually true. */
  actualCoverageDays: number;
  /** When they would have found out: at the stockout, not before. */
  discoveryISO: string | null;
  downtimeHours: number;
  downtimeCost: number;
  revenueAtRisk: number;
  /** Emergency air freight at roughly 4x, once the line is already down. */
  panicFreightCost: number;
  totalExposure: number;
  /** What the agent actually spent to avoid it. */
  actualSpend: number;
  netSaved: number;
  /** Module-by-module: what it caught, and what follows if it had not. */
  catches: Catch[];
}

export interface Catch {
  module: string;
  caught: string;
  withoutIt: string;
  fired: boolean;
}

/**
 * The no-agent baseline.
 *
 * Not a marketing number — it is computed from the same world state the agent
 * saw. The counterfactual buyer is not lazy or stupid: they open the ERP, divide
 * stock by daily usage, see a comfortable figure, and go back to the other 339
 * part numbers. That is competent behaviour given a system that reports 800
 * units when 304 exist.
 *
 * What it costs them is the thing worth showing.
 */
export function counterfactual(run: RunState): Counterfactual {
  const hero = run.components.find((c) => c.id === 'COMP-104') ?? run.components[0];
  const b = run.baseline;

  // Everything below is derived from the t=0 snapshot. Reading the live world
  // here would be self-defeating: by the time you look, the agent has already
  // raised the purchase orders that make the problem disappear.
  const discoveryISO = b.firstStockoutAt;

  // Downtime runs from the stockout until relief could realistically land.
  // Without the agent no alternate was ever sourced, so the clock runs to the
  // incumbent's already-slipped date.
  let downtimeHours = 0;
  if (discoveryISO) {
    const days = b.reliefISO
      ? Math.max(0, daysBetween(discoveryISO, b.reliefISO))
      : 2;
    downtimeHours = Math.round(days * 24);
  }

  const downtimeCost = downtimeHours * b.downtimeCostPerHour;

  // Once the line is down, procurement pays whatever it takes. Expedited
  // freight runs 30–100% above standard on the same lane, and an emergency air
  // shipment after a stoppage is realistically close to the part value again.
  const panicFreightCost = Math.round(b.shortfallUnits * hero.unitCostBaseline * 0.9);

  const totalExposure = downtimeCost + panicFreightCost;
  const actualSpend = run.budget.spent;

  return {
    believedCoverageDays: b.believedCoverageDays,
    actualCoverageDays: b.actualCoverageDays,
    discoveryISO,
    downtimeHours,
    downtimeCost,
    revenueAtRisk: b.revenueAtRisk,
    panicFreightCost,
    totalExposure,
    actualSpend,
    netSaved: Math.max(0, totalExposure - actualSpend),
    catches: buildCatches(run),
  };
}

function buildCatches(run: RunState): Catch[] {
  const discrepancies = run.audit.filter((a) => a.kind === 'discrepancy');
  const contradictions = Object.values(run.supplierMemory).flatMap((m) => m.contradictions);
  const vague = Object.values(run.supplierMemory).reduce((s, m) => s + m.vagueResponses, 0);
  const rejected = run.plans.flatMap(() => []) as unknown[]; // placeholder, see below
  void rejected;

  const gateRejections = run.risks.flatMap((r) => r.rejectedOptions);
  const splits = run.plans.filter((p) => p.allocations.length > 1);
  const reschedules = run.productionOrders.filter((p) => p.rescheduledByDays !== 0);
  const escalations = run.approvals.length;
  const replans = run.audit.filter((a) => a.kind === 'replan').length;

  return [
    {
      module: 'Stock reconciliation',
      fired: discrepancies.length > 0,
      caught: discrepancies.length
        ? discrepancies[0].headline
        : 'Stock signals agreed — nothing to reconcile',
      withoutIt:
        'The buyer plans on the ERP figure. Replenishment fires days late and the first sign of trouble is an empty bin on the line.',
    },
    {
      module: 'Commitment parser',
      fired: vague > 0,
      caught: vague
        ? `${vague} supplier repl${vague === 1 ? 'y' : 'ies'} contained no date, no quantity, or hedging — excluded from the plan`
        : 'Every reply carried a firm date and quantity',
      withoutIt:
        '“May be delayed by 5-7 days, trying to resolve” is filed as a response. The delivery keeps counting as inbound stock and the shortage stays invisible.',
    },
    {
      module: 'Claim verifier',
      fired: contradictions.length > 0,
      caught: contradictions.length
        ? `Supplier claimed “${contradictions[0].claim.slice(0, 72)}…” — contradicted by the carrier record`
        : 'No unverified claims of fact were made',
      withoutIt:
        'The dispatch claim is believed, alternate sourcing is stood down, and nothing arrives. This is the Ericsson decision.',
    },
    {
      module: 'Constraint gate',
      fired: gateRejections.length > 0,
      caught: gateRejections.length
        ? `${gateRejections.length} supplier(s) disqualified before price was considered — e.g. ${gateRejections[0].reason}`
        : 'All quoted suppliers met certification and quality requirements',
      withoutIt:
        'The quote table gets sorted by unit price and an uncertified part enters a safety-critical assembly. Requalification is weeks; a recall is worse.',
    },
    {
      module: 'Split allocation',
      fired: splits.length > 0,
      caught: splits.length
        ? `Recovery spread across ${Math.max(...splits.map((p) => p.allocations.length))} suppliers rather than one`
        : 'A single source could cover the shortfall',
      withoutIt:
        'One vendor is asked to cover everything. Either they cannot, or the order concentrates all the risk on the supplier who just failed you.',
    },
    {
      module: 'Cost of delay',
      fired: run.audit.some((a) => a.tool === 'cost_of_delay'),
      caught: reschedules.length
        ? `${reschedules.length} low-priority order(s) rescheduled instead of paying an expedite fee`
        : 'Expedite was priced against the delay it avoids before committing',
      withoutIt:
        'Expediting becomes the reflex. Roughly half of all emergency freight spend traces to a planning failure, not a logistics one.',
    },
    {
      module: 'Escalation brief',
      fired: escalations > 0,
      caught: escalations
        ? `${escalations} decision(s) crossed the authority limit and were escalated with a full brief`
        : 'Everything stayed within the autonomous limit',
      withoutIt:
        'The manager gets “urgent approval needed” with no cost, no alternatives and no statement of what happens if they say no. Manual approval averages over two business days.',
    },
    {
      module: 'Replanning',
      fired: replans > 0,
      caught: replans
        ? `${replans} plan(s) rebuilt after an assumption expired or was invalidated`
        : 'No assumption was invalidated during this run',
      withoutIt:
        'The plan is made once and held past its expiry. In 2020 automakers cancelled chip orders on a demand forecast, then could not get the capacity back — a correct decision held too long.',
    },
  ];
}
