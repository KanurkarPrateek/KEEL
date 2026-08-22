import ExcelJS from 'exceljs';
import type { RunState, Component, Supplier, PurchaseOrder, ProductionOrder } from '@/lib/types';
import { supplierEmail } from '@/lib/sim/mail';

/**
 * Excel in, Excel out.
 *
 * A great many mid-market manufacturers do not have a planning system — they
 * have a workbook. Inventory on one tab, open POs on another, a supplier list
 * someone maintains by hand. Treating that as a first-class data source is not
 * a compromise; for this buyer it *is* the ERP.
 */

const SHEETS = {
  inventory: 'Inventory',
  purchaseOrders: 'Purchase Orders',
  suppliers: 'Suppliers',
  production: 'Production Orders',
  settings: 'Settings',
} as const;

const COLUMNS = {
  inventory: [
    ['component_id', 22], ['name', 26], ['current_stock', 15], ['usable_stock', 14],
    ['daily_usage', 13], ['safety_stock', 13], ['min_quality_score', 18],
    ['required_certs', 24], ['unit_cost', 12], ['last_updated', 22],
  ],
  purchaseOrders: [
    ['po_id', 14], ['component_id', 16], ['supplier_id', 14], ['quantity', 11],
    ['expected_delivery', 20], ['status', 13], ['unit_price', 12],
  ],
  suppliers: [
    ['supplier_id', 14], ['name', 28], ['component_id', 16], ['email', 34],
    ['unit_price', 12], ['lead_time_days', 15], ['available_quantity', 18],
    ['min_order_quantity', 18], ['quality_score', 14], ['reliability_score', 17],
    ['certifications', 28], ['expedite_available', 18], ['expedite_fee', 13],
  ],
  production: [
    ['production_order_id', 20], ['product', 28], ['required_component', 20],
    ['units_planned', 14], ['deadline', 20], ['priority', 11],
    ['revenue_value', 15], ['downtime_cost_per_hour', 22], ['reschedule_allowed', 19],
  ],
  settings: [['key', 30], ['value', 20]],
} as const;

const HEADER_FILL = 'FFFFE2E2';
const ACCENT_FILL = 'FFEFE8F5';

function styleHeader(ws: ExcelJS.Worksheet, fill = HEADER_FILL) {
  const row = ws.getRow(1);
  row.font = { bold: true, size: 10 };
  row.height = 20;
  row.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
    c.alignment = { vertical: 'middle' };
  });
  ws.views = [{ state: 'frozen', ySplit: 1 }];
}

function addSheet(wb: ExcelJS.Workbook, name: string, cols: readonly (readonly [string, number])[]) {
  const ws = wb.addWorksheet(name);
  ws.columns = cols.map(([key, width]) => ({ header: key, key, width }));
  return ws;
}

// ── EXPORT ─────────────────────────────────────────────────────────────────

export async function exportWorkbook(run: RunState): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'KEEL';
  wb.created = new Date(run.startedAt);

  const inv = addSheet(wb, SHEETS.inventory, COLUMNS.inventory);
  for (const c of run.components) {
    inv.addRow({
      component_id: c.id, name: c.name,
      current_stock: c.currentStock, usable_stock: c.usableStock,
      daily_usage: c.dailyUsage, safety_stock: c.safetyStock,
      min_quality_score: c.minQualityScore,
      required_certs: c.requiredCerts.join('; '),
      unit_cost: c.unitCostBaseline,
      last_updated: c.lastUpdated.slice(0, 16).replace('T', ' '),
    });
  }
  styleHeader(inv);

  const po = addSheet(wb, SHEETS.purchaseOrders, COLUMNS.purchaseOrders);
  for (const p of run.purchaseOrders) {
    const row = po.addRow({
      po_id: p.id, component_id: p.componentId, supplier_id: p.supplierId,
      quantity: p.quantity,
      expected_delivery: p.expectedDelivery.slice(0, 10),
      status: p.status, unit_price: p.unitPrice,
    });
    // Anything the agent raised is tinted, so the workbook itself shows its work.
    if (p.createdBy === 'agent') {
      row.eachCell((c) => {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACCENT_FILL } };
      });
    }
  }
  styleHeader(po);

  const sup = addSheet(wb, SHEETS.suppliers, COLUMNS.suppliers);
  for (const s of run.suppliers) {
    sup.addRow({
      supplier_id: s.id, name: s.name, component_id: s.componentId, email: s.email,
      unit_price: s.unitPrice, lead_time_days: s.leadTimeDays,
      available_quantity: s.availableQuantity, min_order_quantity: s.minOrderQuantity,
      quality_score: s.qualityScore,
      // Export what the agent now believes, not the stale catalogue figure.
      reliability_score: run.supplierMemory[s.id]?.effectiveReliability ?? s.reliabilityScore,
      certifications: s.certifications.join('; '),
      expedite_available: s.expediteAvailable ? 'yes' : 'no',
      expedite_fee: s.expediteFee,
    });
  }
  styleHeader(sup);

  const prod = addSheet(wb, SHEETS.production, COLUMNS.production);
  for (const p of run.productionOrders) {
    prod.addRow({
      production_order_id: p.id, product: p.product,
      required_component: p.requiredComponent, units_planned: p.unitsPlanned,
      deadline: p.deadline.slice(0, 10), priority: p.priority,
      revenue_value: p.revenueValue, downtime_cost_per_hour: p.downtimeCostPerHour,
      reschedule_allowed: p.rescheduleAllowed ? 'yes' : 'no',
    });
  }
  styleHeader(prod);

  const set = addSheet(wb, SHEETS.settings, COLUMNS.settings);
  set.addRow({ key: 'emergency_budget', value: run.budget.emergencyTotal });
  set.addRow({ key: 'autonomous_threshold', value: run.budget.autonomousThreshold });
  set.addRow({ key: 'plant', value: 'Pune-Plant-1' });
  styleHeader(set);

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

/** A blank workbook with headers and one example row per sheet. */
export async function templateWorkbook(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'KEEL';

  const inv = addSheet(wb, SHEETS.inventory, COLUMNS.inventory);
  inv.addRow({
    component_id: 'COMP-104', name: 'Motor Driver IC', current_stock: 800,
    usable_stock: 390, daily_usage: 90, safety_stock: 150, min_quality_score: 0.85,
    required_certs: 'Automotive-Grade', unit_cost: 118, last_updated: '2026-09-01 10:00',
  });
  styleHeader(inv);

  const po = addSheet(wb, SHEETS.purchaseOrders, COLUMNS.purchaseOrders);
  po.addRow({
    po_id: 'PO-7712', component_id: 'COMP-104', supplier_id: 'SUP-21',
    quantity: 1000, expected_delivery: '2026-09-04', status: 'in_transit', unit_price: 118,
  });
  styleHeader(po);

  const sup = addSheet(wb, SHEETS.suppliers, COLUMNS.suppliers);
  sup.addRow({
    supplier_id: 'SUP-42', name: 'Western Components Ltd', component_id: 'COMP-104',
    email: 'sales@westerncomponents.example', unit_price: 132, lead_time_days: 4,
    available_quantity: 700, min_order_quantity: 300, quality_score: 0.94,
    reliability_score: 0.81, certifications: 'ISO-9001; Automotive-Grade',
    expedite_available: 'yes', expedite_fee: 12000,
  });
  styleHeader(sup);

  const prod = addSheet(wb, SHEETS.production, COLUMNS.production);
  prod.addRow({
    production_order_id: 'PROD-882', product: 'Smart Controller Unit',
    required_component: 'COMP-104', units_planned: 700, deadline: '2026-09-06',
    priority: 'high', revenue_value: 2450000, downtime_cost_per_hour: 18000,
    reschedule_allowed: 'no',
  });
  styleHeader(prod);

  const set = addSheet(wb, SHEETS.settings, COLUMNS.settings);
  set.addRow({ key: 'emergency_budget', value: 500000 });
  set.addRow({ key: 'autonomous_threshold', value: 150000 });
  styleHeader(set);

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

// ── IMPORT ─────────────────────────────────────────────────────────────────

export interface ImportReport {
  components: number;
  suppliers: number;
  purchaseOrders: number;
  productionOrders: number;
  warnings: string[];
  /** Which of the expected tabs were actually present. */
  sheetsFound: string[];
}

function rowsOf(ws: ExcelJS.Worksheet | undefined): Record<string, unknown>[] {
  if (!ws) return [];
  const headers = (ws.getRow(1).values as unknown[])
    .slice(1)
    .map((h) => String(h ?? '').trim());
  const out: Record<string, unknown>[] = [];
  ws.eachRow((row, i) => {
    if (i === 1) return;
    const vals = (row.values as unknown[]).slice(1);
    if (vals.every((v) => v === null || v === undefined || v === '')) return;
    const rec: Record<string, unknown> = {};
    headers.forEach((h, j) => { if (h) rec[h] = vals[j]; });
    out.push(rec);
  });
  return out;
}

const num = (v: unknown, d = 0) => {
  const n = typeof v === 'object' && v !== null && 'result' in v ? Number((v as { result: unknown }).result) : Number(v);
  return Number.isFinite(n) ? n : d;
};
const str = (v: unknown, d = '') => {
  if (v === null || v === undefined) return d;
  if (typeof v === 'object' && 'text' in (v as object)) return String((v as { text: unknown }).text);
  return String(v).trim() || d;
};
const list = (v: unknown) => str(v).split(/[;,]/).map((x) => x.trim()).filter(Boolean);
const yes = (v: unknown, d = false) => {
  const s = str(v).toLowerCase();
  if (!s) return d;
  return ['yes', 'y', 'true', '1'].includes(s);
};
const asISO = (v: unknown, fallback: string) => {
  if (v instanceof Date) return v.toISOString();
  const s = str(v);
  if (!s) return fallback;
  const d = new Date(s.length === 10 ? `${s}T09:00:00.000Z` : s);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
};

/**
 * Merge a workbook over an existing run.
 *
 * Overwriting rather than merging would throw away everything the workbook does
 * not model — shipment events, personas, the mail thread — and those are what
 * make the world behave like a world. So the sheets replace the tables they
 * describe and nothing else moves.
 */
export async function importWorkbook(run: RunState, buffer: ArrayBuffer): Promise<ImportReport> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const warnings: string[] = [];
  const now = run.simClock;

  const invRows = rowsOf(wb.getWorksheet(SHEETS.inventory));
  if (invRows.length) {
    run.components = invRows.map((r): Component => {
      const usable = num(r.usable_stock, num(r.current_stock));
      return {
        id: str(r.component_id, 'COMP-?'),
        name: str(r.name, 'Component'),
        currentStock: num(r.current_stock, usable),
        usableStock: usable,
        _physicalStock: usable,
        dailyUsage: Math.max(1, num(r.daily_usage, 1)),
        safetyStock: num(r.safety_stock),
        minQualityScore: num(r.min_quality_score, 0.8),
        requiredCerts: list(r.required_certs),
        unitCostBaseline: num(r.unit_cost, 100),
        lastUpdated: asISO(r.last_updated, now),
      };
    });
  } else {
    warnings.push(
      `No “Inventory” tab found. This workbook has: ${wb.worksheets.map((w) => w.name).join(', ') || 'no sheets'}.`,
    );
  }

  const supRows = rowsOf(wb.getWorksheet(SHEETS.suppliers));
  if (supRows.length) {
    run.suppliers = supRows.map((r): Supplier => {
      const id = str(r.supplier_id, 'SUP-?');
      const name = str(r.name, id);
      const existing = run.suppliers.find((s) => s.id === id);
      return {
        id, name,
        componentId: str(r.component_id),
        email: str(r.email) || supplierEmail(name, id),
        unitPrice: num(r.unit_price, 100),
        leadTimeDays: num(r.lead_time_days, 5),
        availableQuantity: num(r.available_quantity),
        minOrderQuantity: num(r.min_order_quantity),
        qualityScore: num(r.quality_score, 0.9),
        reliabilityScore: num(r.reliability_score, 0.85),
        certifications: list(r.certifications),
        expediteAvailable: yes(r.expedite_available, true),
        expediteFee: num(r.expedite_fee, 12000),
        expediteDaysSaved: existing?.expediteDaysSaved ?? 2,
        portalToken: existing?.portalToken ?? `${id.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`,
        // A spreadsheet cannot express intent, so imported suppliers behave
        // honestly unless they already existed with a persona.
        _persona: existing?._persona ?? 'honest',
        _trueLeadTimeDays: existing?._trueLeadTimeDays ?? num(r.lead_time_days, 5),
      };
    });
  } else warnings.push('No “Suppliers” sheet found — kept the existing supplier list.');

  const poRows = rowsOf(wb.getWorksheet(SHEETS.purchaseOrders));
  if (poRows.length) {
    run.purchaseOrders = poRows.map((r): PurchaseOrder => {
      const qty = num(r.quantity);
      const price = num(r.unit_price, 100);
      return {
        id: str(r.po_id, 'PO-?'),
        componentId: str(r.component_id),
        supplierId: str(r.supplier_id),
        quantity: qty,
        expectedDelivery: asISO(r.expected_delivery, now),
        status: (str(r.status, 'in_transit') as PurchaseOrder['status']),
        unitPrice: price,
        totalValue: qty * price,
        trusted: true,
        createdBy: 'seed',
      };
    });
    // Every imported PO needs at least a docket, or verification has nothing to
    // check against and would report a contradiction on a perfectly good order.
    run.shipmentEvents = run.purchaseOrders.map((p) => ({
      poId: p.id, event: 'label_created' as const, occurredAt: now,
    }));
  } else warnings.push('No “Purchase Orders” sheet found — kept the existing orders.');

  const prodRows = rowsOf(wb.getWorksheet(SHEETS.production));
  if (prodRows.length) {
    run.productionOrders = prodRows.map((r): ProductionOrder => ({
      id: str(r.production_order_id, 'PROD-?'),
      product: str(r.product, 'Product'),
      requiredComponent: str(r.required_component),
      unitsPlanned: num(r.units_planned),
      componentPerUnit: 1,
      deadline: asISO(r.deadline, now),
      priority: (['low', 'medium', 'high'].includes(str(r.priority).toLowerCase())
        ? str(r.priority).toLowerCase()
        : 'medium') as ProductionOrder['priority'],
      revenueValue: num(r.revenue_value, 500000),
      downtimeCostPerHour: num(r.downtime_cost_per_hour, 10000),
      rescheduleAllowed: yes(r.reschedule_allowed, true),
      rescheduledByDays: 0,
    }));
  } else warnings.push('No “Production Orders” sheet found — kept the existing schedule.');

  for (const r of rowsOf(wb.getWorksheet(SHEETS.settings))) {
    const k = str(r.key).toLowerCase();
    if (k === 'emergency_budget') run.budget.emergencyTotal = num(r.value, run.budget.emergencyTotal);
    if (k === 'autonomous_threshold') run.budget.autonomousThreshold = num(r.value, run.budget.autonomousThreshold);
  }

  // The world changed underneath the agent, so its conclusions no longer hold.
  run.risks = [];
  run.plans = [];

  const orphanSup = run.purchaseOrders.filter(
    (p) => p.supplierId && !run.suppliers.some((s) => s.id === p.supplierId),
  );
  if (orphanSup.length) {
    warnings.push(`${orphanSup.length} purchase order(s) reference a supplier that is not in the Suppliers sheet.`);
  }
  const orphanComp = run.productionOrders.filter(
    (p) => !run.components.some((c) => c.id === p.requiredComponent),
  );
  if (orphanComp.length) {
    warnings.push(`${orphanComp.length} production order(s) need a component that is not in the Inventory sheet.`);
  }

  const sheetsFound = Object.values(SHEETS).filter((n) => {
    const ws = wb.getWorksheet(n);
    return !!ws && ws.rowCount > 1;
  });

  return {
    components: run.components.length,
    suppliers: run.suppliers.length,
    purchaseOrders: run.purchaseOrders.length,
    productionOrders: run.productionOrders.length,
    warnings,
    sheetsFound,
  };
}
