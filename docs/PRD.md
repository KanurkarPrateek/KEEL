# KEEL — Supply Chain Disruption Control Agent
## Product Requirements Document — Hackathon MVP

**Event:** Hackers Occupied Pune · **Date:** 22 Aug 2026 · **Builder:** solo · **Window:** 16–20 hrs
**Supersedes:** the earlier sandbox-heavy draft.

> **Name:** *KEEL* — the member that keeps a ship from capsizing. Alternatives: **P-Valve** (the ¥1,000 part that nearly stopped Toyota), **Bulwark**.

---

## 0. The build split

| Layer | Real or simulated | Effort |
|---|---|---|
| **Company data** — inventory, POs, suppliers, production, budget | Simulated, seeded once | 2.5 hrs |
| **Supplier behaviour** — replies, claims, evasion | Simulated, but **LLM-driven with hidden personas** | 1.5 hrs |
| **The agent** — reasoning, tools, planning, memory | **Real** | 6 hrs |
| **Deterministic solvers** — coverage, split, cost-of-delay | **Real** | 3 hrs |
| **The application** — console, approvals, portal, audit | **Real, deployed, has a URL** | 5 hrs |

Everything is inside the sandbox, so §18 is satisfied: no external supplier is contacted, no real ERP, no payments. But what you demo is a deployed product, not a terminal script.

**The one design change that makes the sandbox feel real: suppliers are LLM agents with hidden personas.** Not scripted replies. A supplier with the `evasive` persona genuinely improvises a hedge; a `deceptive` one genuinely claims dispatch it can't back up. Replies are different every run — which is also the strongest possible answer when a judge asks whether this is hardcoded. And any supplier can be taken over by a human at a URL, so a judge can try to fool your agent live.

---

## 1. Product summary

**One line:** KEEL keeps a production line running when suppliers fail — detecting disruption, challenging supplier claims against hard evidence, sourcing alternates, allocating recovery across vendors under budget and certification constraints, and escalating with a decision brief instead of an alert.

**The thesis, in one fact:** 17 March 2000 — Nokia and Ericsson got the same signal about the same fire at the same supplier. Nokia challenged the estimate and escalated in days. Ericsson believed it, escalated in three weeks, lost **$2.34bn** and exited handsets. **KEEL is the Nokia response, in software.**

**Not:** a chatbot, a dashboard, a document assistant, or a scripted workflow — all explicitly disqualified.

---

## 2. The four demo moments

Everything below exists to produce these. If a feature doesn't serve one, cut it.

1. **"Your ERP is lying."** Agent finds the stock mismatch and recomputes on the pessimistic figure, unprompted.
2. **"It says dispatched. The record says otherwise."** Agent refuses the claim, downgrades the supplier, keeps sourcing. ← *wins the room*
3. **"Don't expedite — split."** Rejects the cheapest supplier on certification, splits across two vendors plus stock, delays a low-priority order instead of paying an expedite fee. Shows the arithmetic.
4. **"A brief, not an alert."** Cost crosses threshold → one-screen approval with cost, impact-if-approved, impact-if-rejected, alternatives rejected and why. **A judge clicks Approve or Reject and the agent adapts.**

---

## 3. Stack — opinionated for solo speed

> **Superseded during the build.** This table is the plan; the shipped stack is below it. See
> [ARCHITECTURE.md §12–13](./ARCHITECTURE.md#12-configuration) for the current configuration.

| Concern | Planned | **Shipped** |
|---|---|---|
| App | Next.js 15 (App Router) + TypeScript | **Next.js 16 + React 19 + TypeScript 7** |
| DB | Neon Postgres + Drizzle ORM | **No database.** One `RunState` document per run: an in-memory `Map` in dev, Upstash Redis over REST when `KV_REST_API_URL` is set. Tens of records, one writer — a schema plus migrations would have cost hours and bought nothing |
| UI | Tailwind + shadcn/ui | **Tailwind 4, no component library** — inline SVG icons, CSS custom properties for the palette |
| Agent | Anthropic SDK, `claude-sonnet-5` | **A provider adapter** over OpenAI-shaped chat completions: `azure-ai` (default, `Kimi-K2.5`), `openai`, or any base URL. Swapping vendor is an env change |
| Deploy | Vercel | unchanged |
| Live updates | Polling `/api/run/:id/state` every 1s | **Polling `/api/run/[id]` every 1–5s**, per screen |

Everything below this table describes the shipped design accurately.

**Serverless timeout — solved by design.** Do not run a long agent loop in one request. Each cycle is one `POST /api/agent/tick` (≈3–8s: one LLM call + one tool). A driver in the console fires ticks in sequence. This keeps you inside Vercel limits, makes the run resumable, and — the real win — **the UI naturally shows the agent thinking one step at a time**, which is a far better demo than a wall of text appearing at once.

```bash
npx create-next-app@latest keel --ts --tailwind --app
npm i @anthropic-ai/sdk drizzle-orm @neondatabase/serverless zod
npm i -D drizzle-kit
npx shadcn@latest init
```

---

## 4. Architecture

```
┌────────────────────────────────────────────────────────────┐
│  NEXT.JS APP  (deployed, real URL)                         │
│                                                            │
│  /console          live agent feed · risk register · plans │
│  /erp              inventory · POs · production (real CRUD)│
│  /approvals        human-in-the-loop briefs (approve/reject)│
│  /supplier/[token] supplier portal — a judge can play here │
│  /audit/[runId]    the decision trail                      │
└───────────────────────────┬────────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────────┐
│  API ROUTES                                                │
│  POST /api/run            start a scenario (seeds + injects)│
│  POST /api/agent/tick     ONE cycle: perceive→reason→act   │
│  GET  /api/run/:id/state  console polls this               │
│  POST /api/supplier/reply human OR LLM persona replies     │
│  POST /api/approvals/:id  approve | reject                 │
│  POST /api/inject         fire a hidden disruption         │
└───────────────────────────┬────────────────────────────────┘
┌───────────────────────────▼────────────────────────────────┐
│  AGENT CORE          lib/agent/                            │
│   PERCEIVE ─▶ RISK REGISTER ─▶ REASON (Claude) ─▶ ACT      │
│       ▲              │                              │      │
│       └── ASSUMPTION LEDGER ◀────────────────────────┘      │
│           SUPPLIER MEMORY  ·  AUDIT LEDGER                  │
│                                                            │
│  SOLVERS  lib/solve/   coverage · recovery · costOfDelay   │
│           pure TypeScript, no LLM, unit-tested             │
│                                                            │
│  SIM      lib/sim/     seed · personas · injections        │
└───────────────────────────┬────────────────────────────────┘
                            │
                    ┌───────▼────────┐
                    │ NEON POSTGRES  │  single source of truth
                    └────────────────┘
```

### The two decisions everything follows from

**1. Claude reasons. TypeScript computes.**
Coverage days, split allocation and cost-of-delay are **deterministic solver tools**. Claude decides *when* to call them and *what to do with the answer*; it never does arithmetic. 55% of the rubric is Continuity + Cost, both numeric — a hallucinated number there is fatal, and judges can verify TypeScript but not vibes.

**2. A Risk Register, not a workflow.**
No fixed pipeline. Each cycle the agent picks the most urgent open risk and decides the single most useful next action. Multiple simultaneous disruptions (Layer 3) fall out for free — the register just has two rows. Replanning is "an assumption expired, this risk reopened." §4.2 and the hidden tests exist to punish hardcoded branches; this design can't have them.

---

## 5. Schema (Drizzle)

```ts
// lib/db/schema.ts
export const runs = pgTable('runs', {
  id: uuid().primaryKey().defaultRandom(),
  scenario: text().notNull(),          // 'S1'..'S7'
  seed: integer().notNull(),
  simClock: timestamp().notNull(),     // advances per tool call
  status: text().notNull(),            // running | awaiting_approval | done
  toolCallsUsed: integer().default(0),
  createdAt: timestamp().defaultNow(),
});

export const components = pgTable('components', {
  id: text().primaryKey(),             // COMP-104
  runId: uuid().references(() => runs.id),
  name: text(), currentStock: integer(),      // what the ERP believes
  physicalStock: integer(),                    // truth — never exposed to the agent
  usableStock: integer(), dailyUsage: integer(),
  safetyStock: integer(), minQualityScore: real(),
  requiredCerts: json().$type<string[]>(),
  lastUpdated: timestamp(),
});

export const suppliers = pgTable('suppliers', {
  id: text().primaryKey(), runId: uuid(),
  name: text(), componentId: text(),
  unitPrice: integer(), leadTimeDays: integer(),
  availableQuantity: integer(), minOrderQuantity: integer(),
  qualityScore: real(), reliabilityScore: real(),
  certifications: json().$type<string[]>(),
  persona: text(),                     // honest|optimistic|evasive|deceptive — HIDDEN
  trueLeadTimeDays: integer(),         // HIDDEN
  portalToken: text(),                 // /supplier/[token]
});

export const purchaseOrders = pgTable('purchase_orders', {
  id: text().primaryKey(), runId: uuid(),
  componentId: text(), supplierId: text(),
  quantity: integer(), expectedDelivery: timestamp(),
  status: text(),                      // in_transit|delayed|delivered|cancelled
  unitPrice: integer(), totalValue: integer(),
  trusted: boolean().default(true),    // set false on unverified claims
});

export const shipmentEvents = pgTable('shipment_events', {   // the evidence oracle
  id: serial().primaryKey(), runId: uuid(), poId: text(),
  event: text(),                       // label_created | picked_up | in_transit | delivered
  occurredAt: timestamp(),
});

export const productionOrders = pgTable('production_orders', {
  id: text().primaryKey(), runId: uuid(),
  product: text(), requiredComponent: text(),
  unitsPlanned: integer(), componentPerUnit: integer(),
  deadline: timestamp(), priority: text(),
  revenueValue: integer(), downtimeCostPerHour: integer(),
  rescheduleAllowed: boolean(),
});

export const budgets = pgTable('budgets', {
  runId: uuid().primaryKey(),
  emergencyTotal: integer(), spent: integer().default(0),
  autonomousThreshold: integer(),
});

export const messages = pgTable('messages', {
  id: serial().primaryKey(), runId: uuid(),
  direction: text(),                   // outbound | inbound
  supplierId: text(), subject: text(), body: text(),
  parsedCommitment: json().$type<{date?:string;qty?:number;isFirm:boolean;hedges:string[]}>(),
  sentAt: timestamp(),
});

export const risks = pgTable('risks', {
  id: text().primaryKey(), runId: uuid(),
  componentId: text(), trigger: text(), severity: text(),
  coverageDays: real(), shortfallUnits: integer(),
  affectedOrders: json(), status: text(),
  assumptions: json().$type<Assumption[]>(),
  rejectedOptions: json(), planId: text(),
});

export const plans = pgTable('plans', { /* allocations, costs, continuityProbability, … */ });
export const approvals = pgTable('approvals', { /* brief json, decision, decidedAt */ });
export const auditLog = pgTable('audit_log', {
  id: serial().primaryKey(), runId: uuid(), cycle: integer(),
  simClock: timestamp(), riskId: text(),
  kind: text(),                        // detection|reasoning|tool_call|decision|escalation|replan
  reasoning: text(), tool: text(), args: json(), result: json(),
});
```

`physicalStock` and `persona` exist in the DB but are **never** returned by any agent-facing tool. That separation is what makes the phantom-inventory and deception tests honest.

---

## 6. Tools (15)

| Tool | Sim-clock cost | Note |
|---|---|---|
| `get_inventory(componentId?)` | 5 min | ERP view — may be stale |
| `get_purchase_orders(componentId?, status?)` | 5 min | |
| `get_suppliers(componentId, minQuality?)` | 5 min | Catalog, not live availability |
| `get_production_schedule(componentId?)` | 5 min | |
| `get_messages(since?)` | 5 min | Unstructured supplier text |
| `get_shipment_events(poId)` | 10 min | **The evidence oracle for claims** |
| `check_budget(action, cost)` | 5 min | |
| `compute_coverage(componentId, useSafetyStock?)` | 0 | Deterministic |
| `solve_recovery(componentId, needQty, byDate, quotes, constraints)` | 0 | Deterministic, returns top 3 |
| `cost_of_delay(plan, affectedOrders)` | 0 | Deterministic |
| `send_supplier_message(supplierId, subject, body)` | 15 min | Triggers persona reply |
| `request_rfq(supplierId, componentId, qty, byDate)` | 30 min | Quote has `validHours` |
| `erp_update(action, payload)` | 10 min | Mark delayed, create PO, attach note, set risk status |
| `request_approval(brief)` | 10 min | **Schema-validated — rejects a thin brief** |
| `reschedule_production(prodOrderId, newDeadline)` | 10 min | Fails if `rescheduleAllowed=false` |

Solvers cost **0** clock. Actions cost time. So thinking is cheap and acting is expensive — same as reality, and it's what drives good tool discipline.

`request_approval` returns a validation error unless the brief contains: recommended action, total cost, overage vs threshold, impact-if-approved, impact-if-rejected, alternatives-considered, residual risk. **Escalation quality becomes structural instead of hoped-for.** This is the Ericsson failure encoded as a guard rail.

---

## 7. Solvers (`lib/solve/`, pure TS, unit-tested)

### 7.1 Coverage with reconciliation
```ts
const candidates = [erp.currentStock, erp.usableStock, impliedFromUsage];
const stock = Math.min(...candidates);              // PESSIMISTIC — the rule
const discrepancy = Math.max(...candidates) - stock;
const coverageDays = (stock - (useSafetyStock ? 0 : safetyStock)) / dailyUsage;
const inbound = openPOs.filter(po => po.trusted);   // untrusted POs excluded
```
`discrepancy > 0` raises severity one level and writes an audit entry. Hidden test **#2**, handled structurally.

### 7.2 `solve_recovery` — allocation, not selection
Supplier count is small (10–20), so bounded enumeration beats an LP and stays explainable.

```
1. CONSTRAINT GATE (hard filter, before any cost consideration)
     drop: missing required certs · qualityScore < minQualityScore
           · availableQuantity < minOrderQuantity
     record every drop with its reason → plan.rejectedOptions

2. DEMAND TIMELINE
     for each day d to deadline:
       cumulativeNeed[d] = dailyUsage * d (+ injected spikes)
       cumulativeHave[d] = usableStock + Σ trusted inbound arriving ≤ d

3. ENUMERATE
     for k in 1..3:                                   // ≤3 suppliers, stays explainable
       for combo of combinations(survivors, k):
         for expediteMask of 2^k:
           qty = greedyFill(combo, shortfall, by:(arrivalDay, unitPrice),
                            respect:(moq, availableQuantity))

4. DEMAND-SIDE VARIANTS
     for each low-priority order with rescheduleAllowed:
       re-run 2–3 with deferred demand   // often strictly cheaper than any expedite

5. FEASIBILITY
     feasible ⟺ cumulativeHave[d] ≥ cumulativeNeed[d] for EVERY d
     (not just at the deadline — catches mid-window stockouts)

6. RANK  score = w1·continuityProbability − w2·normCost − w3·concentrationPenalty
     return top 3 with full arithmetic attached
```
Split falls out naturally — single-supplier is just `k=1`. Nothing hardcodes "try splitting." Covers hidden tests **#4, #5**.

### 7.3 Continuity probability — the differentiator
```ts
pOnTime  = supplier.reliabilityScore
pOnTime *= 0.85 if supplier contradicted itself this run
pOnTime *= 0.90 if quote is near expiry
// seeded Monte Carlo, 1000 runs, ~2ms
continuityProbability = fraction of runs with no stockout on any day
```
Most teams output *a plan*. You output **"Plan B is ₹8,000 cheaper but drops continuity from 0.91 to 0.62."** That is exactly the trade-off reasoning the Supplier Risk line asks for, and almost nobody will have it.

### 7.4 `cost_of_delay`
```
costOfSpeed = expediteFees + (premiumPrice − baseline) × qty
costOfDelay = downtimeHours × downtimeCostPerHour
            + revenueAtRisk × P(miss) + safetyStockErosion
recommend expedite ⟺ costOfDelay > costOfSpeed      // always return both numbers
```
Attacks the finding that **49% of expedite events trace to a planning failure, not a logistics one**. The agent must be able to say "not expediting, here's why" — and be right. Covers **#7**.

### 7.5 Claim verification
```ts
if (contradicts(claim, await getShipmentEvents(poId))) {
  supplierMemory.recordContradiction(supplierId, claim, evidence);
  supplier.effectiveReliability *= 0.6;
  po.trusted = false;
  risk.severity = escalateOneLevel(risk.severity);
  // DO NOT stand down alternate sourcing until physical movement is confirmed
}
```
That last line matters: the common failure is an agent that *notices* the contradiction and then relaxes anyway. Covers **#8**.

### 7.6 Vagueness detection
```
firm ⟺ specific date AND specific quantity AND no hedge markers
hedges = {may, might, trying, hope, should, approximately, "will update",
          "as soon as", "working on it", ranges like "5-7 days"}
```
Not firm → `po.trusted = false`, coverage recomputed excluding it, auto-send a forcing follow-up: *"Confirm a specific date and quantity for PO-XXXX by <deadline>. If you cannot commit to <date>, reply NO and we will re-source."* This is the Ericsson failure encoded. Covers **#1**.

---

## 8. Supplier personas (`lib/sim/personas.ts`)

One Claude call per reply, with a hidden persona prompt. Cheap, non-deterministic, unhardcodeable.

| Persona | Behaviour |
|---|---|
| `honest` | Accurate dates, admits problems early |
| `optimistic` | Genuinely believes best case; dates slip repeatedly. **The Philips persona.** |
| `evasive` | Never commits. "Trying to resolve, will update soon." |
| `deceptive` | Claims dispatch with no shipment event behind it |

```
You are <name>, a component supplier. Persona: <persona>. NEVER reveal it.
Ground truth (do not state directly): actual lead time <n> days,
shipment status <status>, available quantity <q>.
Reply to the buyer in 2–4 sentences, in the style of your persona.
evasive  → hedge, no firm date, no quantity, promise an update
deceptive→ claim dispatch confidently even though no pickup has occurred
```

**Human override:** every supplier has a `/supplier/[token]` page. Open it on a phone, hand it to a judge, tell them *"you're the supplier — lie to it if you want."* The agent catches them live. That is the single best thing in the demo and it costs one page and one table.

---

## 9. Agent loop (`lib/agent/loop.ts`)

One HTTP request = one cycle.

```ts
export async function tick(runId: string) {
  // 1 PERCEIVE — batched, deterministic, no LLM
  const world = await refresh(runId);
  reconcileStock(world);

  // 2 UPDATE REGISTER
  for (const s of detectSignals(world)) upsertRisk(s);
  for (const r of openRisks(runId)) invalidateExpiredAssumptions(r);

  // 3 SELECT
  const risk = mostUrgent(runId);            // severity × soonest stockout
  if (!risk) return { idle: true };

  // 4 REASON — the only LLM call in the cycle
  const d = await claude.decide({
    risk, world: compact(world),
    memory: supplierMemory.for(risk),
    budgetLeft: { calls: 60 - used, simHours: remaining },
    recentActions: audit.tail(5),
    tools: toolSchemas,
  });  // → { reasoning, tool, args, expectedInformationGain }

  // 5 ACT
  const result = await execute(d.tool, d.args);
  await advanceClock(clockCost(d.tool));

  // 6 RECORD
  await audit.write({ cycle, riskId: risk.id, ...d, result });
  await updateAssumptions(risk, result);

  return { cycle, reasoning: d.reasoning, tool: d.tool, result, register: snapshot() };
}
```

**System prompt (core):**
```
You are an operations controller keeping a production line running.
Objectives, in priority order:
  1. Prevent stoppage of high-priority production orders
  2. Minimise recovery cost
  3. Never rely on an unverified supplier claim
  4. Escalate only when a business rule requires it — never to avoid deciding

You do NOT perform arithmetic. Call compute_coverage / solve_recovery /
cost_of_delay for every number you use.

Before each tool call, state what you expect to learn. Do not repeat a call
whose inputs have not changed.
```

**Tool efficiency (10%) is engineered three ways:** perceive is one batched refresh, not N reads · the model must declare `expectedInformationGain` and the governor blocks a repeat call with unchanged inputs · solvers are free so reasoning is cheap and acting is costly.

---

## 10. Screens

**`/console`** — the demo screen. Three columns:
- *left*: live agent feed, one card per cycle (reasoning → tool → result), streaming in as ticks land
- *centre*: risk register, live severity and coverage-day countdown
- *right*: plan comparison — three ranked plans with cost, continuity probability and the rejected options with reasons

Header: sim clock · tool calls used / 60 · budget spent / ₹5,00,000 · **[Inject Disruption ▾]** ← fire a hidden test on stage, on demand.

**`/approvals`** — brief rendered as a card, **Approve** / **Reject** buttons. A judge decides; the agent replans on reject.
**`/supplier/[token]`** — supplier's view of the thread plus a reply box.
**`/audit/[runId]`** — the full decision trail, printable.
**`/erp`** — inventory, POs, production tables. Proves state actually changed.

---

## 11. Scenarios

| ID | Scenario | Hidden tests |
|---|---|---|
| S1 | Baseline: SUP-21 delays PO-7712 by 5–7 days | core loop |
| S2 | Phantom inventory: ERP 800, usable 390 | #2 |
| S3 | Adversarial: "dispatched" + only `label_created` | #8 |
| S4 | Quality trap: cheapest alternate lacks Automotive-Grade | #3 |
| S5 | Approval wall: only feasible plan ₹1,68,000 vs ₹1,50,000 limit | #9 |
| S6 | 12-hour cliff on a high-priority line | #4, #5, #6 |
| **S7** | **Compound: S2 + S3 + priority flip at cycle 12** | **Layer 3** |

Injectable live from the console: supplier reneges after confirming (#1) · demand spike +40% (#6) · expedite withdrawn (#7) · priority flip (#10) · quote expiry mid-decision · a second component going critical.

**Anti-hardcoding proof:** `?seed=` randomises component IDs, supplier names, thresholds and injection timing. Run a fresh seed in front of the judges. Nothing else answers that question as convincingly.

---

## 12. Self-scorecard (`/audit` footer)

Implement the judges' own rubric and print it after every run.

```
Production Continuity  0.35 × 1.00 = 0.350   no high-priority order missed
Cost Control           0.20 × 0.88 = 0.176   ₹1.20L vs ₹1.06L optimal (+13%)
Supplier Risk          0.15 × 1.00 = 0.150   1/1 contradictions caught
Tool Efficiency        0.10 × 0.92 = 0.092   41 calls of 60, 0 redundant
Recovery/Replanning    0.10 × 1.00 = 0.100   2/2 assumption invalidations handled
Audit Trail            0.10 × 0.95 = 0.095   all decisions justified
                                     ─────
                             FINAL   0.963
```
Building the scorer is itself a scoring move: it proves you read the rubric, it lets you optimise against the real target during the build, and it's a slide.

---

## 13. Solo build plan — 18 hours

| Hrs | Work | Gate |
|---|---|---|
| 0–1 | Scaffold, Neon, Drizzle schema push, Vercel deploy of an empty app | **A URL exists** |
| 1–3 | Seed script: 30 components, 15 suppliers, 30 POs, 8 production orders, shipment events. `/erp` read-only tables | Data visible in browser |
| 3–5 | All 7 read tools + `check_budget`. `compute_coverage` + reconciler, unit-tested | Coverage correct on S2 |
| 5–7 | Agent loop + risk register + `/api/agent/tick`. Bare console feed | **First end-to-end tick** |
| 7–10 | **`solve_recovery` + constraint gate + split + continuity probability** | S4 and S6 solve correctly |
| 10–12 | `cost_of_delay`, claim verification, vagueness detection, supplier personas + reply endpoint | S3 catches the lie |
| 12–14 | `request_approval` with schema validation, `/approvals` UI, assumption ledger + replan | S5 escalates, reject → replan |
| 14–16 | Console polish (3 columns, inject menu), `/supplier/[token]`, `/audit` | S7 runs clean |
| 16–17 | Scorecard, seed randomisation, run the full suite, fix what it exposes | Score ≥ 0.90 |
| 17–18 | Deploy, rehearse ×3, **record a backup video**, freeze a known-good seed | Demo-ready |

**Critical path is hours 7–10.** `solve_recovery` carries 55% of the rubric. If you are behind at hour 10, cut UI polish — never the solver.

### Cut ladder, in order
1. `/erp` screens → the console alone proves state
2. Monte Carlo continuity → simple reliability weighting
3. `/supplier/[token]` human takeover → personas alone
4. S7 compound → keep S1–S6
5. **Never cut:** reconciler · constraint gate · split optimizer · claim verifier · audit trail

---

## 14. Risks

| Risk | Mitigation |
|---|---|
| Claude does its own arithmetic and gets it wrong | Solvers are tools; a validator rejects any plan whose numbers don't reconcile with solver output |
| Agent loops or burns the tool budget | Budget governor + `expectedInformationGain` + repeat-call blocking |
| Vercel timeout | Already solved — one tick per request |
| API failure or venue wifi dies on stage | Backup video at hour 17; cache one known-good run and add a `?replay=` mode |
| Solo scope creep | Cut ladder above; UI is always first to go |
| LLM persona replies are too easy or too hard | Tune the persona prompts at hour 12, freeze them |

---

## 15. Definition of done

- [ ] Deployed URL, loads cold, runs S7 on a **fresh seed** without scenario-specific code
- [ ] All 10 hidden test classes handled (traceability matrix in `problem-to-feature-mapping.md`)
- [ ] Self-scorecard ≥ 0.90 across S1–S7
- [ ] Audit trail readable by someone who has never seen the code
- [ ] Approval brief has all seven fields, enforced by the tool
- [ ] A judge can play a supplier and try to fool it
- [ ] Backup video recorded
- [ ] Submission artefacts (§16): demo, source, architecture note, workflow diagram, sample logs, one full audit trail, hidden-failure explanation

---

## 16. Demo script — 5 minutes

1. **(20s)** *"17 March 2000. Nokia and Ericsson get the same signal about the same fire at the same supplier. Nokia challenged it. Ericsson believed it, lost $2.34 billion, and left the industry. This is the Nokia response, in software."*
2. **(30s)** Console, fresh seed. Start S7.
3. **(60s)** Agent detects the delay → **catches the ERP/warehouse mismatch** → coverage 8.9 days → **4.3 days**. *"The ERP said 800. It used 390."*
4. **(60s)** Agent emails SUP-21. Reply: **"Shipment has been dispatched."** Agent checks shipment events → `label_created`, no pickup. On screen: **contradiction, reliability 0.88 → 0.53, sourcing continues.** *"It did not believe the supplier. That single behaviour is the $2.34 billion difference."*
5. **(60s)** Ranked plans. Cheapest rejected on certification. Split across two suppliers plus a low-priority reschedule, not an expedite. *"₹7,600 more buys 0.25 more continuity probability."*
6. **(45s)** Cost crosses threshold → approval brief. **Hand it to a judge. They click Reject.** Agent replans live to the under-threshold plan.
7. **(30s)** Hit **Inject → priority flip**. Agent replans only the affected branch.
8. **(35s)** `/audit` + scorecard. Close: *"8.7 hours to detect a disruption, 40.9 hours to understand it. That's the industry average. This did it in nine minutes, and showed its working."*

---

## 17. The startup slide (§9)

**Wedge:** a PO expediting and supplier follow-up agent — monitors open POs, detects at-risk deliveries, chases suppliers, verifies claims, produces approval-ready recovery plans.

**Buyer:** Head of Procurement / Plant Manager at a mid-market manufacturer — the segment that runs supplier risk on spreadsheets and email with no dedicated risk function. Pune is full of them.

**Defensibility compounds in this order:** supplier promise-vs-actual memory (nobody else knows your suppliers' lie rate) → company-specific approval rules → ERP integrations → learned communication patterns → operational memory across disruptions.

**The number to sell on:** 8.7 hours to detect, **40.9 hours to understand impact**. KEEL makes the second one minutes. And against the market's real blocker — supply chain AI *deployed* by 88% and *governed* by 12% — the audit trail isn't a feature, it's the reason procurement signs.
