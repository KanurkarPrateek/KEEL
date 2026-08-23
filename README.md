<div align="center">

# KEEL

### An autonomous operations controller that keeps production running when suppliers fail

*Built for Hackers Occupied Pune — Supply Chain Disruption Control Agent*

</div>

---

> On the 17th of March 2000, lightning struck a Philips semiconductor plant in Albuquerque. The fire
> was out in ten minutes. Philips told its customers: **about a week** of disruption.
>
> Two customers received that same sentence.
>
> **Nokia** refused to accept it. A component manager noticed the flow irregularity within days,
> escalated to senior executives on both sides, put Philips under daily reporting, and had the
> Eindhoven and Shanghai fabs rescheduled to cover.
>
> **Ericsson** believed it. Their mobile division head engaged in early April — three weeks later. By
> then Philips' real recovery was heading toward nine months and alternate capacity worldwide was
> booked. Full-year loss in that division: **US$2.34 billion**. They exited handsets and merged with
> Sony.
>
> Same fire. Same supplier. Same sentence. **The difference was whether one person treated "about a
> week" as information or as a placeholder.**

**KEEL is the Nokia response, in software, for companies that cannot staff a Nokia.**

---

## Table of contents

1. [How we found the problem](#1-how-we-found-the-problem)
2. [The problem, precisely](#2-the-problem-precisely)
3. [Who this is for](#3-who-this-is-for)
4. [What we built](#4-what-we-built)
5. [Where the LLM sits — and where it does not](#5-where-the-llm-sits--and-where-it-does-not)
6. [The twelve modules](#6-the-twelve-modules)
7. [The screens](#7-the-screens)
8. [What makes this different](#8-what-makes-this-different)
9. [Engineering rigour — what the shakedown caught](#9-engineering-rigour--what-the-shakedown-caught)
10. [Requirement coverage](#10-requirement-coverage)
11. [Results](#11-results)
12. [Architecture and stack](#12-architecture-and-stack)
13. [Running it](#13-running-it)
14. [Real vs simulated — an honest accounting](#14-real-vs-simulated--an-honest-accounting)
15. [Where this goes next](#15-where-this-goes-next)
16. [Sources](#16-sources)

---

## 1. How we found the problem

We were handed a problem statement — *"build an autonomous agent that prevents production and
delivery failures when a supply chain is disrupted"* — and our first instinct was to start building.
We didn't. We spent the first block of time reading, because a phrase like *"supply chain
disruption"* covers about ten unrelated problems and we didn't yet know which one we were solving.

### Step 1 — We went to the news first, not to the code

We read what had actually gone wrong recently, and what it cost:

| When | What happened | What it cost |
|---|---|---|
| **Oct 2025** | Netherlands took control of **Nexperia**; China restricted exports from its plant | Honda guided **~US$960m** operating-profit hit. ACEA said stocks would last *weeks*. |
| **Sep 2025** | **Jaguar Land Rover** cyberattack | Five-week global shutdown. **£1.9bn** across ~**5,000** businesses. |
| **2025→2026** | China's **rare-earth export controls** | EU prices up to **6×**. Aerospace rationing yttrium. |
| **2025→2027** | **DRAM** capacity reallocated to AI | Prices projected **+400%**. OEMs receiving **50–66%** of ordered volumes. |
| **2021** | Semiconductor shortage | **US$210bn** in lost revenue, 7.7m vehicles (AlixPartners). |

Then we went further back, because recent events tell you what's happening but not what's *general*:

- **Aisin Seiki, 1 Feb 1997** — a fire destroyed the line making **99% of Toyota's P-valves**, a brake
  component costing about ¥1,000. Toyota held **one day** of stock. Recovery came from **62 different
  suppliers** improvising production; all plants were back to normal by **6 February**.
- **Philips/Albuquerque, March 2000** — the Nokia and Ericsson story above.

### Step 2 — We noticed the pattern nobody was naming

Reading these side by side, something kept repeating that the vendor literature never mentioned.

**In almost every case, the information arrived in time. The response didn't.**

Ericsson knew on 17 March. Toyota knew within hours. The intelligence was never the bottleneck —
what someone *did* with it in the next forty-eight hours was.

Then we found the number that made it concrete:

> Organisations detect a disruption in an average of **8.7 hours**, and then take **40.9 hours** to
> understand its financial and operational impact.

Detection is nearly solved. There are satellites, AIS feeds, port data, news monitoring. **The
forty-hour gap between "something happened" and "here is what it costs us" is where companies
actually lose money**, and almost nothing addresses it.

Two more findings confirmed we were looking at the right gap:

- Only **22%** of shippers above $1bn revenue think their control tower is effective at *driving
  action*. They bought visibility and got alerts.
- Supply chain AI is **deployed by 88%** of firms and **governed by 12%**. Everyone is shipping
  agents; almost nobody can explain what they did.

### Step 3 — The finding that changed our architecture

We nearly built a detection system. What stopped us was a 2008 study in *Management Science*:

> DeHoratius & Raman audited **~370,000 inventory records** at a major US retailer.
> **65% were inaccurate.**

That reframed everything. It isn't that companies lack data — it's that **the data they have is
wrong, and they act on it anyway**. A buyer looks at an ERP screen showing 800 units, divides by
daily usage, sees eight days of cover, and goes home. The floor has 390.

So the first thing our agent does is refuse to believe the inventory system.

### Step 4 — We checked what the hidden tests were really made of

The brief listed ten "hidden evaluation tests". We went through them one at a time and realised
**none of them were invented** — every one is a documented failure mode from supply chain history:

| Hidden test | The real failure it re-creates |
|---|---|
| Supplier delays after confirming | Philips told Ericsson "one week". It was nine months. |
| ERP shows more stock than exists | DeHoratius & Raman — 65% of records wrong |
| Cheapest supplier fails quality | **Takata** — a cost-driven propellant became the largest recall in automotive history |
| Reliable supplier, insufficient quantity | Aisin's second source (Nissin Kogyo) held **1%** of volume |
| Claims dispatch, tracking contradicts | A docket generated to answer "have you shipped?", with no pickup behind it |
| Priority changes mid-run | The 2021 chip bullwhip — a correct decision held past its expiry |

That was the moment the build stopped being guesswork. We weren't inventing defences; we were
rebuilding the specific ones that separated the survivors from the casualties.

### What we chose not to build

Discipline mattered as much as scope. We deliberately left out **n-tier supplier discovery,
geopolitical monitoring, tariff modelling, and logistics routing** — all real problems, all outside
what one plant's buyer can act on in 48 hours. A product that covers everything is a dashboard, and
dashboards are what already failed.

---

## 2. The problem, precisely

### A Tuesday, as it actually happens

Priya is a Senior Buyer at a Tier-1 automotive supplier in Chakan, outside Pune. 340 active part
numbers, ~40 suppliers, no analyst.

```
08:40   An email: "Due to transport issues, delivery may be delayed by 5-7 days.
        We are trying to resolve this and will update soon."
        She flags it. There are forty more emails.

10:15   Planning asks whether Line 3 is covered. SAP says 800 units,
        usage is 90/day. Eight days. "You're fine."

14:30   Stores mentions a lot got quarantined last week. Usable stock is 390.
        Nobody updated SAP.

14:45   She recalculates by hand. 2.7 days, not eight. Six hours after the signal.

16:20   The supplier replies: "Shipment has been dispatched." Relief.
        She tells planning it's covered.

+7 days Nothing has arrived. She checks the transporter portal for the first time.
        A docket was generated eight days ago. No pickup was ever recorded.

        Line 3 stops on Thursday. ~₹18,000 per hour.
```

**Nothing here required incompetence.** Priya did what a good buyer does. Five ordinary things
compounded:

| # | What happened | The general failure | Evidence |
|---|---|---|---|
| 1 | SAP said 800, the floor had 390 | **The ERP was wrong and nobody knew** | 65% of records inaccurate |
| 2 | A hedged reply was filed as an answer | **A non-answer treated as an answer** | Mid-market OTIF is 90–94% — 1 in 15 late by default |
| 3 | She recalculated six hours later, by hand | **Impact assessment is manual and slow** | 8.7h to detect, 40.9h to quantify |
| 4 | "Dispatched" was believed | **A claim never checked against evidence** | The docket-without-pickup pattern |
| 5 | Alternates took a day and were never properly compared | **Sourcing is serial, not parallel** | 31% of procurement time is manual process |

**Each of the five maps to a module we built.** That mapping is the whole design.

---

## 3. Who this is for

Three roles that use completely different parts of the product, and should never be designed for as
one user.

### The Buyer — the primary user
> 340 part numbers, 40 suppliers, no dedicated risk function.

Today: email triage, phone chasing, spreadsheet comparisons, manual recalculation. Reactive 09:00
to 18:00.

With KEEL: opens the console once in the morning and **reads what already happened**. Never asks it
anything. Her job shifts from *finding out* to *deciding*.

### The Approver — the exception handler
> Plant Manager or Head of Procurement. Signs off anything above the autonomous limit.

Today: a WhatsApp saying *"Sir, urgent approval needed."* No cost, no alternatives, no statement of
what happens if he says no. Manual PO approval averages **over two business days** — when a line
stops in twelve hours, the approval process *is* the disruption.

With KEEL: one **decision brief**, one click. Both futures priced.

### The Supplier — outside the company
Gets emails, replies to them. Doesn't know an agent wrote them. Some are honest, some are
optimistic and genuinely believe the best case, some are evasive, a few claim things that are not
true.

> **At a hackathon, one judge plays all three in five minutes.** That's why each has its own screen.

---

## 4. What we built

```
┌──────────────────────────────────────────────────────────────────────────┐
│  KEEL — one Next.js application, 25 routes                               │
│                                                                          │
│   MISSION CONTROL  →  AGENT CONSOLE  →  APPROVALS                        │
│   pick a scenario     watch it work      you decide                      │
│                            │                                             │
│              ┌─────────────┼─────────────┬──────────────┐                │
│              ▼             ▼             ▼              ▼                │
│           MAIL       SUPPLIER PORTAL   ERP RECORDS   IMPACT              │
│      real envelopes   a judge lies    live GSheet   counterfactual       │
│                            │                                             │
│                            ▼                                             │
│                     AUDIT & SCORE                                        │
│                 decision trail + rubric                                  │
└──────────────────────────────────────────────────────────────────────────┘
         │                        │                        │
    ┌────▼─────┐          ┌───────▼────────┐      ┌────────▼────────┐
    │ Supabase │          │  Kimi K2.5     │      │  Google Sheets  │
    │ Postgres │          │  (Azure AI)    │      │  live sync      │
    └──────────┘          └────────────────┘      └─────────────────┘
```

**Not a chatbot.** The problem statement rules one out, and it's right to. A chatbot waits for you to
ask; this starts when the email arrives and works while you're asleep. You don't chat with autopilot.

---

## 5. Where the LLM sits — and where it does not

This is the most important engineering decision in the project.

```
   ONE CYCLE
   ══════════════════════════════════════════════════════════════

   1  PERCEIVE    TypeScript   re-read the sheet, deliver POs,
                               reconcile stock, parse mail, update risks
   2  SELECT      TypeScript   pick the most urgent open risk
   ╔══════════════════════════════════════════════════════════╗
   ║ 3  REASON      ★ LLM ★    "which ONE tool next, and why?" ║
   ╚══════════════════════════════════════════════════════════╝
   4  GOVERN      TypeScript   refuse a repeat, feed that back
   5  ACT         TypeScript   run the tool, advance the clock
   6  RECORD      TypeScript   append to the audit trail
                               ↺
```

**What the model is used for:** reading a hedged email and knowing it commits to nothing; deciding a
dispatch claim is worth verifying; choosing among 15 tools; writing an email that forces a real
date; judging whether a trade-off needs human sign-off.

**What it is forbidden from doing:** coverage days, split allocation, cost totals, continuity
probability.

Those are **55% of the judging rubric** and pure arithmetic. So they are deterministic solver tools
the model must *call*. The system prompt says it in as many words: *"You do NOT perform arithmetic."*

> **The LLM decides what to do next. TypeScript decides what the numbers are.**

Economics reinforce it: solvers cost **0** simulated minutes, actions cost 5–30. **Thinking is free;
committing costs time** — exactly as in a real plant.

---

## 6. The twelve modules

Each one solves a documented failure. Numbers below are from real runs.

### M1 · Stock reconciliation
Never trusts a single figure. Reconciles three signals — ERP, warehouse-confirmed, and implied from
elapsed consumption — and uses the **most pessimistic**.

```
ERP           800 units
warehouse     390 units
implied       304 units   ← 23h stale, 90/day consumed
              ─────────
uses          304, less 150 safety stock = 154 available

Spreadsheet answer   8.9 days   "you're fine"
KEEL answer          1.7 days   line stops Thursday 02:04
```
**A 5× difference, and both are defensible readings of the same data.**

Why pessimistic is correct rather than merely cautious: understating stock costs a little carrying
cost; overstating costs the plant at ₹10,000–50,000/hour. When the error in one direction is a
hundred times the other, you take the floor.

**It also distinguishes two ways an order fails** — and most MRP systems only check the first:

| | | Caught by |
|---|---|---|
| **Quantity gap** | not enough units by the deadline | everyone |
| **Timing break** | enough arrives, but the line runs dry first | almost nobody |

A 1,000-unit delivery on the 4th does not save a line that stops on the 3rd.

### M2 · Commitment parser
A reply counts only if it has **a specific date AND a specific quantity AND no hedging**.

```
"delivery may be delayed by 5-7 days, trying to resolve, will update soon"
  date none · quantity none · hedges: may, trying, will update, soon, range-not-date
  ✗ NON-COMMITMENT → PO excluded from coverage, forcing follow-up sent

"We can allocate 400 units and it should reach you around the 5th."
  ✗ NON-COMMITMENT — a hard number inside soft verbs
```
That second one is the dangerous shape: it contains **400 units**, and a number feels like a fact. You
could hold that supplier to nothing. **This is the most common way a production plan gets built on
sand** — not on lies, on soft language that reads as hard.

### M3 · Claim verifier
Any claim of material fact is checked against evidence **before** it can change the plan.

```
CLAIM     "the material is already dispatched, vehicle has left our Bhiwandi warehouse"
EVIDENCE  latest scan for PO-7712 = label_created. No pickup.
⛔ CONTRADICTED
   → SUP-21 reliability 0.88 → 0.53
   → PO-7712 excluded from coverage
   → alternate sourcing CONTINUES
```
That last line is the rule that matters. The common failure is an agent that *notices* the lie and
relaxes anyway.

**Tense is handled.** *"we have dispatched"* is a claim to verify; *"we will dispatch"* is a promise to
check later. An early version used a word boundary on both sides of `dispatch` and silently missed
**every past-tense claim** — the only tense a supplier actually uses. 7/7 tests now pass, including
Indian-English phrasing.

### M4 · Risk register
The working memory. Not a pipeline — a live list of open risks, each with severity, coverage,
exposure, status, and **assumptions with expiry times**.

Three things fall out for free: **multiple simultaneous disruptions** (six risks opened on cycle one
in testing, unscripted), **replanning** (an assumption dies, the risk reopens), and **prioritisation**
— with a deliberate exception that a risk waiting on a human is *deprioritised*, since it's blocked
on something the agent cannot influence.

### M5 · Recovery allocator — the core
**Recovery is an allocation problem, not a selection problem.** Every RFQ screen ever built answers
*"which supplier do I pick?"*. The real question is *"how do I assemble enough units, in time, within
budget, from certified sources?"*

Toyota recovered from losing 99% of a sole-sourced part by splitting emergency production across
**62 suppliers** in five days.

Four stages:
1. **Constraint gate** — certifications, quality, MOQ filtered *before* price. Every rejection recorded with its reason, including when the rejected option was cheaper *and* faster.
2. **Demand timeline** — feasible means supply ≥ demand on **every** day, not just at the deadline.
3. **Enumerate** — 1–3 suppliers × expedite on/off × demand-side variants. Splitting isn't a special case; a single-supplier plan is just `k=1`.
4. **Rank** by continuity probability, then cost.

```
GATE      ✗ SUP-18 — no Automotive-Grade (₹106/u, 3 days: cheaper AND faster)
          ✗ SUP-63 — 150 available, below its own MOQ of 200

PLAN-003  ₹1,20,000  continuity 0.87  ← chosen
            SUP-42 600u day 4  +  SUP-37 300u day 6
            ↻ PROD-914 delayed 2 days (low priority, frees 180 units)
PLAN-007  ₹1,12,400  continuity 0.62  (single source)
PLAN-011  ₹1,68,000  continuity 0.94  (expedited, over threshold)

CHOSE PLAN-003: +₹7,600 buys +0.25 continuity.
                PLAN-011's extra +0.07 costs ₹48,000 and needs approval.
```

**Continuity probability** is the differentiator — a seeded Monte Carlo over supplier reliability,
500 runs. Most teams output *a plan*. This outputs *"Plan B is ₹8,000 cheaper but drops continuity
from 0.91 to 0.62."*

> In automotive, certification is a gate, not a preference. A part qualified through **AEC-Q / PPAP**
> can't be swapped without requalification. Takata chose the cheaper propellant.

### M6 · Cost of delay
Prices both sides and always shows both.
```
cost of speed  ₹28,200    (expedite fee + price premium)
cost of delay  ₹8,76,500  (31h downtime + revenue × P(miss))
→ expediting IS justified, by ₹8,48,300
```
The opposite verdict is equally available. **The agent must be able to say no to spending, and be
right.** Top performers hold expedite to 3% of logistics cost; bottom performers 10% — and **49% of
expedite events trace to a planning failure, not a logistics one.**

### M7 · Escalation brief
The `request_approval` tool **refuses** a brief missing any of seven fields. The agent physically
cannot send a vague alert.

```
RECOMMEND   Expedite 727 units from Sahyadri Circuits, 1-day delivery
COST        ₹1,64,670   ⚠ ₹14,670 over your ₹1,50,000 limit
IF APPROVED PROD-882 and PROD-914 both deliver on time
IF REJECTED Stockout 03 Sep 07:38. PROD-882 slips 6.1 days. ₹28,60,000 exposed
CONSIDERED  PLAN-001 ₹1,52,670 — cheaper but arrives after stockout
            Wait for SUP-21 — already vague, stockout in <40 hours
RESIDUAL    SUP-55 execution risk. SUP-21 contradicted a claim today.
```
**Rejecting reopens the risk with an instruction** — find something under the limit. In testing the
agent came back with the cheaper plan, then went to chase the incumbent again: *"If they've replied
with a firm commitment, I might not need to expedite at all."*

### M8 · Supplier memory
```
SUP-21   promises made 3 · kept 1 · vague replies 2 · contradictions 1
         effective reliability 0.53   (catalogue says 0.88)
```
**Effective reliability feeds straight back into continuity probability.** A supplier who lied this
morning makes every plan depending on them score worse this afternoon.

Anyone can buy a supplier catalogue. **Nobody else knows your suppliers' lie rate.**

### M9 · Live spreadsheet sync
Most mid-market plants don't have a planning system — they have a workbook. So the workbook *is* the
ERP. Connect a **Google Sheet** by URL (or a local file in dev) and the agent re-reads it every cycle.

It diffs **semantically**, not by hash — a widened column produces nothing; a real change produces
*"COMP-104 usable stock 390 → 95"* and clears the now-stale plans.

### M10 · Email
Real envelopes — addresses, subjects, threading — with a mail client to match. Delivery stays inside
the sandbox per §18, with an SMTP adapter behind a flag. The agent's verdict is stapled under every
inbound message, which is the annotation no ERP can produce.

### M11 · Supplier simulation
Suppliers are **LLM agents with hidden personas**, not scripted replies:

| Persona | Behaviour |
|---|---|
| `honest` | accurate dates, admits problems early |
| `optimistic` | genuinely believes the best case — **the Philips persona** |
| `evasive` | never commits, always "will update soon" |
| `deceptive` | claims dispatch with nothing behind it |

`optimistic` deserves note: **it is not lying.** It believes the best case and says it as fact. That's
the most common and most dangerous supplier failure mode, and it's what actually happened at Philips.

**Any supplier can be taken over by a human** at a private URL. Once a person replies, the persona
goes quiet. **The agent cannot tell the difference.**

### M12 · Audit trail, scorecard, counterfactual
Every detection, every piece of reasoning, every tool call, every contradiction, every escalation.
An **"Only what mattered"** toggle strips 40 tool calls to the four lines a manager cares about.

We also implemented **the judges' own rubric** and compute it live, plus a **counterfactual** — the same
Tuesday run without the agent, computed from the identical starting position:

```
WITHOUT                              WITH
  ERP says      8.9d → go home         known in minutes
  reality       1.7d                   downtime        0h
  discovered    03 Sep 02:04
  line down     31h = ₹5,58,000
  panic freight ₹24,851
  ─────────────────────────            ─────────────────────
  EXPOSURE      ₹5,82,851              NET AVOIDED ₹5,82,851
```

---

## 7. The screens

| Screen | Who | What it answers |
|---|---|---|
| **Mission Control** | you | Which disruption to run. Fresh seed = proof nothing is hardcoded. |
| **Agent Console** | Buyer | *What did it do overnight, and why?* Three columns: activity, risk register, decisions. |
| **Approvals** | Plant Manager | *What needs me?* One brief, one click. |
| **Mail** | Buyer | Real envelopes, threaded, with the agent's verdict attached. |
| **Suppliers** | demo | Private links — hand a phone to a judge and let them lie to it. |
| **ERP Records** | audit | Rows marked ✦ were written by the agent. Connect a live Google Sheet. |
| **What it prevented** | everyone | The counterfactual, computed. |
| **Audit & Score** | judges | Decision trail, rubric score, JSON export. |

The console opens with a **shift report** — *"while you were away: 6 risks detected, 2 stock records
found wrong, 1 supplier claim disproved"* — because the product isn't a dashboard you drive. It's
what you read when you arrive.

---

## 8. What makes this different

**1. It refuses to believe the inventory system.** Everything else assumes the ERP is right. It's
wrong 65% of the time.

**2. It knows a non-answer when it sees one.** *"May be delayed by 5-7 days, trying to resolve"* stops
counting as supply. That single behaviour is the $2.34bn difference.

**3. It checks claims against evidence, and doesn't stand down when it catches one.**

**4. It allocates rather than selects.** Splits across suppliers, honours certification gates, and
considers delaying low-priority production instead of paying expedite fees.

**5. Every plan carries a probability, not just a price.**

**6. It cannot send a vague alert.** The escalation tool rejects an incomplete brief.

**7. It shows its working.** 100% of tool calls carry stated reasoning. Against a market where AI is
deployed by 88% and governed by 12%, **the audit trail is why procurement would sign.**

**8. It cannot hallucinate a number.** All arithmetic is deterministic TypeScript.

**9. A judge can try to break it** — lie through the supplier portal, reject an approval, inject a
disruption, or run a fresh random seed.

**10. It works off a real spreadsheet.** Edit a Google Sheet cell; the agent notices within seconds.

---

## 9. Engineering rigour — what the shakedown caught

We wrote a harness that runs 28+ cycles with injected disruptions and human approvals, then reports
health counters, tool distribution, and the rubric score. Everything before that had been tested in
5–10 cycle bursts. **The long run found seven real defects that short runs never would.**

| # | Defect | Impact | Fix |
|---|---|---|---|
| 1 | **Governor was a no-op loop** — blocking ended the cycle unchanged, so the next cycle made the identical choice | one tool called **14×**, 15 cycles wasted | refusal is fed back as feedback; second refusal removes the tool from the schema |
| 2 | **Solvers were unblockable** — the check keyed on clock cost, and solvers cost zero by design | `compute_coverage` ran 4× identically | keyed on whether a tool mutates the world |
| 3 | **Replanning never fired** — assumptions had a 12h TTL but the sim clock advanced **1.2h over 35 cycles** | **10% of the rubric scoring zero** | injections invalidate assumptions directly |
| 4 | **Azure's jailbreak classifier rejected our own prompts** — untrusted supplier text in a long prompt, and the rolling window poisoned every later call | 6 consecutive cycles died | keep raw third-party text out; sanitise; three-tier fallback ending in a numeric-only brief |
| 5 | **The fallback was wired to one call site of two** — the governor's retry called the planner bare | fixed the crash, next run died identically | one guarded door, with the reason in the comment |
| 6 | **Plans destroyed on injection while the agent still referenced them** | 5 cycles chasing a dead plan id | the refusal now names what *is* available |
| 7 | **`create_po` advertised but never implemented** | wasted calls | removed; `execute_plan` is the path |

Plus a concurrency gate — the endpoint caps at 10 in-flight and answers 429 **sometimes dressed as a
400**, which cost an hour chasing a model problem that was our own overlapping test runs.

### And we found our own scorer was measuring the wrong thing

Tool Efficiency was `(1 - calls/budget)` — it rewarded **making fewer calls**. Since the loop makes
one call per cycle, the number is fixed by run length. **Fixing eleven wasted calls moved the score
by zero.**

The rubric asks *"deliberately instead of wasteful."* It now measures waste — errored or refused
calls, plus reads repeated with identical arguments. Repeated *writes* aren't penalised; raising two
POs is legitimate.

```
Same seed, same 28 cycles:
  BEFORE  0.56   16/28 productive · 8 refused · 4 repeated reads
  AFTER   0.76   23/28 productive · 1 refused · 4 repeated reads
```
The one surviving refusal is a legitimate exploratory miss, not a bug.

---

## 10. Requirement coverage

| § | Capability | Where |
|---|---|---|
| 4.1 | Autonomous monitoring | shift report + risk register; perceive runs every cycle |
| 4.2 | Dynamic task decomposition | reasoning cards — no fixed script |
| 4.3 | Tool selection | targeted calls + governor |
| 4.4 | Supplier communication | Mail screen, real envelopes + portal |
| 4.5 | Inventory & production reasoning | `compute_coverage` with reconciliation |
| 4.6 | Supplier & RFQ evaluation | ranked plans + rejections with reasons |
| 4.7 | Constraint & resource management | certification gate, MOQ, budget & tool gauges |
| 4.8 | Replanning & recovery | inject → register reopens |
| 4.9 | Human escalation | seven-field brief, schema-enforced |
| 4.10 | Audit trail | full decision trail + JSON export |

**All 10 hidden tests reachable** · **13/13 MVP core requirements** · **6/6 Layer 3 features**
(multiple simultaneous disruptions, split orders, production rescheduling, misleading claims,
supplier memory, partial/staged shipments).

---

## 11. Results

**Final shakedown — 28 cycles, fresh seed, three injected disruptions:**

```
errors                    0
cycles with no tool       0
longest same-tool run     1

Production Continuity  0.35 × 0.71 = 0.250
Cost Control           0.20 × 1.00 = 0.200
Supplier Risk Handling 0.15 × 1.00 = 0.150   1/1 contradictions caught
Tool Efficiency        0.10 × 0.76 = 0.076   23/28 calls productive
Recovery & Replanning  0.10 × 1.00 = 0.100   12 replans / 5 injections
Audit Trail            0.10 × 1.00 = 0.100   28/28 carry reasoning
                                     FINAL   0.876

Counterfactual: ₹4,83,051 exposure avoided
```

---

## 12. Architecture and stack

| Layer | Choice | Why |
|---|---|---|
| App | **Next.js 15 (App Router), TypeScript** | one repo, API routes and UI together |
| Reasoning | **Kimi K2.5** via Azure AI Foundry | behind a provider adapter — swapping model or vendor is an env change |
| Store | **Supabase Postgres** | one jsonb document per run; falls back to memory if unreachable rather than 500ing |
| Spreadsheet | **ExcelJS** + Google Sheets URL sync | the workbook *is* the ERP for this buyer |
| Deploy | **Vercel** | one deployable; Supabase and the model are managed |

**One tick = one HTTP request.** Not a long-running loop: a serverless function would time out, the
run wouldn't be resumable, and — the part that matters — the console would show a wall of text
appearing at once instead of an agent visibly thinking one step at a time.

```
lib/
  solve/      coverage · recovery · costOfDelay · claims · rng · time
  agent/      loop · register · tools · prompts · llm · scorecard · counterfactual
  sim/        seed · personas · injections · mail
  io/         spreadsheet · sheetSync
  store/      supabase | redis | memory
app/          console · mail · approvals · suppliers · erp · impact · audit · portal
scripts/      shakedown.mjs · demo scripts · test-claims.ts
docs/         research · problem→feature map · UI spec · guide · demo script
```

---

## 13. Running it

```bash
npm install
cp .env.example .env.local     # add LLM + Supabase credentials
psql < supabase/migrations/0001_runs.sql   # or paste into the Supabase SQL editor
npm run dev
```

Open **http://localhost:3000** → pick **S7 Compound** → **Run**.

```bash
node scripts/shakedown.mjs 28 4471 S7   # long-run health check
npx tsx scripts/test-claims.ts          # claim parser tests (7/7)
npm run typecheck
```

---

## 14. Real vs simulated — an honest accounting

| Simulated | Real |
|---|---|
| Company data (seeded, or your own Google Sheet) | The agent: reasoning, planning, tool selection, memory |
| Supplier replies (LLM personas — or a human at a URL) | All six deterministic solvers |
| Mail delivery (sandboxed per §18; SMTP adapter behind a flag) | Email envelopes: addresses, subjects, threading |
| Carrier scan events | Supabase persistence, the app, the audit trail |

What production would need: ERP connectors (SAP, Tally, NetSuite), real IMAP/WhatsApp — **Indian
suppliers live on WhatsApp** — carrier EDI, a hedge vocabulary learned per supplier, multi-site
support, and auth with row-level security.

---

## 15. Where this goes next

**The wedge:** a PO expediting and supplier follow-up agent. Monitors open POs, detects at-risk
deliveries, chases suppliers, verifies claims, produces approval-ready recovery plans.

**The buyer:** Head of Procurement at a mid-market manufacturer — the segment running supplier risk
on spreadsheets and email with no dedicated risk function. **Pune is full of them.**

**Defensibility compounds in this order:** supplier promise-vs-actual memory → company-specific
approval rules → ERP integrations → learned communication patterns → operational memory across
disruptions.

**Immediate next step:** a scheduled route so the agent runs unattended. Today the browser drives
each tick — the "it works overnight" story is a demo framing, not yet literally true. That single
change makes it true.

**The number to sell on:** 8.7 hours to detect, **40.9 hours to understand impact**. KEEL makes the
second one minutes — and shows its working, which is what gets it past procurement.

---

## 16. Sources

**Historical cases** — [Fast Company: The $2 Billion Fire](https://www.fastcompany.com/670869/2-billion-fire) · [husdal.com: Ericsson vs Nokia](https://husdal.com/2008/10/18/ericsson-versus-nokia-the-now-classic-case-of-supply-chain-disruption/) · [MIT Sloan Management Review: The Toyota Group and the Aisin Fire](https://sloanreview.mit.edu/article/the-toyota-group-and-the-aisin-fire/) · [Automotive Manufacturing Solutions: Nexperia standoff](https://www.automotivemanufacturingsolutions.com/analysis/nexperia-standoff-imperils-global-auto-production-within-weeks/1590908) · [Cyber Monitoring Centre: JLR incident](https://cybermonitoringcentre.com/2025/10/22/cyber-monitoring-centre-statement-on-the-jaguar-land-rovercyber-incident-october-2025/) · [AlixPartners: $210bn chip shortage](https://www.alixpartners.com/newsroom/press-release-shortages-related-to-semiconductors-to-cost-the-auto-industry-210-billion-in-revenues-this-year-says-new-alixpartners-forecast/) · [CSIS: Rare earth restrictions one year later](https://www.csis.org/analysis/rare-earth-export-restrictions-one-year-later) · [J.P. Morgan: AI-driven memory shortage](https://www.jpmorgan.com/insights/global-research/artificial-intelligence/dram-memory-shortage-from-ai)

**Inventory accuracy** — [DeHoratius & Raman, *Management Science*](https://pubsonline.informs.org/doi/10.1287/mnsc.1070.0789)

**Response time, expediting, approvals** — [Supply Chain 24/7: disruption delays and revenue loss](https://www.supplychain247.com/article/supply-chain-disruption-delays-revenue-loss-study) · [APQC: expedited costs as a share of freight](https://www.apqc.org/what-we-do/benchmarking/open-standards-benchmarking/measures/expedited-costs-percentage-freight) · [Logility: the real cost of expedited freight](https://www.logility.com/blog/the-real-cost-of-expedited-freight-in-your-supply-chain/) · [Procurify: PO cycle time](https://www.procurify.com/blog/improve-purchase-order-cycle-time/) · [Symestic: OTD/OTIF benchmarks](https://www.symestic.com/en-us/what-is/on-time-delivery-otd) · [CIPS: buyers spend a third of their time on manual process](https://www.cips.org/supply-management/news/2019/september/buyers-spend-third-of-time-on-manual-processes/)

**Why current tooling fails** — [FourKites: why control towers didn't deliver](https://www.fourkites.com/blogs/supply-chain-control-towers-whats-changing/) · [Altana: why your SCRM plan will fail](https://altana.ai/resources/why-scrm-fails) · [TechTimes/IDC: SC AI deployed by 88%, governed by 12%](https://www.techtimes.com/articles/324392/20260813/supply-chain-ai-deployed-88-governed-12-idc-finds-trust-real-barrier.htm) · [Onspring: the Tier 2/3 blind spot](https://onspring.com/resources/blog/tier-2-tier-3-supply-chain-risk-visibility/)

**Qualification gates** — [J2: automotive semiconductors, AEC-Q and lead times](https://j2sourcing.com/brief/automotive-semiconductors-aec-q-lead-times-ev-demand.html) · [Kiuey: five critical PPAP bottlenecks](https://kiuey.com/critical-bottlenecks-in-ppap/)

---

### Further documentation

| Document | What's in it |
|---|---|
| [`docs/supply-chain-disruption-research.md`](docs/supply-chain-disruption-research.md) | The full problem research and severity ranking |
| [`docs/problem-to-feature-mapping.md`](docs/problem-to-feature-mapping.md) | Every feature traced to a documented failure and a rubric line |
| [`docs/UI-SPEC.md`](docs/UI-SPEC.md) | Line diagrams for all screens and components |
| [`docs/GUIDE.md`](docs/GUIDE.md) | Complete guide — users, modules, worked examples |
| [`docs/DEMO.md`](docs/DEMO.md) | Demo script, interactivity guide, counterfactual one-liners |

<div align="center">

---

**Same fire. Same supplier. Same sentence. Nokia or Ericsson.**

*This is how you make sure you're Nokia.*

</div>
