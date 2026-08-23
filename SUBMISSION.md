<div align="center">

# KEEL
## Supply Chain Disruption Control Agent

**Complete product submission — Hackers Occupied Pune**

`Business case · Product · Architecture · Technical design · Validation`

</div>

---

## Contents

**Part I — The business**
[1. Executive summary](#1-executive-summary) ·
[2. The problem](#2-the-problem) ·
[3. How we found it](#3-how-we-found-it) ·
[4. What was unique in our approach](#4-what-was-unique-in-our-approach-and-why) ·
[5. Business value](#5-business-value) ·
[6. Market and customer](#6-market-and-customer) ·
[7. Pricing and business model](#7-pricing-and-business-model) ·
[8. Go-to-market](#8-go-to-market) ·
[9. Competition](#9-competition) ·
[10. Defensibility](#10-defensibility)

**Part II — The product**
[11. What it does](#11-what-it-does) ·
[12. Feature catalogue](#12-feature-catalogue) ·
[13. The screens](#13-the-screens) ·
[14. User journeys](#14-user-journeys)

**Part III — The engineering**
[15. Architecture](#15-architecture) ·
[16. Where the LLM sits](#16-where-the-llm-sits) ·
[17. Technical decisions](#17-technical-decisions-and-why) ·
[18. Stack and dependencies](#18-stack-and-dependencies) ·
[19. Data model](#19-data-model) ·
[20. The tool interface](#20-the-tool-interface) ·
[21. Security and governance](#21-security-and-governance) ·
[22. Validation](#22-validation) ·
[23. Deployment](#23-deployment)

**Part IV**
[24. Roadmap](#24-roadmap) ·
[25. Risks](#25-risks) ·
[26. References](#26-references)

---

# Part I — The business

## 1. Executive summary

> **The pitch in one paragraph.** A manufacturer's buyer gets an email saying a delivery *"may be
> delayed by 5-7 days."* Today somebody reads it, files it, and discovers nine days later that the
> line is stopping. The industry average is **8.7 hours to detect a disruption and 40.9 hours to
> understand what it costs you**.<sup>[1]</sup> KEEL closes that to minutes — it reads the mail,
> refuses to believe the ERP, checks whether the supplier is telling the truth, prices three recovery
> options, and either acts or hands a human a one-screen decision. It shows its working on every step.

| | |
|---|---|
| **Product** | An autonomous operations controller for supply chain disruption |
| **Customer** | Head of Procurement / Plant Manager, ₹100–1,000 cr manufacturer |
| **Job to be done** | *"Stop the line from stopping, and let me defend the decision afterwards"* |
| **Willingness to pay** | Downtime runs **₹10,000–50,000/hour**<sup>[2]</sup>. One prevented stoppage pays for the year. |
| **Pricing** | ₹50k paid pilot → ₹4–8 lakh/plant/year |
| **Beachhead** | Auto components, Pune. 830 organised suppliers via ACMA.<sup>[19]</sup> |
| **Status** | Working, deployed. 8,552 lines. 28-cycle validation at **0 errors**. |

**The one-line differentiator:** every competitor tells you a problem exists. **KEEL decides what to
do about it, does it, and can prove why.**

---

## 2. The problem

### From inside a plant

Priya, Senior Buyer, Tier-1 auto supplier in Chakan. **340 active part numbers, ~40 suppliers, no
analyst.**

```
08:40   "Due to transport issues, delivery may be delayed by 5-7 days.
         We are trying to resolve this and will update soon."
         She flags it. Forty more emails wait.

10:15   Planning asks if Line 3 is covered. SAP says 800 units, usage 90/day.
         Eight days. "You're fine."

14:30   Stores mentions a lot got quarantined. Usable stock is 390.
         Nobody updated SAP.

14:45   She recalculates by hand. 2.7 days, not eight.

16:20   Supplier: "Shipment has been dispatched." Relief. She stands down.

+7 days Nothing arrived. She opens the transporter portal for the first time.
         A docket was raised eight days ago. No pickup ever recorded.

         Line 3 stops Thursday. ~₹18,000/hour.
```

**Nothing here required incompetence.** Five ordinary things compounded, each documented:

| What happened | Why it is normal | Evidence |
|---|---|---|
| SAP said 800, floor had 390 | **65% of inventory records are inaccurate** | Audit of ~370,000 records<sup>[3]</sup> |
| A hedged reply filed as an answer | Mid-market OTIF is 90–94% — **1 in 15 late by default** | <sup>[4]</sup> |
| Recalculated six hours later, by hand | 8.7h detect, **40.9h to quantify** | <sup>[1]</sup> |
| "Dispatched" was believed | Nobody joins the email to the carrier record | — |
| Alternates never properly compared | **31% of procurement time is manual process** | <sup>[5]</sup> |

### The cost

| | |
|---|---|
| Line-down | **₹10,000–50,000/hour**<sup>[2]</sup> |
| Emergency freight | 30–100% premium; **49% of expedite events are a planning failure**<sup>[6]</sup> |
| Expedite spend | Top performers **3%** of logistics cost; bottom **10%**<sup>[6]</sup> |
| Approval latency | Manual PO approval **> 2 business days**<sup>[7]</sup> |

A plant with ₹15 cr annual freight sitting at 10% expedite instead of 3% burns **~₹1 crore a year** on
avoidable emergencies — before a single stoppage.

### Why existing tools do not solve it

Companies bought visibility. **Only 22% of shippers above $1bn think their control tower is effective
at driving action.**<sup>[8]</sup> They see problems sooner and still cannot respond faster. And the AI
wave made governance worse: supply-chain AI is **deployed by 88% of firms, governed by 12%**.<sup>[9]</sup>

---

## 3. How we found it

We were handed a problem statement and our first instinct was to build. We didn't. *"Supply chain
disruption"* covers ten unrelated problems and we didn't yet know which was worth a product.

### Step 1 — News before vendor material, deliberately

Vendor content tells you what someone is selling. Incident reporting tells you what actually broke.

| When | Event | Cost | Ref |
|---|---|---|---|
| Oct 2025 | **Nexperia** — Netherlands took control; China restricted exports | Honda guided **~US$960m**; ACEA said stocks would last *weeks* | <sup>[10]</sup> |
| Sep 2025 | **Jaguar Land Rover** cyberattack | 5-week shutdown, **£1.9bn** across ~**5,000** businesses | <sup>[11]</sup> |
| 2025→26 | China **rare-earth export controls** | EU prices to **6×**; aerospace rationing yttrium | <sup>[12]</sup> |
| 2025→27 | **DRAM** reallocated to AI | Projected **+400%**; OEMs getting 50–66% of orders | <sup>[13]</sup> |
| 2021 | Semiconductor shortage | **US$210bn**, 7.7m vehicles | <sup>[14]</sup> |

Then back forty years, because recent events show what is happening, not what is *general*:

- **Aisin Seiki, 1 Feb 1997** — fire destroyed the line making **99% of Toyota's P-valves**, a ~¥1,000
  brake part. Toyota held **one day** of stock. **62 suppliers** improvised production; all plants
  normal by 6 February.<sup>[15]</sup>
- **Philips Albuquerque, 17 Mar 2000** — Nokia and Ericsson received the same notice. Nokia challenged
  it, escalated in days, rerouted two fabs. Ericsson believed it, engaged three weeks late, lost
  **US$2.34bn** and exited handsets.<sup>[16]</sup>

### Step 2 — The pattern nobody was naming

> **In almost every case the information arrived in time. The response didn't.**

Ericsson knew on 17 March. Toyota knew within hours. Intelligence was never the bottleneck. What
someone *did* in the next 48 hours was.

Then the commercial number: **8.7 hours to detect, 40.9 hours to understand impact.** Detection is
commoditised — satellites, AIS, port feeds, news monitoring. **The forty-hour gap is where the money
goes, and almost nothing addresses it.**

### Step 3 — The finding that changed the architecture

We nearly built detection anyway. A 2008 paper stopped us: DeHoratius & Raman audited **~370,000
inventory records** and found **65% inaccurate**.<sup>[3]</sup>

**It isn't that companies lack data — the data they have is wrong and they act on it anyway.** So the
first thing our agent does is refuse to believe the inventory system.

### Step 4 — The hidden tests were not invented

The brief listed ten "hidden evaluation tests". Every one is a documented historical failure:

| Hidden test | The real failure |
|---|---|
| Supplier delays after confirming | Philips told Ericsson "one week". It was nine months. |
| ERP overstates stock | 65% of records wrong |
| Cheapest supplier fails quality | **Takata** — a cost-driven propellant became the largest recall in automotive history |
| Reliable supplier, insufficient quantity | Aisin's second source held **1%** of volume |
| Claims dispatch, tracking contradicts | A docket raised to answer "have you shipped?", no pickup behind it |
| Priority changes mid-run | The 2021 chip bullwhip — a right decision held past its expiry |

**That is when the build stopped being guesswork.** We were rebuilding the defences that separated
survivors from casualties.

### What we deliberately did not build

n-tier supplier discovery, geopolitical monitoring, tariff modelling, logistics routing. All real,
all outside what one plant's buyer can act on in 48 hours. **A product that covers everything is a
dashboard, and dashboards are what already failed.**

---

## 4. What was unique in our approach, and why

### 4.1 We inverted the category
**Everyone builds** better detection. **We built** the forty hours after it.
**Why:** detection is close to solved; response is not — 22% control-tower effectiveness is the
proof.<sup>[8]</sup> Building the eleventh visibility tool means competing on a commoditised axis
against funded incumbents.
**Why unique:** it changes the buyer's question from *"what's happening?"* to *"what do I do, and can
I defend it?"* — the question they are actually stuck on.

### 4.2 We used history as the test suite
**What:** mapped every failure mode to a documented incident before writing code.
**Why:** synthetic edge cases test what you imagined; historical ones test what kills companies.
**Why unique:** most teams design features then invent scenarios that flatter them. We inverted it —
the scenarios came from the record, and features had to earn their place against them.

### 4.3 We split judgment from arithmetic
**The rule:** the LLM decides *what to do next*; TypeScript decides *what the numbers are*. The system
prompt says it outright — *"You do NOT perform arithmetic."*
**Why:** coverage days, allocation, cost and continuity are **55% of the evaluation** and pure
arithmetic. A model that quietly miscalculates days-of-cover is worse than no tool — confidently
wrong in a domain where being wrong stops a factory.
**Why unique:** most agent demos let the model do everything, which is why they stay demos. Every
number here traces to a unit-testable function.

### 4.4 We made the adversary real
**What:** suppliers are LLM agents with hidden personas — `honest`, `optimistic`, `evasive`,
`deceptive` — and any can be **taken over by a human at a private URL**.
**Why:** a scripted supplier tests your script. The `optimistic` persona matters most because **it
isn't lying** — it believes the best case and states it as fact. The most common and most dangerous
supplier failure, and exactly what happened at Philips.
**Why unique:** you can hand a stranger a phone and invite them to lie to it.

### 4.5 We computed the counterfactual instead of claiming it
```
WITHOUT                            WITH
  ERP says      8.9d → go home       known in minutes
  reality       1.7d                 downtime         0h
  discovered    03 Sep 02:04
  line down     31h = ₹5,58,000
  panic freight ₹24,851
  ────────────────────────           ──────────────────────
  EXPOSURE      ₹5,82,851            NET AVOIDED ₹5,82,851
```
**Why:** ROI slides get discounted to zero. A number computed from the customer's own data, with the
arithmetic on screen, survives a CFO.
**Why unique:** the sales conversation becomes *"here is your Tuesday, run twice"*, not *"trust our
case study"*.

### 4.6 We met the customer where they actually are
**What:** the agent connects to a **live Google Sheet** and re-reads it every cycle.
**Why:** we assumed SAP, then read our own research — mid-market manufacturers run direct-material
sourcing on **spreadsheets and email**, no dedicated risk function.<sup>[17]</sup> Requiring an ERP
integration would exclude the entire segment.
**Why unique:** competitors treat the spreadsheet as a migration problem. For this buyer **the
spreadsheet *is* the ERP**. Time to value goes from a six-month integration to pasting a URL.

---

## 5. Business value

### Quantified, per stakeholder

| Stakeholder | Pain today | With KEEL | Value |
|---|---|---|---|
| **Buyer** | 31% of time on manual chasing<sup>[5]</sup>; 40.9h per impact assessment<sup>[1]</sup> | Reads a morning shift report | **~1.5 days/week returned** |
| **Plant Manager** | *"Sir, urgent approval needed"* with no cost or alternatives; >2 days to decide<sup>[7]</sup> | One brief, both futures priced, one click | **Approval latency days → minutes** |
| **Finance** | Expedite spend invisible until the invoice | Cost-of-speed vs cost-of-delay on every decision | **3% vs 10% of logistics spend**<sup>[6]</sup> |
| **Operations** | Stoppages discovered at the empty bin | Detected at the signal | **₹10k–50k/hour avoided**<sup>[2]</sup> |
| **Compliance** | AI deployed by 88%, governed by 12%<sup>[9]</sup> | Every decision reconstructable | **The reason procurement signs** |

### The ROI arithmetic a CFO can check

```
Plant: ₹300 cr turnover · ₹15 cr annual freight · line-down ₹18,000/hour

Avoidable emergency freight     7% of ₹15 cr        ₹1,05,00,000
One prevented 31-hour stoppage  31 × ₹18,000        ₹   5,58,000
Buyer time returned             1.5 days/wk × 1 FTE ₹   4,50,000
                                                    ─────────────
Conservative annual value                           ₹ 1,15,08,000
KEEL                                                ₹     6,00,000
                                                    ─────────────
                                                    ~19× on freight alone
```

**Even discounting the freight line by 90%**, one prevented stoppage still covers the year.

---

## 6. Market and customer

### The segment is smaller than MSME headlines suggest

India has ~7.85 crore registered MSMEs, but **98.9% are micro**. Only **~4.9 lakh are small and 37,042
are medium**.<sup>[18]</sup> A pitch quoting "75 million MSMEs" as the market is not credible.

**Realistic ICP:** manufacturers at **₹100–1,000 cr turnover, 50+ suppliers, a line that costs real
money when it stops** — the medium band plus the top slice of small. **~40,000–60,000 firms in
India**, concentrated where manufacturing is; Maharashtra alone holds ~13% of registrations.<sup>[18]</sup>

### Beachhead — auto components

| | |
|---|---|
| Industry turnover FY25 | **₹6.73 lakh crore (US$80.2bn)**, +9.6% YoY, 14% CAGR FY20–25<sup>[19]</sup> |
| Organised sector | **830+ ACMA members** = 85% of turnover<sup>[19]</sup> |
| Why this vertical | Highest downtime cost, hardest certification gates (AEC-Q, PPAP), densest supplier networks — **and Pune is a centre of it** |

**Beachhead maths:** 830 ACMA members → 3% in three years → **25 customers × ₹6L = ₹1.5 cr ARR** from
one association's membership list.

### The category we sit inside

Estimates vary widely by methodology, so the range rather than the flattering end: SCRM software is
put at **$8.94bn (2025) growing ~21% CAGR** through to **$38.51bn growing ~4%**, depending how the
category is drawn.<sup>[20]</sup> Broader SCM software is forecast to add **~$29.6bn 2026–2030 at
15.2% CAGR**.<sup>[21]</sup> The spread itself tells you the category is not yet well-defined — which
is where a focused product can draw its own line.

---

## 7. Pricing and business model

**SaaS, per plant, annual. Priced against downtime avoided, not seats.**

| Tier | Who | Price | Includes |
|---|---|---|---|
| **Pilot** | 1 plant, 1 category | **₹50,000** one-time, 6 weeks | Connect a sheet, run live, measure prevented events |
| **Plant** | 1 site, ≤200 parts | **₹4–8 lakh/year** | Full agent, unlimited suppliers, audit export |
| **Multi-site** | 3+ plants | **₹15–30 lakh/year** | Cross-site transfer, group supplier memory |

**Why this shape:**

- **Per plant, not per seat.** Value scales with lines protected. Per-seat would punish the customer
  for letting more people read the audit trail — the opposite of what we want.
- **A paid pilot, deliberately.** Free pilots don't get staffed. ₹50k is small enough for a
  discretionary budget and large enough that someone attends the weekly call.
- **It converts on a number.** Six weeks of the Impact screen produces *"KEEL flagged 11 events, 3
  would have stopped a line, ₹X avoided."* That is the renewal conversation.

**Why the unit economics work:** a live-sheet connection instead of an ERP integration means
onboarding in hours, not months. **That is the entire reason this segment is servable at this price
point** — incumbents cannot reach it because their delivery cost exceeds this ACV.

---

## 8. Go-to-market

### Phase 1 — Pune, on foot (0–6 months)
Chakan, Talegaon, Ranjangaon: hundreds of Tier-1 and Tier-2 suppliers within an hour's drive.
- **10 paid pilots** via ACMA chapter meetings and MCCIA
- Sell on one artefact: **their Tuesday, run twice**, using their own spreadsheet
- Success metric: **3 documented prevented stoppages** across the cohort

### Phase 2 — the reference loop (6–18 months)
Manufacturing buys on peer proof; one named Tier-1 reference converts a cluster faster than content.
- Convert at **60%** → ~₹40L ARR
- Publish prevented-event data as an industry benchmark
- Second vertical: **pharma / API** — same shape, single-source key starting materials, hard
  certification gates, regulated audit requirements

### Phase 3 — up-market and outward (18 months+)
Multi-site · ERP connectors (SAP, Tally, NetSuite) · WhatsApp — **Indian suppliers live on WhatsApp** ·
on-prem for enterprises that will not let ERP-adjacent data leave the network

### Why Pune, specifically
Not sentiment. The densest concentration of our exact ICP in the country; ACMA gives a warm-intro path
to 830 organised suppliers; and physical presence matters when the objection is *"will this work on my
messy data?"* — because the answer is to sit down and connect their sheet.

---

## 9. Competition

| Category | Who | Strong at | The gap |
|---|---|---|---|
| Planning suites | Kinaxis, o9, Blue Yonder, SAP IBP | Deep planning, enterprise trust | Require the suite. Six-month implementations. Priced far above this segment. |
| SCRM platforms | Resilinc, Everstream, Interos, Z2Data | Broad risk feeds, n-tier mapping | Risk at **entity** level, not part level. Alert, don't act. Enterprise-only. |
| Visibility / control towers | project44, FourKites | Excellent logistics telemetry | Visibility without response — **22% effectiveness**<sup>[8]</sup> |
| Procurement automation | Coupa, Zip, Ivalua | Source-to-pay workflow | Manage the process, not the disruption |
| **The actual incumbent** | **Spreadsheets and email** | Free, flexible, understood | No memory, no verification, no escalation discipline |

### Our honest position

We do not beat Kinaxis at planning and will not try. **We win in a segment none of them serve
profitably**, on a job none of them do:

1. **We compete with Excel, not SAP.** The realistic alternative is *nothing* — an easier displacement
   than a platform migration.
2. **We act, we don't alert.**
3. **We verify claims.** Nobody else joins the supplier's email to the carrier's record.
4. **We deploy in an afternoon.** Paste a Google Sheets URL. That single fact is why incumbent cost
   structures cannot follow us down.

---

## 10. Defensibility

Honest first: **the agent loop is not a moat.** A competent team rebuilds it in a month. What compounds:

| Layer | Why hard to copy | Kicks in |
|---|---|---|
| **Supplier promise-vs-actual memory** | Anyone can buy a supplier catalogue. **Nobody else knows your suppliers' lie rate.** It accrues only by running the loop on your relationships. | Month 3+ |
| **Company-specific approval rules** | Encodes how *this* plant decides. Copying means re-interviewing the customer. | Month 6+ |
| **Operational memory across disruptions** | *"What we did last time, what it cost, whether it worked"* — memory that currently leaves when a buyer changes job | Year 1+ |
| **Learned hedge vocabulary** | Every supplier has their own dialect for "no" | Year 1+ |
| **Integration surface** | Tally, SAP, WhatsApp, carrier EDI — unglamorous, slow, a real barrier once built | Year 2+ |

The early moat is **data you can only get by operating**; the late moat is **switching cost**. Neither
exists on day one and we will not claim otherwise.

---

# Part II — The product

## 11. What it does

**KEEL is an operations controller — not a dashboard, not a chatbot.**

| | Dashboard | Chatbot | **KEEL** |
|---|---|---|---|
| Who starts | you look | you ask | **an event does** |
| Who works | you | you | **it does** |
| While you sleep | nothing | nothing | **it keeps working** |
| Your job | interpret | ask well | **approve the 5% it can't decide** |

You don't chat with autopilot. It flies, and hands you control when something exceeds its authority.

---

## 12. Feature catalogue

Twelve modules. Each solves a documented failure. Figures are from real runs.

### F1 · Stock reconciliation
Reconciles three signals — ERP, warehouse-confirmed, implied from elapsed consumption — and uses the
**most pessimistic**.
```
ERP 800 · warehouse 390 · implied 304 (23h stale, 90/day)
→ uses 304, less 150 safety = 154 available

Spreadsheet answer  8.9 days   "you're fine"
KEEL answer         1.7 days   line stops Thursday 02:04
```
**Why pessimistic is correct, not merely cautious:** understating costs a little carrying cost;
overstating costs the plant at ₹10k–50k/hour. When the error one way is a hundred times the other,
you take the floor.

It also separates **two ways an order fails**, where most MRP checks only the first: a **quantity gap**
(not enough by the deadline) and a **timing break** (enough arrives, but the line runs dry first). *A
1,000-unit delivery on the 4th does not save a line that stops on the 3rd.*

### F2 · Commitment parser
A reply counts only with **a specific date AND quantity AND no hedging**.
```
"delivery may be delayed by 5-7 days, trying to resolve, will update soon"
  ✗ NON-COMMITMENT → PO excluded from coverage, forcing follow-up sent

"We can allocate 400 units and it should reach you around the 5th."
  ✗ NON-COMMITMENT — a hard number inside soft verbs
```
The second is the dangerous shape: it contains **400 units**, and a number feels like a fact. You could
hold that supplier to nothing. **This is the most common way a plan gets built on sand** — not on lies,
on soft language that reads as hard.

### F3 · Claim verifier
```
CLAIM     "already dispatched, vehicle has left our Bhiwandi warehouse"
EVIDENCE  latest scan for PO-7712 = label_created. No pickup.
⛔ CONTRADICTED → reliability 0.88 → 0.53
                → PO excluded from coverage
                → alternate sourcing CONTINUES
```
That last line is the rule that matters — the common failure is an agent that notices the lie and
relaxes anyway. **Tense is handled:** *"we have dispatched"* is a claim to verify, *"we will dispatch"*
a promise to check later.

### F4 · Risk register
Live list of open risks with severity, coverage, exposure, status and **assumptions carrying expiry
times**. Three things fall out free: **multiple simultaneous disruptions** (six opened on cycle one in
testing, unscripted), **replanning** (an assumption dies, the risk reopens), and **prioritisation** —
with a risk waiting on a human *deprioritised*, since it is blocked on something the agent cannot
influence.

### F5 · Recovery allocator — the core
**Recovery is an allocation problem, not a selection problem.** Every RFQ screen answers *"which
supplier?"*. The real question is *"how do I assemble enough units, in time, within budget, from
certified sources?"* Toyota recovered from losing 99% of a sole-sourced part by splitting across **62
suppliers** in five days.

1. **Constraint gate** — certifications, quality, MOQ *before* price; every rejection recorded with its
   reason, including when the rejected option was cheaper *and* faster
2. **Demand timeline** — feasible means supply ≥ demand on **every** day, not just at the deadline
3. **Enumerate** — 1–3 suppliers × expedite on/off × demand-side variants. Splitting isn't a special
   case; single-supplier is just `k=1`
4. **Rank** by continuity probability, then cost

```
GATE      ✗ SUP-18 — no Automotive-Grade (₹106/u, 3 days: cheaper AND faster)
          ✗ SUP-63 — 150 available, below its own MOQ of 200
PLAN-003  ₹1,20,000  continuity 0.87  ← chosen
            SUP-42 600u day 4 + SUP-37 300u day 6
            ↻ PROD-914 delayed 2 days (low priority, frees 180 units)
PLAN-007  ₹1,12,400  continuity 0.62  (single source)
PLAN-011  ₹1,68,000  continuity 0.94  (expedited, over threshold)

CHOSE PLAN-003: +₹7,600 buys +0.25 continuity.
```
**Continuity probability** is the differentiator — a seeded Monte Carlo over supplier reliability, 500
runs. Most systems output *a plan*; this outputs *"Plan B is ₹8,000 cheaper but drops continuity from
0.91 to 0.62."*

### F6 · Cost of delay
```
cost of speed  ₹28,200    (expedite fee + price premium)
cost of delay  ₹8,76,500  (31h downtime + revenue × P(miss))
→ expediting IS justified, by ₹8,48,300
```
The opposite verdict is equally available. **The agent must be able to say no to spending, and be
right** — 49% of expedite events are a planning failure, not a logistics one.<sup>[6]</sup>

### F7 · Escalation brief
The tool **refuses** a brief missing any of seven fields. The agent physically cannot send a vague alert.
```
RECOMMEND   Expedite 727 units from Sahyadri Circuits, 1-day delivery
COST        ₹1,64,670   ⚠ ₹14,670 over your ₹1,50,000 limit
IF APPROVED PROD-882 and PROD-914 both deliver on time
IF REJECTED Stockout 03 Sep 07:38. PROD-882 slips 6.1 days. ₹28,60,000 exposed
CONSIDERED  PLAN-001 ₹1,52,670 — cheaper but arrives after stockout
            Wait for SUP-21 — already vague, stockout in <40 hours
RESIDUAL    SUP-55 execution risk. SUP-21 contradicted a claim today.
```
**Rejecting reopens the risk with an instruction.** In testing the agent returned with the cheaper plan,
then went to chase the incumbent: *"If they've replied with a firm commitment, I might not need to
expedite at all."*

### F8 · Supplier memory
```
SUP-21  promises 3 · kept 1 · vague 2 · contradictions 1
        effective reliability 0.53  (catalogue says 0.88)
```
**Feeds straight back into continuity probability** — a supplier who lied this morning makes every plan
depending on them score worse this afternoon.

### F9 · Live spreadsheet sync
Connect a **Google Sheet** by URL; the agent re-reads it every cycle. Diffs **semantically**, not by
hash — a widened column produces nothing; a real change produces *"COMP-104 usable stock 390 → 95"* and
clears the now-stale plans.

### F10 · Email
Real envelopes — addresses, subjects, threading — with a mail client to match. The agent's verdict is
stapled under every inbound message, the annotation no ERP can produce. Delivery stays sandboxed per
§18, with an SMTP adapter behind a flag.

### F11 · Supplier simulation and human takeover
Four hidden personas; any supplier can be taken over by a human at a private URL. Once a person
replies, the persona goes quiet. **The agent cannot tell the difference.**

### F12 · Audit trail, scorecard, counterfactual
Every detection, reasoning step, tool call, contradiction and escalation. An **"Only what mattered"**
toggle strips 40 tool calls to the four lines a manager cares about. Plus the judges' own rubric,
computed live, and the counterfactual above.

---

## 13. The screens

| Screen | Who | Answers |
|---|---|---|
| **Mission Control** | operator | Which disruption to run. Fresh seed = proof nothing is hardcoded. |
| **Agent Console** | Buyer | *What did it do overnight, and why?* Activity · risk register · decisions |
| **Approvals** | Plant Manager | *What needs me?* One brief, one click |
| **Mail** | Buyer | Real threads with the agent's verdict attached |
| **Suppliers** | demo | Private links — hand a phone to a judge and let them lie to it |
| **ERP Records** | Finance / audit | Rows marked ✦ were written by the agent; connect a live sheet |
| **What it prevented** | everyone | The counterfactual, computed |
| **Audit & Score** | compliance | Full decision trail, exportable JSON |

The console opens with a **shift report** — *"while you were away: 6 risks detected, 2 stock records
found wrong, 1 supplier claim disproved."* Because it isn't a dashboard you drive; it's what you read
when you arrive.

---

## 14. User journeys

**The buyer, every morning (2 min)** — opens the console, reads the shift report, checks anything
flagged, approves nothing because nothing crossed the limit, closes the tab.

**The plant manager, twice a month (30 sec)** — badge appears, reads the brief, clicks Approve.

**A judge, five minutes** — pick S7 with a fresh seed → watch it catch the ERP discrepancy → **take a
phone and lie to it as the supplier** → watch it check the carrier record and refuse → see the plans
with the cheapest rejected on certification → **reject its approval and watch it replan** → inject a
priority flip → read the audit trail and score.

---

# Part III — The engineering

## 15. Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│  NEXT.JS APPLICATION — 25 routes, one deployable                   │
│                                                                    │
│  UI      Mission Control · Agent Console · Approvals · Mail        │
│          Suppliers · ERP · Impact · Audit · Supplier Portal        │
│                              │                                     │
│  API     /api/run · /api/agent/tick · /api/approvals · /api/inject │
│          /api/sheet/{connect,sync} · /api/erp/{template,export}    │
│          /api/supplier · /api/email/inbound · /api/integrations    │
│                              │                                     │
│  AGENT   PERCEIVE → SELECT → REASON(LLM) → GOVERN → ACT → RECORD   │
│            │                                                       │
│  SOLVE   coverage · recovery · costOfDelay · claims  (pure TS)     │
│  SIM     seed · personas · injections · mail                       │
│  IO      spreadsheet · sheetSync                                   │
│  STORE   supabase │ redis │ memory  (same interface)               │
└──────────┬───────────────────┬────────────────────┬────────────────┘
           │                   │                    │
    ┌──────▼──────┐   ┌────────▼────────┐  ┌────────▼────────┐
    │  Supabase   │   │  Kimi K2.5      │  │  Google Sheets  │
    │  Postgres   │   │  (Azure AI)     │  │  live sync      │
    │  managed    │   │  managed        │  │  customer-owned │
    └─────────────┘   └─────────────────┘  └─────────────────┘
```

**One deployable.** Supabase and the model are managed services — the app is the only thing that ships.

---

## 16. Where the LLM sits

**Six steps. Exactly one is the model.**

```
1  PERCEIVE   TypeScript   re-read sheet, deliver POs, reconcile stock,
                           parse mail, update risk register
2  SELECT     TypeScript   pick the most urgent open risk
╔═══════════════════════════════════════════════════════════╗
║ 3  REASON     ★ LLM ★    "which ONE tool next, and why?"   ║
╚═══════════════════════════════════════════════════════════╝
4  GOVERN     TypeScript   refuse a repeat, feed that back as feedback
5  ACT        TypeScript   run the tool, advance the clock
6  RECORD     TypeScript   append to the audit trail          ↺
```

**Model is used for:** reading a hedged email, deciding a claim is worth verifying, choosing among 15
tools, writing an email that forces a real date, judging whether a trade-off needs sign-off.

**Model is forbidden from:** coverage days, split allocation, cost totals, continuity probability.

**Economics reinforce it:** solvers cost **0** simulated minutes; actions cost 5–30. **Thinking is free;
committing costs time** — exactly as in a real plant. Combined with a hard 60-call budget, that
produces genuine tool discipline rather than hoped-for discipline.

---

## 17. Technical decisions and why

| Decision | Why | What it bought |
|---|---|---|
| **One tick = one HTTP request** | A long-running loop times out on serverless and isn't resumable | No timeouts, resumable runs, and the console shows the agent **visibly thinking one step at a time** rather than dumping a wall of text |
| **Deterministic solvers as tools** | 55% of scoring is numeric; a hallucinated number is fatal | Verifiable, unit-testable arithmetic |
| **Risk register instead of a workflow** | The brief punishes hardcoded scenario branches | Multiple simultaneous disruptions and replanning fall out for free |
| **jsonb document per run** | Tens of records, read-modify-write per cycle | No migrations; the shape genuinely is one document |
| **Store behind an interface** | Dev shouldn't need infrastructure | Supabase → Redis → memory, chosen by env, with graceful degradation |
| **LLM behind a provider adapter** | Model choice shouldn't be load-bearing | Swapping vendor is an env change |
| **Seeded RNG everywhere** | A demo must not vary because Monte Carlo drew differently | Byte-identical replays |
| **In-process concurrency gate** | The endpoint caps at 10 in-flight and answers 429 — sometimes dressed as 400 | Discovered in testing, not on stage |
| **Three-tier prompt fallback** | Untrusted supplier text can trip the safety classifier and poison the rolling window | The agent degrades to a numeric-only brief rather than dying |
| **Ground truth never leaves the server** | A judge opening DevTools should find nothing the agent didn't work for | `_physicalStock` and `_persona` stripped at the API boundary |

---

## 18. Stack and dependencies

### Runtime

| Package | Version | Role |
|---|---|---|
| `next` | ^16.3 | App Router — UI and API in one deployable |
| `react` / `react-dom` | ^19.2 | UI |
| `@supabase/supabase-js` | ^2.112 | Postgres client |
| `@supabase/ssr` | ^0.12 | Cookie-based session handling |
| `exceljs` | ^4.4 | xlsx read/write for the spreadsheet layer |
| `zod` | ^4.4 | Runtime schema validation |

### Development

`typescript ^7.0` · `tailwindcss ^4.3` + `@tailwindcss/postcss` · `tsx ^4.23` ·
`@types/{node,react,react-dom}`

### External services

| Service | Role | Failure mode |
|---|---|---|
| **Azure AI Foundry — Kimi K2.5** | The planner | Retries, concurrency gate, three-tier prompt fallback |
| **Supabase Postgres** | Run persistence | Falls back to memory with a warning rather than 500ing |
| **Google Sheets** | Live customer data | Named errors for unshared / wrong-tab / bad-link |
| **Resend** *(optional)* | Real mail delivery | Off by default; sandbox thread stays source of truth |

**Six runtime dependencies.** We removed the Anthropic SDK once the provider adapter made it dead
weight — the fewer things in the tree, the fewer things break at 2am.

### Codebase

```
lib/solve        6 files    977 lines   coverage · recovery · costOfDelay · claims · rng · time
lib/agent        8 files  1,864 lines   loop · register · tools · prompts · llm · scorecard · counterfactual
lib/sim          4 files    745 lines   seed · personas · injections · mail
lib/io           2 files    690 lines   spreadsheet · sheetSync
lib/store        1 file     158 lines   supabase │ redis │ memory
app             27 files  2,998 lines   25 routes
components       6 files    449 lines   shell · console widgets
utils            3 files     52 lines   supabase clients
scripts          4 files    240 lines   shakedown · demos · tests
supabase         1 file      69 lines   migration
                ─────────────────────
                63 files  8,552 lines   + 5,323 lines of documentation
```

---

## 19. Data model

**One row per run; the world lives in `jsonb`.**

```sql
create table public.runs (
  id         uuid primary key,
  scenario   text not null,
  seed       integer not null,
  status     text not null default 'running',
  cycle      integer not null default 0,
  user_id    uuid references auth.users(id) on delete cascade,  -- ready for auth
  state      jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

Scalars are duplicated out of the jsonb **only** so the run list sorts without loading every state
blob. `user_id` is already present and nullable, so adding auth later is a policy swap, not a
migration.

**Inside `state`:** components · suppliers · purchaseOrders · shipmentEvents · productionOrders ·
budget · messages · risks · plans · approvals · audit · supplierMemory · sheet · baseline.

**Ground truth fields** (`_physicalStock`, `_persona`, `_trueLeadTimeDays`) exist in the DB and are
**stripped at the API boundary** — the simulation can lie to the agent the way a real ERP and a real
supplier do.

---

## 20. The tool interface

Fifteen tools. Reading is cheap, acting is expensive, solving is free.

| Tool | Clock | Purpose |
|---|---|---|
| `get_inventory` · `get_purchase_orders` · `get_suppliers` · `get_production_schedule` · `get_messages` | 5 min | Read state |
| `get_shipment_events` | 10 min | **The evidence oracle for claims** |
| `check_budget` | 5 min | Authority check |
| `compute_coverage` · `solve_recovery` · `cost_of_delay` | **0** | **Deterministic solvers** |
| `send_supplier_message` | 15 min | Email a supplier |
| `request_rfq` | 30 min | Live quote |
| `erp_update` | 10 min | Write records, execute a plan |
| `request_approval` | 10 min | **Schema-validated — rejects a thin brief** |
| `reschedule_production` | 10 min | Move a movable order |

Two enforcement points worth noting: `request_approval` **refuses** an incomplete brief, making
escalation quality structural rather than hoped-for; and errors **steer** rather than merely refuse —
a dead plan id returns what *is* available and what to do next.

---

## 21. Security and governance

| Control | Implementation |
|---|---|
| **Spend authority** | Hard threshold; `execute_plan` refuses above it without an approval record |
| **Prompt injection** | Supplier text sanitised before reaching the model; instruction-shaped phrases redacted |
| **Ground-truth isolation** | Hidden fields stripped at the API boundary |
| **Audit** | Every decision recorded with reasoning; exportable JSON |
| **Secrets** | Env only; `.env.local` gitignored; verified no keys in the repo |
| **Mail safety** | Delivery off by default; when on, only ever to an address the operator owns — never one from the supplier table |
| **RLS** | Enabled on `runs`. **Currently `using (true)`** for the demo — owner-scoped policy is written and commented in the migration, ready for auth |

**Known and stated:** with the publishable key and open RLS, anyone with the URL can read or write any
run. Correct for a hackathon, wrong the moment real supplier data lands. That is a deliberate,
documented trade rather than an oversight.

---

## 22. Validation

### Long-run shakedown
A harness runs 28+ cycles with injected disruptions and human approvals, reporting health counters,
tool distribution and the rubric score.

```
28 cycles · fresh seed · 3 injected disruptions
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

### Seven defects the long run found that short runs never would

| Defect | Impact | Fix |
|---|---|---|
| Governor was a no-op loop | one tool called **14×**, 15 cycles wasted | refusal fed back as feedback; second refusal removes the tool from the schema |
| Solvers unblockable (check keyed on clock cost, solvers cost zero) | `compute_coverage` ran 4× identically | keyed on whether a tool mutates the world |
| Replanning never fired — 12h TTL vs **1.2h of sim clock over 35 cycles** | **10% of the rubric scoring zero** | injections invalidate assumptions directly |
| Safety classifier rejected our own prompts; the rolling window poisoned every later call | 6 consecutive cycles died | keep raw third-party text out; sanitise; three-tier fallback |
| Fallback wired to one call site of two | fixed the crash, next run died identically | one guarded door, reason written into the comment |
| Plans destroyed on injection while the agent still referenced them | 5 cycles chasing a dead plan id | refusal now names what *is* available |
| `create_po` advertised but never implemented | wasted calls | removed; `execute_plan` is the path |

### We also found our own scorer was wrong
Tool Efficiency rewarded making **fewer** calls. Since the loop makes one call per cycle, the number is
fixed by run length — **fixing eleven wasted calls moved the score by zero.** Rewritten to measure
waste:
```
Same seed, same 28 cycles:
  BEFORE  0.56   16/28 productive · 8 refused
  AFTER   0.76   23/28 productive · 1 refused
```

### Other checks
`npx tsx scripts/test-claims.ts` — **7/7**, including past/future tense and Indian-English phrasing ·
`npm run typecheck` clean · production build clean, 25 routes · Supabase persistence verified across a
server restart · human-lie-through-portal verified end to end.

---

## 23. Deployment

```bash
npm install
cp .env.example .env.local          # LLM + Supabase credentials
# paste supabase/migrations/0001_runs.sql into the Supabase SQL editor
npm run dev                         # http://localhost:3000
```

**Production:** Vercel. One deployable; Supabase and the model are managed.

**Serverless sizing:** worst-case cycle was 89s against a 60s function cap. Reduced to **46s worst,
~20s typical** by cutting the planner budget 3000 → 1600 tokens, request timeout 90s → 35s, and
retries 3 → 2 — *the retry budget is sized to the deadline rather than to optimism.*

**Why not Kubernetes:** there is one deployable, and Supabase and the model are already managed. K8s
buys unlimited execution time, real background workers, and on-prem — none needed yet. **When an
enterprise demands on-prem, that is the trigger**, and it will be a week of work funded by a customer.

---

# Part IV

## 24. Roadmap

| When | What | Commercial reason |
|---|---|---|
| **Now** | Scheduled runs so the agent works unattended | Today the browser drives each tick. This makes *"it works overnight"* literally true — the core promise. |
| **Q1** | WhatsApp supplier channel | Where Indian suppliers actually are; removes the main adoption objection |
| **Q1** | Tally + SAP B1 connectors | Unlocks buyers who have an ERP and won't move to a sheet |
| **Q2** | Multi-site inventory transfer | Moves ACV from ₹6L to ₹20L+ |
| **Q2** | Learned hedge vocabulary per supplier | First compounding data asset |
| **Q3** | Pharma vertical pack | Second market, same shape |
| **Q4** | On-prem deployment | Unblocks enterprises that won't send ERP data to the cloud |

---

## 25. Risks

| Risk | Real? | Mitigation |
|---|---|---|
| Buyers don't trust an agent to spend money | High | Hard threshold, complete audit trail, advisory-only pilot start |
| Customer data messier than our demo | High | It's the *premise*, not a risk — reconciliation exists because data is bad. Messy tab names will need per-customer handling. |
| Long manufacturing sales cycles | Medium | ₹50k pilot comes from discretionary budget, skips procurement |
| Incumbents move down-market | Medium | Their delivery cost exceeds our ACV — structural, but not permanent |
| LLM cost per cycle at scale | Medium | Solvers are free; only the planner calls the model |
| Prompt injection via supplier text | Real | Sanitised before the model; the agent cannot spend above threshold regardless of what it's told |
| Open RLS on a public URL | Real, today | Owner-scoped policy written and ready; ships with auth |

---

## 26. References

1. Supply Chain 24/7 — [Supply chain disruptions are quietly hurting company revenue](https://www.supplychain247.com/article/supply-chain-disruption-delays-revenue-loss-study)
2. Logility — [The real cost of expedited freight](https://www.logility.com/blog/the-real-cost-of-expedited-freight-in-your-supply-chain/)
3. DeHoratius & Raman, *Management Science* — [Inventory Record Inaccuracy: An Empirical Analysis](https://pubsonline.informs.org/doi/10.1287/mnsc.1070.0789)
4. Symestic — [On-Time Delivery, OTIF and benchmarks](https://www.symestic.com/en-us/what-is/on-time-delivery-otd)
5. CIPS / Supply Management — [Buyers spend a third of their time on manual processes](https://www.cips.org/supply-management/news/2019/september/buyers-spend-third-of-time-on-manual-processes/)
6. APQC — [Expedited costs as a percentage of freight cost](https://www.apqc.org/what-we-do/benchmarking/open-standards-benchmarking/measures/expedited-costs-percentage-freight)
7. Procurify — [Improving purchase order cycle time](https://www.procurify.com/blog/improve-purchase-order-cycle-time/)
8. FourKites — [Why supply chain control towers didn't deliver on their promise](https://www.fourkites.com/blogs/supply-chain-control-towers-whats-changing/)
9. TechTimes / IDC — [Supply chain AI deployed by 88%, governed by 12%](https://www.techtimes.com/articles/324392/20260813/supply-chain-ai-deployed-88-governed-12-idc-finds-trust-real-barrier.htm)
10. Automotive Manufacturing Solutions — [Nexperia standoff imperils global auto production](https://www.automotivemanufacturingsolutions.com/analysis/nexperia-standoff-imperils-global-auto-production-within-weeks/1590908)
11. Cyber Monitoring Centre — [Statement on the Jaguar Land Rover cyber incident](https://cybermonitoringcentre.com/2025/10/22/cyber-monitoring-centre-statement-on-the-jaguar-land-rovercyber-incident-october-2025/)
12. CSIS — [Rare earth export restrictions one year later](https://www.csis.org/analysis/rare-earth-export-restrictions-one-year-later)
13. J.P. Morgan Research — [The AI-driven memory shortage](https://www.jpmorgan.com/insights/global-research/artificial-intelligence/dram-memory-shortage-from-ai)
14. AlixPartners — [Semiconductor shortages to cost the auto industry $210bn](https://www.alixpartners.com/newsroom/press-release-shortages-related-to-semiconductors-to-cost-the-auto-industry-210-billion-in-revenues-this-year-says-new-alixpartners-forecast/)
15. MIT Sloan Management Review — [The Toyota Group and the Aisin Fire](https://sloanreview.mit.edu/article/the-toyota-group-and-the-aisin-fire/)
16. Fast Company — [The $2 Billion Fire](https://www.fastcompany.com/670869/2-billion-fire) · husdal.com — [Ericsson versus Nokia](https://husdal.com/2008/10/18/ericsson-versus-nokia-the-now-classic-case-of-supply-chain-disruption/)
17. Supplios — [Why mid-sized manufacturers still use spreadsheets for direct material sourcing](https://www.supplios.com/blog/why-manufacturers-use-spreadsheets-for-sourcing)
18. PIB, Economic Survey 2025-26 — [MSMEs form the backbone of India's industrial economy](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2219984&reg=3&lang=1) · [IBEF — MSME industry](https://www.ibef.org/industry/msme)
19. ACMA — [Indian auto component industry FY25 turnover ₹6.73 lakh crore](https://www.acma.in/uploads/press-release/Press%20Release%20FY25.pdf) · [About ACMA](https://www.acma.in/auto-component.php)
20. Market Research Future — [SCRM software market](https://www.marketresearchfuture.com/reports/supply-chain-risk-management-software-market-26455) · Verified Market Research — [SCRM software market](https://www.verifiedmarketresearch.com/product/supply-chain-risk-management-software-market/) *(estimates vary widely by methodology)*
21. Technavio — [SCM software market growth analysis 2026–2030](https://www.technavio.com/report/supply-chain-management-software-market-industry-analysis)

---

### Supporting documentation

| Document | Contents |
|---|---|
| [`docs/supply-chain-disruption-research.md`](docs/supply-chain-disruption-research.md) | Full problem research and severity ranking |
| [`docs/problem-to-feature-mapping.md`](docs/problem-to-feature-mapping.md) | Every feature traced to a documented failure and a rubric line |
| [`docs/UI-SPEC.md`](docs/UI-SPEC.md) | Line diagrams for every screen and component |
| [`docs/GUIDE.md`](docs/GUIDE.md) | Module-by-module guide with worked examples |
| [`docs/DEMO.md`](docs/DEMO.md) | Demo script and interactivity guide |

<div align="center">

---

### Same fire. Same supplier. Same sentence.
### Nokia or Ericsson.

**This is how you make sure you're Nokia.**

</div>
