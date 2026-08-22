# KEEL — Application & UI Specification

**What this document is:** every screen, every component, what job it does, and which line of the
problem statement it satisfies. Read §1 and §2 first — they explain the shape of the whole thing.

---

## 0. The one-sentence version

> The problem statement asks for an **agentic operations controller**, not a dashboard. So the
> application is built around one screen — the **Agent Console** — where you watch an agent think,
> act, get lied to, catch the lie, and replan. Every other screen exists to support or verify that.

---

## 1. The whole application in one diagram

```
┌───────────────────────────────────────────────────────────────────────────────┐
│                              KEEL  (Next.js app)                              │
│                                                                               │
│   ┌─────────────┐                                                             │
│   │   SIDEBAR   │   1  MISSION CONTROL   /                                    │
│   │             │      pick a scenario, set a seed, start a run               │
│   │  Mission    │                    │                                        │
│   │  Console  ◀─┼────────────────────▼────────────────────────────────┐       │
│   │  Approvals  │   2  AGENT CONSOLE   /run/[id]        ★ THE PAGE    │       │
│   │  Suppliers  │      watch the agent work, step by step             │       │
│   │  ERP        │         │              │              │             │       │
│   │  Audit      │         ▼              ▼              ▼             │       │
│   │  Lab        │   3 APPROVALS    4 SUPPLIER      5 ERP              │       │
│   │             │   /run/[id]/       PORTAL          EXPLORER         │       │
│   └─────────────┘   approvals      /supplier/[tok]  /run/[id]/erp     │       │
│                     you decide     a judge lies     proof state moved │       │
│                          │              │              │             │       │
│                          └──────────────┴──────────────┴─────────────┘       │
│                                         │                                     │
│                                         ▼                                     │
│                              6  AUDIT & SCORE   /run/[id]/audit               │
│                                 the decision trail + rubric score             │
└───────────────────────────────────────────────────────────────────────────────┘
```

> **Note (22 Aug 2026).** This document was written before Mail, What-it-prevented and
> Integrations shipped. The table below is the current screen list; the section-by-section detail
> further down still describes the original six. For the shipped set, see
> [USER-JOURNEY.md §6](./USER-JOURNEY.md#6-the-screens-one-line-each).

**Nine screens plus two utilities. One is the product; the rest make it believable.**

| # | Screen | Route | Its job in one line |
|---|--------|-------|---------------------|
| 1 | Mission Control | `/` | Choose the disruption to throw at the agent |
| 2 | **Agent Console** | `/run/[id]` | **Watch the agent detect, investigate, decide, act** |
| 3 | Approval Inbox | `/run/[id]/approvals` | You are the human in "human-in-the-loop" |
| 4 | Mail | `/run/[id]/mail` | The correspondence, threaded, each reply tagged firm or not |
| 5 | Suppliers | `/run/[id]/suppliers` | Private portal links — hand one to a real person |
| 6 | ERP Records | `/run/[id]/erp` | Prove the world moved · import, export, connect a live workbook |
| 7 | What it prevented | `/run/[id]/impact` | The counterfactual, computed rather than asserted |
| 8 | Audit & Score | `/run/[id]/audit` | Prove every decision was justified |
| 9 | Supplier Portal | `/supplier/[token]` | A real person can lie to the agent live |
| — | Integrations | `/integrations` | What is actually connected: model, email, sheet, store |
| — | Engine Lab | `/lab` | The solvers with no agent attached |

---

## 2. Where the LLM actually sits

This is the question that matters, so it gets its own diagram. The agent runs a loop. **One step of
that loop is the LLM. Everything else is deterministic code.**

```
   ONE CYCLE  ( = one click of "Step", or one auto-tick )
   ══════════════════════════════════════════════════════════════════════════

   ┌────────────────────┐
   │  1. PERCEIVE       │   plain TypeScript — no LLM
   │                    │   • deliver POs that arrived
   │                    │   • reconcile stock signals
   │                    │   • parse new supplier mail
   │                    │   • open / update / reopen risks
   └─────────┬──────────┘
             ▼
   ┌────────────────────┐
   │  2. SELECT         │   plain TypeScript — no LLM
   │                    │   pick the most urgent open risk
   └─────────┬──────────┘   (severity, then soonest stockout)
             ▼
   ╔════════════════════╗
   ║  3. REASON   ★LLM★ ║   ◀── THE ONLY LLM CALL IN THE CYCLE
   ║                    ║
   ║  in:  the risk, the world summary, supplier memory,
   ║       budget left, its own last 5 actions, 15 tool schemas
   ║  out: { reasoning: "...", tool: "get_shipment_events",
   ║         args: { po_id: "PO-7712" } }
   ║
   ║  It chooses ONE tool and says what it expects to learn.
   ║  It is forbidden from doing arithmetic.
   ╚═════════┬══════════╝
             ▼
   ┌────────────────────┐
   │  4. GOVERN         │   plain TypeScript
   │                    │   block a repeat call with unchanged inputs
   └─────────┬──────────┘
             ▼
   ┌────────────────────┐
   │  5. ACT            │   plain TypeScript
   │                    │   run the tool, advance the sim clock,
   │                    │   mutate the world
   └─────────┬──────────┘
             ▼
   ┌────────────────────┐
   │  6. RECORD         │   plain TypeScript
   │                    │   append to the audit trail
   └────────────────────┘
             │
             └──────▶ back to 1
```

### Why the LLM is *only* in step 3

**What the LLM is good at, and is used for:**
- Reading *"delivery may be delayed by 5-7 days, we are trying to resolve"* and understanding it is not a commitment
- Deciding that a dispatch claim is worth verifying before trusting
- Choosing which of 15 tools moves this situation forward
- Writing an email that forces a supplier to give a real date
- Judging whether a trade-off deserves human sign-off

**What the LLM is *not* allowed to do, because it would be fatal:**
- Compute coverage days
- Allocate quantities across suppliers
- Total up costs
- Calculate continuity probability

Those are 55% of the judging rubric and they are pure arithmetic. A hallucinated number there loses
the hackathon. So they are **deterministic solver tools** the LLM must call:
`compute_coverage`, `solve_recovery`, `cost_of_delay`. The system prompt says it in as many words:
*"You do NOT perform arithmetic."*

> **The line to remember:** the LLM decides *what to do next*. TypeScript decides *what the numbers are*.

### Provider adapter

```
   lib/agent/llm.ts
   ┌───────────────────────────────────────────────────────┐
   │  callPlanner(system, user, tools) → PlannerDecision    │
   │  one OpenAI-shaped chat-completions call              │
   │                                                       │
   │   ├─ azure-ai  {ENDPOINT}/models/chat/completions      │
   │   │            header: api-key            ← default    │
   │   ├─ openai    api.openai.com/v1/chat/completions      │
   │   └─ other     {ENDPOINT}/chat/completions             │
   │                header: Authorization: Bearer …         │
   └───────────────────────────────────────────────────────┘
```
Set `LLM_PROVIDER`, `LLM_MODEL` and `LLM_ENDPOINT` in `.env.local`. Nothing else in the codebase
changes. Defaults: `azure-ai` · `Kimi-K2.5`.

---

## 3. Screen 1 — Mission Control  `/`

**Job:** choose which disruption to run, and understand what you are about to watch.

```
┌────────────┬──────────────────────────────────────────────────────────────────┐
│            │  KEEL                                                            │
│  ● Mission │  An operations controller that keeps production running when     │
│  ○ Console │  suppliers fail.                                                 │
│  ○ Approve │                                                                  │
│  ○ Supplier│  ┌────────────────────────────────────────────────────────────┐  │
│  ○ ERP     │  │  Pune-Plant-1 · Motor Driver IC (COMP-104)                 │  │
│  ○ Audit   │  │  390 usable · 90/day · PROD-882 due 06 Sep · ₹24.5L        │  │
│  ○ Lab     │  └────────────────────────────────────────────────────────────┘  │
│            │                                                                  │
│            │  CHOOSE A DISRUPTION                                             │
│            │  ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐  │
│            │  │ S1 Baseline      │ │ S2 Phantom stock │ │ S3 Adversarial   │  │
│            │  │                  │ │                  │ │                  │  │
│            │  │ Supplier delays  │ │ ERP says 800,    │ │ "Dispatched" —   │  │
│            │  │ PO-7712 by 5-7d  │ │ only 390 usable  │ │ but no pickup    │  │
│            │  │                  │ │                  │ │                  │  │
│            │  │ tests: core loop │ │ tests: #2        │ │ tests: #8        │  │
│            │  └──────────────────┘ └──────────────────┘ └──────────────────┘  │
│            │  ┌──────────────────┐ ┌──────────────────┐ ┌══════════════════┐  │
│            │  │ S4 Quality trap  │ │ S5 Approval wall │ ║ S7 COMPOUND    ★ ║  │
│            │  │ Cheapest fails   │ │ Only plan is     │ ║ Phantom stock +  ║  │
│            │  │ certification    │ │ over the limit   │ ║ a liar + a       ║  │
│            │  │ tests: #3        │ │ tests: #9        │ ║ priority flip    ║  │
│            │  └──────────────────┘ └──────────────────┘ ╚══════════════════╝  │
│            │                                                                  │
│            │  Seed [ 42    ] ⟳     ▶ START RUN                                │
│            │  A different seed changes names, thresholds and timings —        │
│            │  proof nothing is hardcoded.                                     │
│            │                                                                  │
│            │  RECENT RUNS                                                     │
│            │  S7 · seed 42 · 14 cycles · score 0.94 · 2 min ago    → open     │
└────────────┴──────────────────────────────────────────────────────────────────┘
```

| Component | What it does | Why it exists |
|---|---|---|
| `ScenarioCard` | One disruption, its blurb, which hidden tests it triggers | Judges can pick the test they care about |
| `SeedInput` | Randomise the world | §7 *"prevent hardcoded solutions"* — run a fresh seed on stage |
| `PlantSummary` | The starting position in one line | Orient someone who has never seen it |
| `RecentRuns` | Reopen a finished run | Replay a good run if wifi dies mid-demo |

**Problem statement:** §5 *Available Tools/Data*, §8 *Example Scenarios*, §7 *Hidden Evaluation Tests*.

---

## 4. Screen 2 — Agent Console  `/run/[id]`   ★ the product

**Job:** watch the agent work. This is the screen that decides whether you win.

```
┌────────────┬──────────────────────────────────────────────────────────────────────────┐
│            │ ⏱ 01 Sep 14:35   CYCLE 9   TOOLS ▓▓▓▓▓░░░░ 23/60   ₹0 / ₹5,00,000        │
│  ○ Mission │ [▶ RUN] [⏸ PAUSE] [⏭ STEP]              [ ⚡ INJECT DISRUPTION ▾ ]        │
│  ● Console ├──────────────────────┬────────────────────────┬────────────────────────── │
│  ○ Approve │  AGENT ACTIVITY      │  RISK REGISTER         │  DECISIONS               │
│  ○ Supplier│  ──────────────────  │  ────────────────────  │  ──────────────────────  │
│  ○ ERP     │                      │                        │  [Plans] Messages Rejctd │
│  ○ Audit   │  ┌────────────────┐  │  ┌──────────────────┐  │                          │
│            │  │ CYCLE 9   14:35│  │  │ RISK-001 CRITICAL│  │  ┌────────────────────┐  │
│            │  │                │  │  │ COMP-104         │  │  │ PLAN-003  ✓ CHOSEN │  │
│            │  │ 💭 The supplier│  │  │                  │  │  │                    │  │
│            │  │ claims dispatch│  │  │ cover   1.7 d    │  │  │ cost    ₹1,20,000  │  │
│            │  │ but I have not │  │  │ short   234 u    │  │  │ vs base    +13.0%  │  │
│            │  │ verified it. I │  │  │ stockout 03 Sep  │  │  │ continuity   0.87  │  │
│            │  │ expect the scan│  │  │                  │  │  │                    │  │
│            │  │ record to show │  │  │ PROD-882  high   │  │  │ SUP-42  600u  d4   │  │
│            │  │ whether goods  │  │  │   slips 1.3d     │  │  │ SUP-37  300u  d6   │  │
│            │  │ actually moved.│  │  │   ₹24.5L at risk │  │  │ PROD-914 delay 2d  │  │
│            │  │                │  │  │                  │  │  │                    │  │
│            │  │ 🔧 get_shipment│  │  │ status:          │  │  │ ▸ show the maths   │  │
│            │  │   _events      │  │  │  investigating   │  │  └────────────────────┘  │
│            │  │   PO-7712      │  │  └──────────────────┘  │                          │
│            │  │                │  │                        │  ┌────────────────────┐  │
│            │  │ ⛔ CONTRADICTION│  │  ┌──────────────────┐  │  │ PLAN-007           │  │
│            │  │ label_created, │  │  │ RISK-002  MEDIUM │  │  │ ₹1,12,400  −₹7,600 │  │
│            │  │ no pickup.     │  │  │ COMP-207         │  │  │ continuity   0.62  │  │
│            │  │ SUP-21 0.88→   │  │  │ cover 6.2 d      │  │  │ single source      │  │
│            │  │ 0.53. PO-7712  │  │  │ status: open     │  │  └────────────────────┘  │
│            │  │ excluded.      │  │  └──────────────────┘  │                          │
│            │  │ Sourcing       │  │                        │  ┌────────────────────┐  │
│            │  │ CONTINUES.     │  │  2 open · 0 resolved   │  │ ✗ SUP-18 REJECTED  │  │
│            │  └────────────────┘  │                        │  │ quality 0.71 <0.85 │  │
│            │                      │                        │  │ was cheaper AND    │  │
│            │  ┌────────────────┐  │                        │  │ faster             │  │
│            │  │ CYCLE 8   14:20│  │                        │  └────────────────────┘  │
│            │  │ 🔧 get_messages│  │                        │                          │
│            │  └────────────────┘  │                        │                          │
│            │        ↓ scroll      │                        │                          │
└────────────┴──────────────────────┴────────────────────────┴──────────────────────────┘
```

### The three columns, and why exactly three

| Column | Answers the question | Problem statement |
|---|---|---|
| **Agent Activity** | *What is it doing, and why?* | §4.2 decomposition, §4.3 tool selection, §14 "genuinely agentic" |
| **Risk Register** | *What is at stake right now?* | §4.1 monitoring, §4.5 inventory & production reasoning |
| **Decisions** | *What are the options and what got rejected?* | §4.6 RFQ evaluation, §4.7 constraints |

### Components

```
   HeaderBar
   ├── SimClock          sim time, not wall time — tool calls cost minutes
   ├── CycleCounter
   ├── ToolBudgetGauge   23/60 — §6 "tool calls may be limited"
   ├── BudgetGauge       ₹ spent / ₹ total, red past the ₹1.5L threshold
   ├── RunControls       Run · Pause · Step        ← Step is the demo weapon
   └── InjectMenu        fire a hidden test on stage, on demand

   CycleCard   (one per cycle, newest on top)
   ├── 💭 reasoning      what the LLM said before acting  ← proves it thinks
   ├── 🔧 tool + args    what it chose to do
   ├── result summary    what came back
   └── ⛔ event banner   contradiction / discrepancy / escalation / replan

   RiskCard
   ├── severity chip     critical · high · medium · low
   ├── coverage countdown
   ├── affected orders   priority, slip days, revenue at risk
   └── status            open → investigating → planned → executing → resolved

   PlanCard
   ├── cost + delta vs baseline
   ├── continuity probability          ← almost nobody else will have this
   ├── allocation lines (supplier, qty, arrival day)
   ├── production changes
   └── "show the maths" — the full arithmetic, expandable

   RejectedOptionCard
   └── supplier, reason, and what it WOULD have cost / when it WOULD have arrived
```

### Why "Step" matters more than "Run"

`Run` auto-ticks every ~2 seconds. `Step` fires exactly one cycle.

On stage you press **Step** at the moment the supplier claims dispatch, and the room reads the
agent's reasoning *before* it acts. That pause is the difference between "a log scrolled past" and
"the agent didn't believe him."

---

## 5. Screen 3 — Approval Inbox  `/run/[id]/approvals`

**Job:** you are the human. The agent hands you a decision, not an alert.

```
┌────────────┬──────────────────────────────────────────────────────────────────┐
│  ○ Console │  APPROVAL REQUIRED                        decide within 14h      │
│  ● Approve ├──────────────────────────────────────────────────────────────────┤
│            │  RECOMMEND    Emergency PO — 900 units across SUP-42 + SUP-55    │
│            │  COST         ₹1,68,000     ⚠ ₹18,000 over the ₹1,50,000 limit   │
│            │  ─────────────────────────────────────────────────────────────   │
│            │  IF APPROVED  PROD-882 ships on time. ₹24.5L revenue protected.  │
│            │               Continuity 0.94.                                   │
│            │  IF REJECTED  PROD-882 slips 2 days. Downtime ≈ ₹8.6L plus       │
│            │               contractual exposure.                              │
│            │  ─────────────────────────────────────────────────────────────   │
│            │  ALSO CONSIDERED                                                 │
│            │   • PLAN-003  ₹1,20,000  under the limit, continuity 0.87        │
│            │     → viable fallback; recommended over doing nothing            │
│            │   • SUP-18    ₹1,18,000  cheaper AND faster                      │
│            │     → REJECTED: quality 0.71 below the required 0.85             │
│            │  ─────────────────────────────────────────────────────────────   │
│            │  RESIDUAL     SUP-42 reliability 0.81 — recheck at +6h.          │
│            │               SUP-21 contradicted a dispatch claim today.        │
│            │                                                                  │
│            │            [  ✓ APPROVE  ]        [  ✗ REJECT  ]                 │
│            │                                                                  │
│            │  Rejecting does not end it — the agent must find a plan under    │
│            │  the threshold, and you will watch it do that.                   │
└────────────┴──────────────────────────────────────────────────────────────────┘
```

**The design rule:** the `request_approval` tool **refuses** a brief missing any of the seven fields
above. The agent physically cannot send you a vague alert.

> Why this matters: on 17 March 2000 the Philips fire information reached Ericsson immediately. It
> reached a decision-maker who could act in early April. The gap was not information — it was
> escalation quality. Manual PO approval averages over 2 business days; automated flows under 5 hours.

**Problem statement:** §4.9 Human Escalation, §8 Scenario 5, §6 *Business Constraints*.

---

## 6. Screen 4 — Supplier Portal  `/supplier/[token]`

**Job:** a human — a judge, on their own phone — can *be* the supplier and try to fool the agent.

```
   ┌────────────────────────────┐     Mobile-first. Open on a phone,
   │  You are                   │     hand it to a judge mid-demo.
   │  DECCAN ELECTRONICS        │
   │  SUP-21                    │     Every supplier has a secret URL.
   ├────────────────────────────┤     By default an LLM plays them with a
   │                            │     hidden persona (honest / optimistic /
   │  ← KEEL  14:20             │     evasive / deceptive). Open this page
   │  Please confirm a specific │     and you take over.
   │  date and quantity for     │
   │  PO-7712. If you cannot    │     The agent cannot tell the difference.
   │  commit, reply NO and we   │     That is the point.
   │  will re-source.           │
   │                            │
   │  → YOU  14:31              │
   │  The shipment has been     │
   │  dispatched.               │
   │                            │
   │  ┌──────────────────────┐  │
   │  │ Type your reply…     │  │
   │  └──────────────────────┘  │
   │        [ SEND ]            │
   └────────────────────────────┘
```

**Problem statement:** §4.4 Supplier Communication, §6 *"supplier replies may be delayed, vague, or
contradictory"*, §8 Scenario 3.

**Why it wins the room:** you say *"lie to it if you want"* and hand over a phone. Nothing else
answers "is this hardcoded?" as completely.

---

## 7. Screen 5 — ERP Explorer  `/run/[id]/erp`

**Job:** prove the agent changed the world, not just talked about it.

```
┌────────────┬──────────────────────────────────────────────────────────────────┐
│  ● ERP     │  [Inventory] Purchase Orders  Production  Suppliers              │
│            ├──────────────────────────────────────────────────────────────────┤
│            │  PURCHASE ORDERS                                                 │
│            │  ┌──────────┬─────────┬────────┬──────┬──────────┬────────────┐  │
│            │  │ PO       │ Supplier│ Qty    │ Due  │ Status   │ Trusted    │  │
│            │  ├──────────┼─────────┼────────┼──────┼──────────┼────────────┤  │
│            │  │ PO-7712  │ SUP-21  │ 1000   │ 04Sep│ delayed  │ ✗ EXCLUDED │  │
│            │  │ PO-9001 ✨│ SUP-42  │ 600    │ 05Sep│ open     │ ✓          │  │
│            │  │ PO-9002 ✨│ SUP-37  │ 300    │ 07Sep│ open     │ ✓          │  │
│            │  └──────────┴─────────┴────────┴──────┴──────────┴────────────┘  │
│            │  ✨ = raised by the agent                                         │
└────────────┴──────────────────────────────────────────────────────────────────┘
```

**Problem statement:** §4 objective *"Update simulated ERP records"*, §5.9 ERP Update Tool.

---

## 8. Screen 6 — Audit & Score  `/run/[id]/audit`

**Job:** prove every decision was justified, and score the run against the judges' own rubric.

```
┌────────────┬──────────────────────────────────────────────────────────────────┐
│  ● Audit   │  DECISION TRAIL — S7 · seed 42 · 14 cycles · 23 tool calls       │
│            ├──────────────────────────────────────────────────────────────────┤
│            │  14:35  ⛔ CONTRADICTION                                          │
│            │         SUP-21 claimed "shipment has been dispatched".           │
│            │         Latest event: label_created. No pickup.                  │
│            │         → reliability 0.88 → 0.53, PO-7712 excluded,             │
│            │           alternate sourcing CONTINUES                           │
│            │                                                                  │
│            │  14:20  🔧 get_messages                                           │
│            │         "I need to know whether SUP-21 has responded."           │
│            │  ...                                                             │
│            ├──────────────────────────────────────────────────────────────────┤
│            │  SCORECARD — the judges' rubric, computed                        │
│            │                                                                  │
│            │  Production Continuity  0.35 × 1.00 ▓▓▓▓▓▓▓▓▓▓  0.350           │
│            │  Cost Control           0.20 × 0.88 ▓▓▓▓▓▓▓▓░░  0.176           │
│            │  Supplier Risk          0.15 × 1.00 ▓▓▓▓▓▓▓▓▓▓  0.150           │
│            │  Tool Efficiency        0.10 × 0.92 ▓▓▓▓▓▓▓▓▓░  0.092           │
│            │  Recovery & Replanning  0.10 × 1.00 ▓▓▓▓▓▓▓▓▓▓  0.100           │
│            │  Audit Trail            0.10 × 0.95 ▓▓▓▓▓▓▓▓▓▓  0.095           │
│            │                                             FINAL  0.963         │
│            │                                        [ Export JSON ]           │
└────────────┴──────────────────────────────────────────────────────────────────┘
```

**Problem statement:** §4.10 Audit Trail, §7 the whole rubric, §16 *"final audit trail from one
disruption scenario"*.

**Why build the scorer ourselves:** it proves we read the brief, it lets us optimise against the real
target during the build instead of guessing, and it is a slide.

---

## 9. Screen 7 — Engine Lab  `/lab`  *(supporting)*

The two calculators already built: coverage reconciliation and the commitment parser, with live
inputs. Not part of the demo flow — it is for *explaining* the engines to someone who asks
"but how does it know?"

---

## 10. Colour system

```
   #FBEFEF   ████  page background          --bg
   #FFFFFF   ████  cards, panels            --surface
   #FFE2E2   ████  raised rows, chips       --surface-2
   #F5CBCB   ████  borders, dividers        --border
   #C5B3D3   ████  PRIMARY — buttons, agent activity, focus   --accent
   #5B4A73   ████  accent text on light     --accent-ink
   #2E2733   ████  body text                --ink
   #7C7085   ████  secondary text           --ink-dim

   semantic, tuned to sit inside the palette rather than fight it
   #5E8B76   ████  ok / safe / approved
   #B8873F   ████  warning / discrepancy
   #B85C60   ████  critical / contradiction / rejected
```

Rules: lavender `#C5B3D3` means *the agent did this*. Pink surfaces carry data. Semantic colour is
used only for state, never decoration.

---

## 11. Two user journeys

**A. You, learning it (5 min)**
```
/  pick S2 Phantom stock
   → Console, press STEP repeatedly, read each reasoning card
   → watch coverage fall 8.9d → 1.7d and RISK-001 open
   → /erp  confirm nothing was invented
   → /audit  read the trail
```

**B. The demo (5 min)**
```
/  pick S7, hit ⟳ for a FRESH SEED in front of judges
   → RUN.  Agent catches the ERP discrepancy unprompted
   → STEP at the dispatch claim. Let the room read the reasoning.
   → contradiction fires. "It did not believe the supplier."
   → plans appear; cheapest is rejected on certification
   → cost crosses the threshold → /approvals
   → HAND A JUDGE THE PHONE. They REJECT. Agent replans live.
   → ⚡ INJECT → priority flip. Agent replans again.
   → /audit  scorecard.  Close on Nokia vs Ericsson.
```

---

## 12. Requirement coverage

Every capability the problem statement asks for, and where you can see it.

| § | Capability | Where it shows up |
|---|---|---|
| 4.1 | Autonomous monitoring | Console → Risk Register; PERCEIVE runs every cycle |
| 4.2 | Dynamic task decomposition | Console → Agent Activity reasoning cards |
| 4.3 | Tool selection | Activity cards show the chosen tool; governor blocks waste |
| 4.4 | Supplier communication | Supplier Portal + Messages tab |
| 4.5 | Inventory & production reasoning | `compute_coverage`; Risk cards |
| 4.6 | Supplier & RFQ evaluation | Decisions → Plans + Rejected |
| 4.7 | Constraint & resource management | Constraint gate; budget gauge; tool gauge |
| 4.8 | Replanning & recovery | Inject menu → watch the register reopen |
| 4.9 | Human escalation | Approval Inbox, seven-field brief |
| 4.10 | Audit trail | Audit page |
| 6 | Constraints | Gauges in the header, MOQ/cert gates in plans |
| 7 | Rubric | Scorecard on the Audit page |
| 10 | Minimum demo flow | Journey B above, all nine steps |
| 12 | Layer 3 depth | Multiple risks, split orders, deception, memory, replanning |

**Hidden tests** — all ten reachable from the Inject menu or a scenario:

| # | Hidden test | Trigger |
|---|---|---|
| 1 | Supplier reneges after confirming | Inject → *Supplier reneges* |
| 2 | ERP overstates stock | S2, S7, or Inject → *Stock correction* |
| 3 | Cheapest fails quality | S4 — SUP-18 has no Automotive-Grade |
| 4 | Reliable supplier, insufficient qty | SUP-55 — 180 units, reliability 0.96 |
| 5 | Fast supplier, unreliable | SUP-63 — 2 days, reliability 0.58 |
| 6 | Demand spike | Inject → *Demand spike +40%* |
| 7 | Expedite withdrawn | Inject → *Expedite unavailable* |
| 8 | Dispatch claim contradicted | S3, S7 |
| 9 | Purchase over approval limit | S5 |
| 10 | Priority changes mid-run | Inject → *Priority flip* |

---

## 13. Build order

| # | Piece | Why this order |
|---|---|---|
| 1 | Palette + app shell + sidebar | Everything else lives inside it |
| 2 | Mission Control | You need to start a run before you can watch one |
| 3 | **Agent Console** | The product. Half the remaining time goes here. |
| 4 | LLM provider adapter | Console is useless until the agent thinks |
| 5 | Approval Inbox | Closes the human-in-the-loop |
| 6 | Supplier Portal | The demo weapon |
| 7 | ERP Explorer | Cheap; proves state moved |
| 8 | Audit & Scorecard | Cheap; it is 10% of the rubric |

Already built and working underneath all of this: the six solvers, the simulated world, the 15 tools,
the risk register, and the tick loop.
