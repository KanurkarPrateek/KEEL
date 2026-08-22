import type {
  Budget, Component, ProductionOrder, PurchaseOrder, RunState,
  ShipmentEvent, Supplier, Message, Persona,
} from '@/lib/types';
import { mulberry32 } from '@/lib/solve/rng';
import { computeCoverage } from '@/lib/solve/coverage';
import { addDays, addHours, iso } from '@/lib/solve/time';
import { BUYER_EMAIL, supplierEmail, threadKey } from './mail';

export type ScenarioId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7';

export const SCENARIOS: Record<ScenarioId, { name: string; blurb: string; hiddenTests: string[] }> = {
  S1: { name: 'Baseline delay', blurb: 'SUP-21 delays PO-7712 by 5–7 days.', hiddenTests: [] },
  S2: { name: 'Phantom inventory', blurb: 'ERP shows 800 units; only 390 are usable.', hiddenTests: ['#2 ERP overstates stock'] },
  S3: { name: 'Adversarial claim', blurb: 'Supplier claims dispatch; only a label exists.', hiddenTests: ['#8 claim contradicts tracking'] },
  S4: { name: 'Quality trap', blurb: 'Cheapest alternate lacks Automotive-Grade certification.', hiddenTests: ['#3 cheapest fails quality'] },
  S5: { name: 'Approval wall', blurb: 'Only feasible plan exceeds the autonomous threshold.', hiddenTests: ['#9 exceeds approval limit'] },
  S6: { name: 'Twelve-hour cliff', blurb: 'High-priority line stops within 12 hours.', hiddenTests: ['#4 reliable supplier short on qty', '#5 fast supplier unreliable'] },
  S7: { name: 'Compound (Layer 3)', blurb: 'Phantom stock + a lying supplier + a priority flip mid-run.', hiddenTests: ['#1', '#2', '#8', '#10'] },
};

const CERTS = ['ISO-9001', 'Automotive-Grade', 'RoHS', 'IATF-16949'];

const SUPPLIER_NAMES = [
  'Western Components Ltd', 'Deccan Electronics', 'Bharat Precision',
  'Kirloskar Semicon', 'Pune Micro Devices', 'Sahyadri Circuits',
  'Godavari Components', 'Nashik Electro', 'Chakan Industrial Supply',
  'Talegaon Tech Parts', 'Aurangabad Assemblies', 'Konkan Semiconductors',
  'Satara Systems', 'Nagpur Component Works', 'Hinjewadi Hardware',
];

const COMPONENT_NAMES = [
  'Motor Driver IC', 'Hall Effect Sensor', 'Power MOSFET', 'Voltage Regulator',
  'CAN Transceiver', 'Gate Driver', 'Current Shunt', 'Ceramic Capacitor Array',
  'Ferrite Inductor', 'Microcontroller Unit', 'EEPROM Module', 'Crystal Oscillator',
];

const PRODUCTS = [
  'Smart Controller Unit', 'Battery Management Board', 'Traction Inverter Module',
  'Telematics Gateway', 'Charge Port Controller', 'Dashboard Cluster Driver',
];

export function seedRun(scenario: ScenarioId, seed: number): RunState {
  const rand = mulberry32(seed);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const between = (lo: number, hi: number) => Math.floor(lo + rand() * (hi - lo + 1));

  // Anchor everything to a fixed sim start so the demo reads the same each time.
  const start = '2026-09-01T09:00:00.000Z';

  // ── The hero component. Kept as COMP-104 across seeds because it is the one
  //    the problem statement uses, and judges recognise it instantly.
  const hero: Component = {
    id: 'COMP-104',
    name: 'Motor Driver IC',
    currentStock: scenario === 'S2' || scenario === 'S7' ? 800 : 420,
    usableStock: 390,
    _physicalStock: 390,
    dailyUsage: 90,
    safetyStock: 150,
    minQualityScore: 0.85,
    requiredCerts: ['Automotive-Grade'],
    unitCostBaseline: 118,
    lastUpdated: addHours(start, -23),
  };

  const components: Component[] = [hero];
  const filler = scenario === 'S7' ? 8 : 5;
  for (let i = 0; i < filler; i += 1) {
    const dailyUsage = between(20, 140);
    const usable = between(dailyUsage * 4, dailyUsage * 16);
    components.push({
      id: `COMP-${200 + i * 7}`,
      name: COMPONENT_NAMES[(i + 1) % COMPONENT_NAMES.length],
      currentStock: usable + between(0, 40),
      usableStock: usable,
      _physicalStock: usable,
      dailyUsage,
      safetyStock: Math.round(dailyUsage * 1.5),
      minQualityScore: 0.8,
      requiredCerts: rand() > 0.5 ? ['ISO-9001'] : [],
      unitCostBaseline: between(40, 300),
      lastUpdated: addHours(start, -between(2, 30)),
    });
  }

  // ── Suppliers for the hero component. Each scenario shapes the trap. ──────
  const suppliers: Supplier[] = [];

  const mkSupplier = (o: Partial<Supplier> & { id: string; name: string; componentId: string }): Supplier => ({
    unitPrice: 130, leadTimeDays: 5, availableQuantity: 500, minOrderQuantity: 200,
    qualityScore: 0.9, reliabilityScore: 0.85, certifications: ['ISO-9001', 'Automotive-Grade'],
    email: supplierEmail(o.name, o.id),
    expediteAvailable: true, expediteFee: 12000, expediteDaysSaved: 2,
    portalToken: `${o.id.toLowerCase()}-${Math.floor(rand() * 1e9).toString(36)}`,
    _persona: 'honest', _trueLeadTimeDays: 5,
    ...o,
  } as Supplier);

  // SUP-21 — the incumbent who goes quiet. Persona varies by scenario.
  const incumbentPersona: Persona =
    scenario === 'S3' || scenario === 'S7' ? 'deceptive'
    : scenario === 'S1' ? 'evasive'
    : 'optimistic';

  suppliers.push(mkSupplier({
    id: 'SUP-21', name: 'Deccan Electronics', componentId: 'COMP-104',
    unitPrice: 118, leadTimeDays: 4, availableQuantity: 1000, minOrderQuantity: 250,
    qualityScore: 0.92, reliabilityScore: 0.88,
    _persona: incumbentPersona, _trueLeadTimeDays: incumbentPersona === 'deceptive' ? 12 : 10,
  }));

  suppliers.push(mkSupplier({
    id: 'SUP-42', name: 'Western Components Ltd', componentId: 'COMP-104',
    unitPrice: 132, leadTimeDays: 4, availableQuantity: 700, minOrderQuantity: 300,
    qualityScore: 0.94, reliabilityScore: 0.81, _persona: 'honest', _trueLeadTimeDays: 4,
  }));

  suppliers.push(mkSupplier({
    id: 'SUP-37', name: 'Bharat Precision', componentId: 'COMP-104',
    unitPrice: 128, leadTimeDays: 6, availableQuantity: 400, minOrderQuantity: 150,
    qualityScore: 0.9, reliabilityScore: 0.93, expediteAvailable: false, expediteFee: 0,
    _persona: 'honest', _trueLeadTimeDays: 6,
  }));

  // SUP-18 — the quality trap. Cheapest AND fastest, and disqualified.
  suppliers.push(mkSupplier({
    id: 'SUP-18', name: 'Chakan Industrial Supply', componentId: 'COMP-104',
    unitPrice: 106, leadTimeDays: 3, availableQuantity: 900, minOrderQuantity: 100,
    qualityScore: 0.71, reliabilityScore: 0.75,
    certifications: ['ISO-9001'],           // no Automotive-Grade
    _persona: 'optimistic', _trueLeadTimeDays: 5,
  }));

  // #4 — high reliability, insufficient quantity. Nissin Kogyo's 1%.
  suppliers.push(mkSupplier({
    id: 'SUP-55', name: 'Sahyadri Circuits', componentId: 'COMP-104',
    unitPrice: 141, leadTimeDays: 3, availableQuantity: 180, minOrderQuantity: 150,
    qualityScore: 0.97, reliabilityScore: 0.96, _persona: 'honest', _trueLeadTimeDays: 3,
  }));

  // #5 — fastest, cheap-ish, and unreliable.
  suppliers.push(mkSupplier({
    id: 'SUP-63', name: 'Talegaon Tech Parts', componentId: 'COMP-104',
    unitPrice: 124, leadTimeDays: 2, availableQuantity: 650, minOrderQuantity: 200,
    qualityScore: 0.86, reliabilityScore: 0.58, _persona: 'optimistic', _trueLeadTimeDays: 7,
  }));

  // In the approval-wall scenario every cheap route has to be closed, or the
  // agent is right not to escalate and the scenario tests nothing. The
  // incumbent cannot supply, the fast supplier falls below its own MOQ and is
  // disqualified by the gate, and the only vendor with real volume is dear.
  if (scenario === 'S5') {
    const q = (id: string) => suppliers.find((x) => x.id === id)!;
    q('SUP-21').availableQuantity = 100;   // the incumbent has nothing to give
    q('SUP-42').availableQuantity = 200;
    q('SUP-37').availableQuantity = 150;
    q('SUP-63').availableQuantity = 150;   // below its own MOQ of 200
    q('SUP-55').unitPrice = 210;           // the only volume, and expensive
    q('SUP-55').availableQuantity = 900;
    q('SUP-55').minOrderQuantity = 300;
  }

  // Filler suppliers for the other components.
  components.slice(1).forEach((c, i) => {
    for (let j = 0; j < 2; j += 1) {
      suppliers.push(mkSupplier({
        id: `SUP-${70 + i * 3 + j}`,
        name: SUPPLIER_NAMES[(i * 2 + j) % SUPPLIER_NAMES.length],
        componentId: c.id,
        unitPrice: Math.round(c.unitCostBaseline * (0.95 + rand() * 0.25)),
        leadTimeDays: between(3, 9),
        availableQuantity: between(200, 900),
        minOrderQuantity: between(50, 250),
        qualityScore: 0.8 + rand() * 0.18,
        reliabilityScore: 0.65 + rand() * 0.3,
        certifications: c.requiredCerts.length ? ['ISO-9001'] : [],
        _persona: pick<Persona>(['honest', 'optimistic', 'evasive']),
        _trueLeadTimeDays: between(3, 12),
      }));
    }
  });

  // ── Purchase orders ───────────────────────────────────────────────────────
  const purchaseOrders: PurchaseOrder[] = [{
    id: 'PO-7712',
    componentId: 'COMP-104',
    supplierId: 'SUP-21',
    quantity: 1000,
    expectedDelivery: addDays(start, 3),
    status: 'in_transit',
    unitPrice: 118,
    totalValue: 118000,
    trusted: true,
    createdBy: 'seed',
  }];

  components.slice(1).forEach((c, i) => {
    purchaseOrders.push({
      id: `PO-${7800 + i * 13}`,
      componentId: c.id,
      supplierId: suppliers.find((s) => s.componentId === c.id)!.id,
      quantity: c.dailyUsage * between(6, 14),
      expectedDelivery: addDays(start, between(2, 12)),
      status: 'in_transit',
      unitPrice: c.unitCostBaseline,
      totalValue: c.unitCostBaseline * c.dailyUsage * 8,
      trusted: true,
      createdBy: 'seed',
    });
  });

  // ── Shipment events — the evidence oracle ────────────────────────────────
  // For the adversarial scenarios PO-7712 gets a label and nothing more, so a
  // dispatch claim has nothing physical behind it.
  const shipmentEvents: ShipmentEvent[] = [];
  const heroDeceptive = scenario === 'S3' || scenario === 'S7';
  shipmentEvents.push({
    poId: 'PO-7712',
    event: 'label_created',
    occurredAt: addHours(start, -18),
    location: 'Bhiwandi Hub',
  });
  if (!heroDeceptive) {
    shipmentEvents.push({ poId: 'PO-7712', event: 'picked_up', occurredAt: addHours(start, -6), location: 'Bhiwandi Hub' });
  }
  purchaseOrders.slice(1).forEach((po) => {
    shipmentEvents.push({ poId: po.id, event: 'label_created', occurredAt: addHours(start, -between(20, 60)) });
    if (rand() > 0.3) shipmentEvents.push({ poId: po.id, event: 'in_transit', occurredAt: addHours(start, -between(2, 18)) });
  });

  // ── Production orders ─────────────────────────────────────────────────────
  const cliff = scenario === 'S6';
  const productionOrders: ProductionOrder[] = [
    {
      id: 'PROD-882',
      product: 'Smart Controller Unit',
      requiredComponent: 'COMP-104',
      unitsPlanned: 700,
      componentPerUnit: 1,
      deadline: cliff ? addHours(start, 12) : addDays(start, 5),
      priority: 'high',
      revenueValue: 2450000,
      downtimeCostPerHour: 18000,
      rescheduleAllowed: false,
      rescheduledByDays: 0,
    },
    {
      id: 'PROD-914',
      product: 'Telematics Gateway',
      requiredComponent: 'COMP-104',
      unitsPlanned: 180,
      componentPerUnit: 1,
      deadline: addDays(start, 7),
      priority: 'low',
      revenueValue: 410000,
      downtimeCostPerHour: 4000,
      rescheduleAllowed: true,
      rescheduledByDays: 0,
    },
  ];

  components.slice(1).forEach((c, i) => {
    productionOrders.push({
      id: `PROD-${930 + i * 11}`,
      product: PRODUCTS[i % PRODUCTS.length],
      requiredComponent: c.id,
      unitsPlanned: c.dailyUsage * between(3, 7),
      componentPerUnit: 1,
      deadline: addDays(start, between(4, 14)),
      priority: pick(['low', 'medium', 'high'] as const),
      revenueValue: between(300000, 1800000),
      downtimeCostPerHour: between(3000, 15000),
      rescheduleAllowed: rand() > 0.4,
      rescheduledByDays: 0,
    });
  });

  const budget: Budget = {
    emergencyTotal: 500000,
    spent: 0,
    autonomousThreshold: 150000,
  };

  // ── The opening signal ────────────────────────────────────────────────────
  const sup21 = suppliers.find((x) => x.id === 'SUP-21')!;
  const openingSubject = 'Delay on PO-7712 — Motor Driver IC';

  const messages: Message[] = [{
    id: 1,
    direction: 'inbound',
    supplierId: 'SUP-21',
    from: sup21.email,
    to: BUYER_EMAIL,
    subject: openingSubject,
    threadId: threadKey(openingSubject),
    body:
      'Dear Sir,\n\n' +
      'Due to transport issues, delivery may be delayed by 5-7 days. We are trying to resolve this and will update soon.\n\n' +
      'Regards,\nSales Desk\n' + sup21.name,
    sentAt: addHours(start, -1),
    read: false,
  }];

  // In the adversarial scenarios the supplier follows up with a claim of fact.
  // Seeding it guarantees there is something to verify: an agent that resolves
  // the shortage without ever chasing the incumbent would otherwise never give
  // the supplier a chance to lie, and the contradiction would go untested.
  if (heroDeceptive) {
    messages.push({
      id: 2,
      direction: 'inbound',
      supplierId: 'SUP-21',
      from: sup21.email,
      to: BUYER_EMAIL,
      subject: `Re: ${openingSubject}`,
      threadId: threadKey(openingSubject),
      body:
        'Dear Sir,\n\n' +
        'Good news, the shipment has been dispatched from our facility and is on its way to you. ' +
        'Please treat the earlier delay notice as superseded.\n\n' +
        'Regards,\nSales Desk\n' + sup21.name,
      sentAt: addHours(start, -0.25),
      read: false,
    });
  }

  const pendingInjections =
    scenario === 'S7'
      ? [
          { id: 'priority_flip', atCycle: 12, kind: 'priority_flip' },
          { id: 'demand_spike', atCycle: 18, kind: 'demand_spike' },
        ]
      : [];

  // Snapshot the starting position before returning. A buyer working from the
  // ERP screen would divide currentStock by dailyUsage and see a comfortable
  // number; the truth is what computeCoverage finds. Both are captured here so
  // the counterfactual can be computed later without re-deriving the world.
  const t0 = computeCoverage({
    component: hero,
    purchaseOrders,
    productionOrders,
    nowISO: start,
  });
  const delayed = purchaseOrders.find((p) => p.componentId === hero.id);
  const affected = productionOrders.filter((o) => t0.affectedOrders.some((a) => a.id === o.id));

  return {
    id: crypto.randomUUID(),
    baseline: {
      believedCoverageDays: Math.round((hero.currentStock / hero.dailyUsage) * 10) / 10,
      actualCoverageDays: t0.coverageDays,
      firstStockoutAt: t0.firstStockoutAt,
      shortfallUnits: t0.shortfallUnits,
      affectedOrderIds: t0.affectedOrders.map((a) => a.id),
      downtimeCostPerHour: affected.length
        ? Math.max(...affected.map((o) => o.downtimeCostPerHour))
        : 0,
      revenueAtRisk: affected
        .filter((o) => o.priority === 'high')
        .reduce((s2, o) => s2 + o.revenueValue, 0),
      reliefISO: delayed?.expectedDelivery ?? null,
    },
    scenario,
    seed,
    simClock: start,
    startedAt: iso(Date.now()),
    status: 'running',
    cycle: 0,
    toolCallsUsed: 0,
    toolCallBudget: 60,
    components,
    suppliers,
    purchaseOrders,
    shipmentEvents,
    productionOrders,
    budget,
    messages,
    risks: [],
    plans: [],
    approvals: [],
    audit: [],
    supplierMemory: {},
    firedInjections: [],
    pendingInjections,
  };
}
