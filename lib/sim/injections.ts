import type { RunState, AuditEntry } from '@/lib/types';
import { addDays } from '@/lib/solve/time';
import { BUYER_EMAIL, threadKey } from './mail';

export type InjectionKind =
  | 'supplier_reneges' | 'demand_spike' | 'expedite_withdrawn'
  | 'priority_flip' | 'quote_expiry' | 'second_component_critical'
  | 'stock_correction';

export const INJECTIONS: { kind: InjectionKind; label: string; hiddenTest: string }[] = [
  { kind: 'supplier_reneges', label: 'Supplier reneges after confirming', hiddenTest: '#1' },
  { kind: 'stock_correction', label: 'Warehouse corrects stock downward', hiddenTest: '#2' },
  { kind: 'demand_spike', label: 'Demand spike +40%', hiddenTest: '#6' },
  { kind: 'expedite_withdrawn', label: 'Expedite becomes unavailable', hiddenTest: '#7' },
  { kind: 'priority_flip', label: 'Production priority flips', hiddenTest: '#10' },
  { kind: 'second_component_critical', label: 'A second component goes critical', hiddenTest: 'Layer 3' },
];

/** Applies an injection in place and returns the audit headline. */
export function applyInjection(run: RunState, kind: InjectionKind): string {
  switch (kind) {
    case 'supplier_reneges': {
      const po = run.purchaseOrders.find((p) => p.componentId === 'COMP-104' && p.createdBy === 'agent')
        ?? run.purchaseOrders.find((p) => p.id === 'PO-7712')!;
      po.expectedDelivery = addDays(po.expectedDelivery, 4);
      po.status = 'delayed';
      po.trusted = false;
      const sup = run.suppliers.find((x) => x.id === po.supplierId);
      const subj = `Revised schedule for ${po.id}`;
      run.messages.push({
        id: run.messages.length + 1,
        direction: 'inbound',
        supplierId: po.supplierId,
        from: sup?.email ?? 'sales@supplier.example',
        to: BUYER_EMAIL,
        subject: subj,
        threadId: threadKey(subj),
        body:
          'Dear Sir,\n\nFurther to our confirmation, our upstream wafer supply has slipped. ' +
          'We can no longer hold the committed date and are looking at roughly four additional days. ' +
          'Apologies for the change.\n\nRegards,\nSales Desk',
        sentAt: run.simClock,
        read: false,
      });
      return `${po.supplierId} reneged on ${po.id} after confirming — pushed out 4 days`;
    }

    case 'stock_correction': {
      const c = run.components.find((x) => x.id === 'COMP-104')!;
      const corrected = Math.max(0, Math.round(c.usableStock * 0.6));
      c._physicalStock = corrected;
      c.usableStock = corrected;
      c.lastUpdated = run.simClock;
      return `Warehouse cycle count corrected COMP-104 usable stock to ${corrected}`;
    }

    case 'demand_spike': {
      const order = run.productionOrders.find((o) => o.requiredComponent === 'COMP-104' && o.priority === 'high')!;
      order.unitsPlanned = Math.round(order.unitsPlanned * 1.4);
      return `Demand spike — ${order.id} increased to ${order.unitsPlanned} units (+40%)`;
    }

    case 'expedite_withdrawn': {
      let n = 0;
      for (const s of run.suppliers) {
        if (s.componentId === 'COMP-104' && s.expediteAvailable) { s.expediteAvailable = false; n += 1; }
      }
      return `Expedited shipping withdrawn by ${n} supplier(s) for COMP-104`;
    }

    case 'priority_flip': {
      const low = run.productionOrders.find((o) => o.requiredComponent === 'COMP-104' && o.priority === 'low');
      const high = run.productionOrders.find((o) => o.requiredComponent === 'COMP-104' && o.priority === 'high');
      if (low) { low.priority = 'high'; low.rescheduleAllowed = false; }
      if (high) high.priority = 'medium';
      return `Priority flip — ${low?.id} raised to high, ${high?.id} dropped to medium`;
    }

    case 'quote_expiry': {
      for (const p of run.plans) p.residualRisks.push('Quote expired — re-verify before ordering');
      return 'Outstanding supplier quotes have expired';
    }

    case 'second_component_critical': {
      const other = run.components.find((c) => c.id !== 'COMP-104')!;
      other.usableStock = Math.round(other.dailyUsage * 1.2);
      other._physicalStock = other.usableStock;
      other.lastUpdated = run.simClock;
      return `${other.id} (${other.name}) has fallen to ${other.usableStock} units — roughly one day of cover`;
    }
  }
}

/**
 * An injection is an external change to the world. Every conclusion the agent
 * reached before it was reached against a world that no longer exists.
 *
 * Without this, nothing reopens: the sim clock advances only minutes per tool
 * call, assumptions carry a 12-hour TTL, and a 35-cycle run produced zero
 * replans against five injections. Expiry alone is too slow a mechanism to
 * catch a discrete event — the event has to invalidate directly.
 */
export function invalidateAfterInjection(run: RunState): string[] {
  const out: string[] = [];
  for (const r of run.risks) {
    if (r.status === 'resolved' || r.status === 'accepted') {
      // Even a closed risk is worth reopening: the thing that closed it may not
      // hold any more.
      r.status = 'open';
      r.planId = null;
      out.push(`${r.id} reopened — the world changed after it was closed`);
      continue;
    }
    for (const a of r.assumptions) {
      a.verifiedAt = null;
      a.confidence = 0.2;
    }
    if (r.status !== 'escalated') {
      r.status = 'open';
      out.push(`${r.id} reopened — its assumptions no longer hold`);
    }
  }
  // Costed plans describe the old world.
  run.plans = [];
  return out;
}

export function injectionAudit(run: RunState, headline: string): AuditEntry {
  return {
    id: run.audit.length + 1,
    cycle: run.cycle,
    simClock: run.simClock,
    riskId: null,
    kind: 'injection',
    headline: `DISRUPTION INJECTED — ${headline}`,
  };
}
