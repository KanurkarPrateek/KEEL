import type { RunState, Risk, Severity } from '@/lib/types';
import { computeCoverage, severityFromCoverage } from '@/lib/solve/coverage';
import { parseCommitment } from '@/lib/solve/claims';
import { ensureMemory } from './tools';
import { daysBetween } from '@/lib/solve/time';
import { syncSheet } from '@/lib/io/sheetSync';

const SEVERITY_RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 };

/**
 * Perceive: refresh the world, then update the risk register.
 *
 * The register is the working memory. Multiple simultaneous disruptions are
 * just multiple rows, and replanning is just a row going back to `open` when an
 * assumption it depended on expires. There is no fixed pipeline to hardcode.
 */
export async function perceive(run: RunState): Promise<string[]> {
  const headlines: string[] = [];

  // Re-read the connected spreadsheet first. A buyer editing a cell is a signal
  // in exactly the way a supplier email is, and it should arrive the same way.
  if (run.sheet) {
    const sync = await syncSheet(run);
    if (sync.error) {
      headlines.push(`Connected sheet could not be read — ${sync.error}`);
    } else if (sync.changed) {
      headlines.push(
        `Spreadsheet changed — ${sync.diff.slice(0, 4).join('; ')}` +
        (sync.diff.length > 4 ? ` (+${sync.diff.length - 4} more)` : ''),
      );
    }
  }

  // Deliver anything that has arrived.
  for (const po of run.purchaseOrders) {
    if (po.status !== 'delivered' && po.trusted && po.expectedDelivery <= run.simClock) {
      const moved = run.shipmentEvents.some(
        (e) => e.poId === po.id && ['picked_up', 'in_transit', 'out_for_delivery', 'delivered'].includes(e.event),
      );
      if (!moved) continue;                      // label only — nothing actually arrives
      po.status = 'delivered';
      const c = run.components.find((x) => x.id === po.componentId);
      if (c) {
        c.currentStock += po.quantity;
        c.usableStock += po.quantity;
        c._physicalStock += po.quantity;
        c.lastUpdated = run.simClock;
      }
      headlines.push(`${po.id} delivered — ${po.quantity} units of ${po.componentId} received`);
      const mem = ensureMemory(run, po.supplierId);
      mem.promisesKept += 1;
    }
  }

  // Parse newly visible inbound mail; vagueness costs the sender trust.
  for (const m of run.messages) {
    if (m.direction !== 'inbound' || m.sentAt > run.simClock || m.parsedCommitment) continue;
    m.parsedCommitment = parseCommitment(m.body);
    const mem = ensureMemory(run, m.supplierId);

    if (!m.parsedCommitment.isFirm) {
      mem.vagueResponses += 1;
      const po = run.purchaseOrders.find(
        (p) => p.supplierId === m.supplierId && p.status !== 'delivered',
      );
      if (po && po.trusted) {
        po.trusted = false;
        headlines.push(
          `${m.supplierId} replied without a firm commitment (${m.parsedCommitment.hedges.slice(0, 3).join(', ')}) — ${po.id} excluded from coverage until a specific date and quantity are confirmed`,
        );
      }
    }
  }

  // Fire any scheduled injections.
  for (const inj of run.pendingInjections) {
    if (run.cycle >= inj.atCycle && !run.firedInjections.includes(inj.id)) {
      run.firedInjections.push(inj.id);
    }
  }

  // Re-evaluate coverage for every component and upsert risks.
  for (const c of run.components) {
    const cov = computeCoverage({
      component: c,
      purchaseOrders: run.purchaseOrders,
      productionOrders: run.productionOrders,
      nowISO: run.simClock,
    });
    const severity = severityFromCoverage(cov, run.simClock);
    const existing = run.risks.find((r) => r.componentId === c.id);

    if (cov.affectedOrders.length === 0 && !existing) continue;

    if (!existing) {
      const trigger = run.messages.find(
        (m) => m.direction === 'inbound' &&
               run.purchaseOrders.some((p) => p.supplierId === m.supplierId && p.componentId === c.id),
      );
      run.risks.push({
        id: `RISK-${String(run.risks.length + 1).padStart(3, '0')}`,
        componentId: c.id,
        trigger: trigger ? `${trigger.subject} (${trigger.supplierId})` : `Coverage breach on ${c.id}`,
        detectedAt: run.simClock,
        severity,
        coverageDays: cov.coverageDays,
        shortfallUnits: cov.shortfallUnits,
        firstStockoutAt: cov.firstStockoutAt,
        affectedOrders: cov.affectedOrders,
        status: 'open',
        assumptions: [{
          key: `usable_stock:${c.id}`,
          value: cov.stockBasis,
          source: cov.basisSource,
          confidence: cov.discrepancy > 0 ? 0.6 : 0.9,
          verifiedAt: run.simClock,
          expiresAfterHours: 12,
        }],
        rejectedOptions: [],
        planId: null,
        openQuestions: cov.discrepancy > 0 ? [cov.discrepancyDetail!] : [],
      });
      headlines.push(
        `RISK OPENED on ${c.id} [${severity}] — ${cov.coverageDays}d cover, ${cov.affectedOrders.length} order(s) exposed`,
      );
    } else if (!['resolved', 'accepted'].includes(existing.status)) {
      const worsened = SEVERITY_RANK[severity] > SEVERITY_RANK[existing.severity];
      existing.severity = severity;
      existing.coverageDays = cov.coverageDays;
      existing.shortfallUnits = cov.shortfallUnits;
      existing.firstStockoutAt = cov.firstStockoutAt;
      existing.affectedOrders = cov.affectedOrders;
      if (cov.affectedOrders.length === 0 && existing.status === 'executing') {
        existing.status = 'resolved';
        headlines.push(`${existing.id} resolved — ${c.id} cover restored`);
      } else if (worsened) {
        headlines.push(`${existing.id} escalated to ${severity} — ${c.id} now ${cov.coverageDays}d cover`);
      }
    }
  }

  return headlines;
}

/** Any assumption past its TTL reopens the risk that depended on it. This is
 *  the whole of replanning: a plan is a set of assumptions with expiry dates. */
export function invalidateExpiredAssumptions(run: RunState): string[] {
  const out: string[] = [];
  for (const r of run.risks) {
    if (['resolved', 'accepted'].includes(r.status)) continue;
    for (const a of r.assumptions) {
      if (!a.verifiedAt) continue;
      const ageHours = daysBetween(a.verifiedAt, run.simClock) * 24;
      if (ageHours > a.expiresAfterHours && r.status !== 'open') {
        a.verifiedAt = null;
        a.confidence = 0.2;
        r.status = 'open';
        out.push(`${r.id} reopened — assumption "${a.key}" (${a.source}) expired after ${a.expiresAfterHours}h`);
      }
    }
  }
  return out;
}

/**
 * Most urgent = highest severity, then soonest stockout.
 *
 * With one exception: a risk waiting on a human is deprioritised. It is blocked
 * on something the agent cannot influence, and leaving it at the front of the
 * queue would burn the tool budget re-escalating something already escalated.
 * Work moves to the next risk; the escalated one returns when a decision lands.
 */
export function mostUrgent(run: RunState): Risk | null {
  const open = run.risks.filter((r) => !['resolved', 'accepted'].includes(r.status));
  if (open.length === 0) return null;

  const blocked = (r: Risk) =>
    r.status === 'escalated' &&
    run.approvals.some((a) => a.brief.riskId === r.id && a.decision === 'pending');

  return open.sort((a, b) => {
    const ba = blocked(a) ? 1 : 0;
    const bb = blocked(b) ? 1 : 0;
    if (ba !== bb) return ba - bb;
    const s = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (s !== 0) return s;
    return (a.firstStockoutAt ?? '9999').localeCompare(b.firstStockoutAt ?? '9999');
  })[0];
}
