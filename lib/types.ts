// ── Core domain types ───────────────────────────────────────────────────────
// Fields prefixed with `_` are GROUND TRUTH and must never be returned by any
// agent-facing tool. They exist so the simulation can lie to the agent the way
// a real ERP and a real supplier do.

export type Persona = 'honest' | 'optimistic' | 'evasive' | 'deceptive';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type RiskStatus =
  | 'open' | 'investigating' | 'planned' | 'executing'
  | 'escalated' | 'resolved' | 'accepted';

export interface Component {
  id: string;
  name: string;
  currentStock: number;      // what the ERP believes
  usableStock: number;       // warehouse-confirmed; may lag
  _physicalStock: number;    // GROUND TRUTH — never exposed
  dailyUsage: number;
  safetyStock: number;
  minQualityScore: number;
  requiredCerts: string[];
  unitCostBaseline: number;
  lastUpdated: string;       // ISO
}

export interface Supplier {
  id: string;
  name: string;
  componentId: string;
  unitPrice: number;
  leadTimeDays: number;
  availableQuantity: number;
  minOrderQuantity: number;
  qualityScore: number;
  reliabilityScore: number;
  certifications: string[];
  email: string;
  expediteAvailable: boolean;
  expediteFee: number;
  expediteDaysSaved: number;
  portalToken: string;
  /** Set once a person answers through the portal. From then on the simulated
   *  persona stays quiet — a human and an LLM must not both speak for the
   *  same supplier. */
  humanControlled?: boolean;
  _persona: Persona;         // GROUND TRUTH — never exposed
  _trueLeadTimeDays: number; // GROUND TRUTH — never exposed
}

export type POStatus = 'open' | 'in_transit' | 'delayed' | 'delivered' | 'cancelled';

export interface PurchaseOrder {
  id: string;
  componentId: string;
  supplierId: string;
  quantity: number;
  expectedDelivery: string;  // ISO
  status: POStatus;
  unitPrice: number;
  totalValue: number;
  /** Set false when a supplier claim backing this PO fails verification.
   *  Untrusted POs are excluded from coverage maths. */
  trusted: boolean;
  createdBy: 'seed' | 'agent';
}

export type ShipmentEventKind =
  | 'label_created' | 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered';

export interface ShipmentEvent {
  poId: string;
  event: ShipmentEventKind;
  occurredAt: string;        // ISO
  location?: string;
}

export interface ProductionOrder {
  id: string;
  product: string;
  requiredComponent: string;
  unitsPlanned: number;
  componentPerUnit: number;
  deadline: string;          // ISO
  priority: 'low' | 'medium' | 'high';
  revenueValue: number;
  downtimeCostPerHour: number;
  rescheduleAllowed: boolean;
  rescheduledByDays: number;
}

export interface Budget {
  emergencyTotal: number;
  spent: number;
  autonomousThreshold: number;
}

export interface Message {
  id: number;
  direction: 'outbound' | 'inbound';
  supplierId: string;
  /** Real email semantics. Delivery stays inside the sandbox per §18, but the
   *  envelope is genuine so the same messages can be posted over SMTP without
   *  changing anything upstream of the transport. */
  from: string;
  to: string;
  subject: string;
  /** Groups a reply chain. Derived from the first subject in the thread. */
  threadId: string;
  body: string;
  sentAt: string;            // ISO sim time
  read?: boolean;
  /** Populated for inbound messages by the vagueness detector. */
  parsedCommitment?: ParsedCommitment;
  /** True when a human took over this supplier via the portal. */
  fromHuman?: boolean;
  /** Set when this message was also delivered over real SMTP. */
  delivered?: { ok: boolean; detail: string };
}

export interface ParsedCommitment {
  date: string | null;
  quantity: number | null;
  isFirm: boolean;
  hedges: string[];
  claims: MaterialClaim[];
}

/** A statement of fact that can be checked against evidence. */
export interface MaterialClaim {
  kind: 'dispatched' | 'in_stock' | 'quantity_available' | 'eta';
  value: string | number | boolean | null;
  raw: string;
}

export interface Assumption {
  key: string;               // e.g. "usable_stock:COMP-104"
  value: unknown;
  source: string;            // e.g. "warehouse_update" | "email:SUP-21" | "rfq:SUP-42"
  confidence: number;        // 0..1
  verifiedAt: string | null; // ISO sim time
  expiresAfterHours: number;
}

export interface AffectedOrder {
  id: string;
  priority: 'low' | 'medium' | 'high';
  deadline: string;
  revenueAtRisk: number;
  slipsByDays: number;
}

export interface RejectedOption {
  supplierId: string;
  supplierName: string;
  reason: string;
  wouldHaveCost: number;
  wouldHaveArrivedDay: number;
}

export interface Risk {
  id: string;
  componentId: string;
  trigger: string;
  detectedAt: string;        // ISO sim time
  severity: Severity;
  coverageDays: number;
  shortfallUnits: number;
  firstStockoutAt: string | null;
  affectedOrders: AffectedOrder[];
  status: RiskStatus;
  assumptions: Assumption[];
  rejectedOptions: RejectedOption[];
  planId: string | null;
  openQuestions: string[];
}

export interface Allocation {
  supplierId: string;
  supplierName: string;
  qty: number;
  unitPrice: number;
  arrivesDay: number;
  expedited: boolean;
  expediteFee: number;
  lineCost: number;
  reliabilityScore: number;
}

export interface ProductionChange {
  productionOrderId: string;
  action: 'delay';
  byDays: number;
  reason: string;
}

export interface Plan {
  id: string;
  componentId: string;
  allocations: Allocation[];
  productionChanges: ProductionChange[];
  totalCost: number;
  baselineCost: number;
  costDeltaPct: number;
  continuityProbability: number;
  requiresApproval: boolean;
  feasible: boolean;
  supplierConcentration: number;   // 0..1, 1 = single source
  assumptionsReliedOn: string[];
  residualRisks: string[];
  workings: string[];              // human-readable arithmetic
}

export interface ApprovalBrief {
  riskId: string;
  planId: string;
  recommendedAction: string;
  totalCost: number;
  overageVsThreshold: number;
  impactIfApproved: string;
  impactIfRejected: string;
  alternativesConsidered: { label: string; cost: number; whyNot: string }[];
  residualRisk: string;
  decideByISO: string;
}

export interface Approval {
  id: string;
  brief: ApprovalBrief;
  decision: 'pending' | 'approved' | 'rejected';
  decidedAt: string | null;
}

export type AuditKind =
  | 'detection' | 'reasoning' | 'tool_call' | 'decision'
  | 'escalation' | 'replan' | 'contradiction' | 'discrepancy' | 'injection';

export interface AuditEntry {
  id: number;
  cycle: number;
  simClock: string;
  riskId: string | null;
  kind: AuditKind;
  headline: string;
  reasoning?: string;
  tool?: string;
  args?: unknown;
  result?: unknown;
}

export interface SupplierMemoryEntry {
  supplierId: string;
  promisesMade: number;
  promisesKept: number;
  vagueResponses: number;
  contradictions: { claim: string; evidence: string; atISO: string }[];
  effectiveReliability: number;
}

export interface RunState {
  id: string;
  scenario: string;
  seed: number;
  simClock: string;          // ISO — advances per tool call
  startedAt: string;
  status: 'running' | 'awaiting_approval' | 'done';
  cycle: number;
  toolCallsUsed: number;
  toolCallBudget: number;

  components: Component[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  shipmentEvents: ShipmentEvent[];
  productionOrders: ProductionOrder[];
  budget: Budget;
  messages: Message[];

  risks: Risk[];
  plans: Plan[];
  approvals: Approval[];
  audit: AuditEntry[];
  supplierMemory: Record<string, SupplierMemoryEntry>;

  /** The position at t=0, before the agent touched anything. The
   *  counterfactual has to compare against this, not against the world the
   *  agent has already repaired. */
  baseline: {
    believedCoverageDays: number;
    actualCoverageDays: number;
    firstStockoutAt: string | null;
    shortfallUnits: number;
    affectedOrderIds: string[];
    downtimeCostPerHour: number;
    revenueAtRisk: number;
    reliefISO: string | null;
  };
  /** Where the ERP tables came from. Shown in the UI so nobody has to guess
   *  whether they are looking at seeded data or their own workbook. */
  dataSource?: { kind: 'seed' | 'spreadsheet'; name: string; importedAt: string };
  /** A live spreadsheet the agent re-reads on every perceive. */
  sheet?: import('@/lib/io/sheetSync').SheetConnection;
  /** Supplier replies owed but not yet written. Generated on the NEXT cycle in
   *  parallel with the planner call, so one tick never pays for two serial
   *  round trips to the model. */
  pendingReplies?: { supplierId: string; subject: string }[];
  /** Injections already fired, so they don't repeat. */
  firedInjections: string[];
  /** Scheduled injections: fire when cycle >= atCycle. */
  pendingInjections: { id: string; atCycle: number; kind: string }[];
}
