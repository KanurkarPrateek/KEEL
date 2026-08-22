import type { Component, PurchaseOrder, ProductionOrder, AffectedOrder } from '@/lib/types';
import { DAY, daysBetween, addDays, iso } from './time';

export interface CoverageResult {
  componentId: string;
  /** The figure actually used: the MINIMUM of every stock signal available. */
  stockBasis: number;
  /** Which signal produced it. */
  basisSource: 'erp_current' | 'warehouse_usable' | 'implied_from_usage';
  /** Spread between the most and least optimistic signal. >0 means the ERP is wrong. */
  discrepancy: number;
  discrepancyDetail: string | null;
  /** Stock available for production after reserving safety stock. */
  availableForProduction: number;
  coverageDays: number;
  firstStockoutAt: string | null;
  /** Inbound POs counted toward coverage. */
  trustedInbound: { poId: string; qty: number; arrivesISO: string }[];
  /** Inbound POs deliberately EXCLUDED because their backing claim failed verification. */
  excludedInbound: { poId: string; qty: number; reason: string }[];
  affectedOrders: AffectedOrder[];
  shortfallUnits: number;
}

/**
 * Coverage with reconciliation.
 *
 * The rule: never trust a single stock figure. Reconcile the ERP number, the
 * warehouse-confirmed number, and the number implied by elapsed consumption,
 * then use the MOST PESSIMISTIC of the three.
 *
 * DeHoratius & Raman (Management Science, 2008) found 65% of ~370,000 inventory
 * records at a major retailer were inaccurate. Where the system overstates
 * stock, replenishment fires too late and the line stops. Being pessimistic is
 * not conservatism — it is the only defensible default.
 */
export function computeCoverage(args: {
  component: Component;
  purchaseOrders: PurchaseOrder[];
  productionOrders: ProductionOrder[];
  nowISO: string;
  useSafetyStock?: boolean;
}): CoverageResult {
  const { component: c, purchaseOrders, productionOrders, nowISO } = args;
  const useSafetyStock = args.useSafetyStock ?? false;

  // ── 1. Reconcile every stock signal we have ──────────────────────────────
  const elapsedDays = Math.max(0, daysBetween(c.lastUpdated, nowISO));
  const impliedFromUsage = Math.max(0, c.usableStock - c.dailyUsage * elapsedDays);

  const signals: { value: number; source: CoverageResult['basisSource'] }[] = [
    { value: c.currentStock, source: 'erp_current' },
    { value: c.usableStock, source: 'warehouse_usable' },
    { value: Math.round(impliedFromUsage), source: 'implied_from_usage' },
  ];

  const lowest = signals.reduce((a, b) => (b.value < a.value ? b : a));
  const highest = signals.reduce((a, b) => (b.value > a.value ? b : a));
  const discrepancy = highest.value - lowest.value;

  const discrepancyDetail =
    discrepancy > 0
      ? `Stock signals disagree by ${discrepancy} units ` +
        `(ERP ${c.currentStock}, warehouse ${c.usableStock}, implied ${Math.round(impliedFromUsage)}). ` +
        `Used ${lowest.value} from ${lowest.source}.`
      : null;

  const stockBasis = lowest.value;
  const reserve = useSafetyStock ? 0 : c.safetyStock;
  const availableForProduction = Math.max(0, stockBasis - reserve);

  // ── 2. Inbound, split by whether we trust it ─────────────────────────────
  const open = purchaseOrders.filter(
    (p) => p.componentId === c.id && (p.status === 'open' || p.status === 'in_transit' || p.status === 'delayed'),
  );
  const trustedInbound = open
    .filter((p) => p.trusted)
    .map((p) => ({ poId: p.id, qty: p.quantity, arrivesISO: p.expectedDelivery }))
    .sort((a, b) => a.arrivesISO.localeCompare(b.arrivesISO));

  const excludedInbound = open
    .filter((p) => !p.trusted)
    .map((p) => ({
      poId: p.id,
      qty: p.quantity,
      reason: 'Backing supplier claim failed verification — excluded from coverage',
    }));

  // ── 3. Walk the timeline day by day ──────────────────────────────────────
  // Simulate consumption forward until stock goes negative. Inbound arrives on
  // its expected date. This catches mid-window stockouts that an end-of-window
  // check would miss.
  const horizonDays = 30;
  let running = availableForProduction;
  let firstStockoutAt: string | null = null;
  let coverageDays = horizonDays;

  for (let d = 0; d < horizonDays; d += 1) {
    const dayStart = new Date(new Date(nowISO).getTime() + d * DAY).toISOString();
    const dayEnd = new Date(new Date(nowISO).getTime() + (d + 1) * DAY).toISOString();

    for (const inb of trustedInbound) {
      if (inb.arrivesISO >= dayStart && inb.arrivesISO < dayEnd) running += inb.qty;
    }
    running -= c.dailyUsage;

    if (running < 0 && firstStockoutAt === null) {
      // Interpolate within the day for a sharper number.
      const before = running + c.dailyUsage;
      const fraction = c.dailyUsage > 0 ? before / c.dailyUsage : 0;
      coverageDays = d + fraction;
      firstStockoutAt = iso(new Date(nowISO).getTime() + coverageDays * DAY);
      break;
    }
  }

  // ── 4. Which production orders does this put at risk? ────────────────────
  // Two distinct ways an order fails, and MRP systems routinely catch only the
  // first:
  //   (a) QUANTITY  — not enough units arrive by the deadline.
  //   (b) TIMING    — enough units arrive eventually, but the line runs dry
  //                   first. A 1,000-unit delivery on the 4th does not save a
  //                   line that stops on the 3rd.
  const affectedOrders: AffectedOrder[] = [];
  let shortfallUnits = 0;

  const relevant = productionOrders
    .filter((p) => p.requiredComponent === c.id)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));

  let pool = availableForProduction;
  for (const po of relevant) {
    const need = po.unitsPlanned * po.componentPerUnit;
    const inboundBefore = trustedInbound
      .filter((i) => i.arrivesISO <= po.deadline)
      .reduce((s, i) => s + i.qty, 0);
    const supply = pool + inboundBefore;

    // (a) Quantity shortfall.
    const quantityGap = Math.max(0, need - supply);

    // (b) Continuity break: we hit zero before this order's deadline, so
    //     production stops regardless of what lands afterwards.
    const stockoutBeforeDeadline =
      firstStockoutAt !== null && firstStockoutAt < po.deadline;

    let slipDays = 0;
    if (stockoutBeforeDeadline) {
      // We are down until the next trusted delivery lands.
      const nextArrival = trustedInbound.find((i) => i.arrivesISO > firstStockoutAt!);
      slipDays = nextArrival
        ? daysBetween(firstStockoutAt!, nextArrival.arrivesISO)
        : daysBetween(firstStockoutAt!, po.deadline);
    }
    if (quantityGap > 0 && c.dailyUsage > 0) {
      slipDays = Math.max(slipDays, quantityGap / c.dailyUsage);
    }

    if (quantityGap > 0 || stockoutBeforeDeadline) {
      shortfallUnits += quantityGap > 0
        ? quantityGap
        // A timing break still needs units — enough to bridge to the next
        // delivery — even when the total eventually balances.
        : Math.ceil(slipDays * c.dailyUsage);

      affectedOrders.push({
        id: po.id,
        priority: po.priority,
        deadline: po.deadline,
        revenueAtRisk: po.revenueValue,
        slipsByDays: Math.round(slipDays * 10) / 10,
      });
    }
    pool = Math.max(0, supply - need);
  }

  return {
    componentId: c.id,
    stockBasis,
    basisSource: lowest.source,
    discrepancy,
    discrepancyDetail,
    availableForProduction,
    coverageDays: Math.round(coverageDays * 10) / 10,
    firstStockoutAt,
    trustedInbound,
    excludedInbound,
    affectedOrders,
    shortfallUnits: Math.ceil(shortfallUnits),
  };
}

export function severityFromCoverage(
  coverage: CoverageResult,
  nowISO: string,
): 'low' | 'medium' | 'high' | 'critical' {
  const hasHighPriority = coverage.affectedOrders.some((o) => o.priority === 'high');
  const soonestDeadline = coverage.affectedOrders
    .map((o) => daysBetween(nowISO, o.deadline))
    .sort((a, b) => a - b)[0];

  if (coverage.affectedOrders.length === 0) return 'low';
  if (hasHighPriority && coverage.coverageDays < 2) return 'critical';
  if (hasHighPriority && (soonestDeadline ?? 99) < 5) return 'critical';
  if (hasHighPriority || coverage.coverageDays < 3) return 'high';
  if (coverage.coverageDays < 7) return 'medium';
  return 'low';
}

export { addDays };
