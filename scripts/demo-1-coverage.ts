/**
 * PART 1 — "How many days until the line stops?"
 * The single number every plant manager needs, and the one their ERP gets wrong.
 */
import { seedRun } from '../lib/sim/seed';
import { computeCoverage, severityFromCoverage } from '../lib/solve/coverage';

const run = seedRun('S2', 42);                       // S2 = phantom inventory
const comp = run.components.find((c) => c.id === 'COMP-104')!;

console.log('\n\x1b[1m── WHAT THE ERP SAYS ──────────────────────────────\x1b[0m');
console.log(`Component        ${comp.id}  ${comp.name}`);
console.log(`ERP stock        ${comp.currentStock} units`);
console.log(`Warehouse usable ${comp.usableStock} units`);
console.log(`Daily usage      ${comp.dailyUsage} units/day`);
console.log(`Safety stock     ${comp.safetyStock} units (untouchable)`);
console.log(`\nNaive maths a spreadsheet would do:`);
console.log(`  ${comp.currentStock} ÷ ${comp.dailyUsage} = \x1b[32m${(comp.currentStock / comp.dailyUsage).toFixed(1)} days of cover\x1b[0m  ← comfortable`);

const cov = computeCoverage({
  component: comp,
  purchaseOrders: run.purchaseOrders,
  productionOrders: run.productionOrders,
  nowISO: run.simClock,
});

console.log('\n\x1b[1m── WHAT KEEL COMPUTES ─────────────────────────────\x1b[0m');
console.log(`Stock basis used   ${cov.stockBasis} units  (source: ${cov.basisSource})`);
if (cov.discrepancyDetail) console.log(`\x1b[33m⚠ ${cov.discrepancyDetail}\x1b[0m`);
console.log(`Less safety stock  −${comp.safetyStock}`);
console.log(`Available          ${cov.availableForProduction} units`);
console.log(`\n  \x1b[31mReal cover: ${cov.coverageDays} days\x1b[0m`);
console.log(`  First stockout: ${cov.firstStockoutAt?.slice(0, 16).replace('T', ' ')}`);

console.log('\n\x1b[1m── WHAT IT MEANS FOR THE BUSINESS ─────────────────\x1b[0m');
for (const o of cov.affectedOrders) {
  const po = run.productionOrders.find((p) => p.id === o.id)!;
  console.log(`  ${o.id}  ${po.product}`);
  console.log(`    priority ${o.priority}  ·  due ${o.deadline.slice(0, 10)}  ·  slips ${o.slipsByDays} days`);
  console.log(`    revenue at risk ₹${(o.revenueAtRisk / 100000).toFixed(1)} lakh`);
}
console.log(`\n  Shortfall: ${cov.shortfallUnits} units`);
console.log(`  Severity:  ${severityFromCoverage(cov, run.simClock).toUpperCase()}`);

console.log('\n\x1b[1m── INBOUND STOCK ──────────────────────────────────\x1b[0m');
for (const i of cov.trustedInbound) console.log(`  ✓ counted  ${i.poId}  ${i.qty} units, arrives ${i.arrivesISO.slice(0, 10)}`);
for (const e of cov.excludedInbound) console.log(`  ✗ EXCLUDED ${e.poId}  ${e.qty} units — ${e.reason}`);
console.log('');
