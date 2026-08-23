<div align="center">

# KEEL

### The agent that keeps the line running when a supplier lets you down

**A supply-chain disruption control agent for mid-market manufacturers**

*Hackers Occupied Pune — product submission*

</div>

---

## The thirty-second version

A manufacturer's buyer gets an email: *"delivery may be delayed by 5-7 days."* Today, somebody reads
it, files it, and finds out nine days later that the line is stopping. Industry average is **8.7 hours
to detect a disruption and 40.9 hours to understand what it costs you** — nearly two days of
guessing, per event, per buyer.<sup>[1]</sup>

**KEEL closes that gap to minutes.** It reads the mail, refuses to believe the ERP, checks whether the
supplier is telling the truth, prices three recovery options, and either acts or hands a human a
one-screen decision. It shows its working on every step.

**Who pays:** Head of Procurement at a ₹100–1,000 crore manufacturer. **What they pay for:** not
software — the line not stopping. At **₹10,000–50,000 per hour** of downtime,<sup>[2]</sup> preventing
one stoppage a year pays for it many times over.

---

## Table of contents

**Business**
1. [The problem worth money](#1-the-problem-worth-money)
2. [How we found it — and what was different about how we looked](#2-how-we-found-it--and-what-was-different-about-how-we-looked)
3. [What was unique in our approach, and why we chose it](#3-what-was-unique-in-our-approach-and-why-we-chose-it)
4. [The product](#4-the-product)
5. [Who buys it](#5-who-buys-it)
6. [Market](#6-market)
7. [Business model and pricing](#7-business-model-and-pricing)
8. [Go-to-market](#8-go-to-market)
9. [Competition, and why we win where we win](#9-competition-and-why-we-win-where-we-win)
10. [Defensibility](#10-defensibility)
11. [What exists today](#11-what-exists-today)
12. [Roadmap](#12-roadmap)
13. [Risks we can name](#13-risks-we-can-name)

**Technical**
14. [How it works](#14-how-it-works)
15. [Engineering rigour](#15-engineering-rigour)
16. [Running it](#16-running-it)
17. [References](#17-references)

---

# 1. The problem worth money

## What it looks like from inside a plant

Priya is a Senior Buyer at a Tier-1 auto supplier in Chakan, outside Pune. **340 active part numbers,
~40 suppliers, no analyst.**

```
08:40   "Due to transport issues, delivery may be delayed by 5-7 days.
         We are trying to resolve this and will update soon."
         She flags it. There are forty more emails.

10:15   Planning asks if Line 3 is covered. SAP says 800 units, usage 90/day.
         Eight days. "You're fine."

14:30   Stores mentions a lot got quarantined. Usable stock is 390.
         Nobody updated SAP.

14:45   She recalculates by hand. 2.7 days, not eight.

16:20   Supplier: "Shipment has been dispatched." Relief. She stands down.

+7 days Nothing arrived. She checks the transporter portal for the first time.
         A docket was generated eight days ago. No pickup ever recorded.

         Line 3 stops Thursday. ~₹18,000/hour.
```

**Nothing here required incompetence.** Five ordinary things compounded — and each is documented, not
anecdotal:

| What happened | Why it's normal | Evidence |
|---|---|---|
| SAP said 800, the floor had 390 | **65% of inventory records are wrong** | Audit of ~370,000 records, *Management Science*<sup>[3]</sup> |
| A hedged reply was filed as an answer | Mid-market OTIF is 90–94% — **1 in 15 late by default** | <sup>[4]</sup> |
| She recalculated six hours later, by hand | 8.7h to detect, **40.9h to quantify** | <sup>[1]</sup> |
| "Dispatched" was believed | Nobody joins the email to the carrier record | — |
| Alternates took a day and were never properly compared | **31% of procurement time is manual process** | <sup>[5]</sup> |

## What it costs

| | |
|---|---|
| Line-down cost | **₹10,000–50,000 per hour**<sup>[2]</sup> |
| Emergency freight | 30–100% premium; **49% of expedite events are a planning failure, not a logistics one**<sup>[6]</sup> |
| Expedite spend | Top performers hold it to **3%** of logistics cost; bottom performers **10%**<sup>[6]</sup> |
| Approval latency | Manual PO approval averages **over two business days**<sup>[7]</sup> |

A plant with ₹15 crore of annual freight sitting at 10% expedite instead of 3% is burning **~₹1 crore
a year** on avoidable emergencies alone — before counting a single stoppage.

## Why the existing answer doesn't work

Companies bought visibility. **Only 22% of shippers above $1bn revenue think their control tower is
effective at *driving action*.**<sup>[8]</sup> They can see the problem sooner and still can't respond
faster. And the AI wave has made governance worse, not better: supply-chain AI is **deployed by 88%
of firms and governed by 12%**.<sup>[9]</sup>

---

# 2. How we found it — and what was different about how we looked

We were handed a problem statement and our first instinct was to start building. We didn't.
**"Supply chain disruption" covers about ten unrelated problems**, and we didn't yet know which one
was worth a product.

### We read the news before we read any vendor material

Deliberately in that order. Vendor content tells you what somebody is selling; incident reporting
tells you what actually broke.

| When | What happened | What it cost | Source |
|---|---|---|---|
| Oct 2025 | Netherlands took control of **Nexperia**; China restricted exports from its plant | Honda guided **~US$960m** profit hit; ACEA said stocks would last *weeks* | <sup>[10]</sup> |
| Sep 2025 | **Jaguar Land Rover** cyberattack | 5-week global shutdown, **£1.9bn** across ~**5,000** businesses | <sup>[11]</sup> |
| 2025→26 | China's **rare-earth export controls** | EU prices up to **6×**; aerospace rationing yttrium | <sup>[12]</sup> |
| 2025→27 | **DRAM** capacity reallocated to AI | Projected **+400%**; OEMs getting 50–66% of orders | <sup>[13]</sup> |
| 2021 | Semiconductor shortage | **US$210bn**, 7.7m vehicles | <sup>[14]</sup> |

Then we went back forty years, because recent events tell you what's happening but not what's
*general*:

- **Aisin Seiki, 1 Feb 1997** — fire destroyed the line making **99% of Toyota's P-valves**, a ~¥1,000
  brake part. Toyota held **one day** of stock. **62 suppliers** improvised production; all plants
  normal by 6 February.<sup>[15]</sup>
- **Philips Albuquerque, March 2000** — Nokia and Ericsson received the same notice. Nokia challenged
  it and rerouted two fabs. Ericsson believed it, engaged three weeks late, lost **US$2.34bn** and
  exited handsets.<sup>[16]</sup>

### The pattern nobody was naming

Reading them side by side, one thing repeated that no vendor page mentioned:

> **In almost every case, the information arrived in time. The response didn't.**

Ericsson knew on 17 March. Toyota knew within hours. Intelligence was never the bottleneck. What
someone *did* with it in the next 48 hours was.

Then the number that made it commercial: **8.7 hours to detect, 40.9 hours to understand impact.**
Detection is nearly a solved, commoditised problem — satellites, AIS, port feeds, news monitoring.
**The forty-hour gap is where the money goes, and almost nothing addresses it.**

### The finding that changed the architecture

We nearly built a detection product anyway. What stopped us was a 2008 paper: DeHoratius & Raman
audited **~370,000 inventory records** at a major US retailer and found **65% inaccurate**.<sup>[3]</sup>

That reframed everything. **It isn't that companies lack data — it's that the data they have is wrong
and they act on it anyway.** So the first thing our agent does is refuse to believe the inventory
system.

### We checked what the brief's hidden tests were made of

The problem statement listed ten "hidden evaluation tests". We went through them and found **none
were invented** — every one is a documented historical failure:

| Hidden test | The real failure |
|---|---|
| Supplier delays after confirming | Philips told Ericsson "one week". It was nine months. |
| ERP overstates stock | 65% of records wrong |
| Cheapest supplier fails quality | **Takata** — a cost-driven propellant became the largest recall in automotive history |
| Reliable supplier, insufficient quantity | Aisin's second source held **1%** of volume |
| Claims dispatch, tracking contradicts | A docket raised to answer "have you shipped?", no pickup behind it |
| Priority changes mid-run | The 2021 chip bullwhip — a right decision held past its expiry |

**That's when the build stopped being guesswork.** We weren't inventing defences; we were rebuilding
the ones that separated the survivors from the casualties.

---

# 3. What was unique in our approach, and why we chose it

Six decisions we'd defend in front of anyone.

### 3.1 We inverted the category

**What everyone builds:** better detection. More feeds, earlier warning, prettier maps.
**What we built:** the forty hours *after* detection.

**Why.** The evidence says detection is close to solved and response is not — 22% control-tower
effectiveness is the proof.<sup>[8]</sup> Building the eleventh visibility tool would have been
competing on a commoditised axis against funded incumbents.

**Why it's unique:** it reframes the buyer's question from *"what's happening?"* to *"what do I do,
and can I defend it?"* — which is the question they're actually stuck on.

### 3.2 We used history as the test suite

**What we did:** mapped every failure mode to a documented incident before writing code.

**Why.** Synthetic edge cases test what you imagined. Historical ones test what actually kills
companies. When we found the brief's hidden tests were all real failures, it confirmed the method.

**Why it's unique:** most teams design features and then invent scenarios that make them look good.
We inverted it — the scenarios came first, from the record, and the features had to earn their place
against them.

### 3.3 We split judgment from arithmetic

**The rule:** the LLM decides *what to do next*; TypeScript decides *what the numbers are*. The system
prompt says it outright — *"You do NOT perform arithmetic."*

**Why.** Coverage days, split allocation, cost totals and continuity probability are **55% of the
evaluation**, and they're pure arithmetic. A language model that quietly miscalculates days-of-cover
is worse than no tool, because it's confidently wrong in a domain where being wrong stops a factory.

**Why it's unique:** most agent demos let the model do everything, which is why they're demos. Ours
is auditable: every number traces to a deterministic function you can unit-test.

### 3.4 We made the adversary real

**What we did:** suppliers are LLM agents with hidden personas — `honest`, `optimistic`, `evasive`,
`deceptive` — and any of them can be **taken over by a human at a private URL**.

**Why.** A scripted supplier tests your script. The `optimistic` persona matters most: **it isn't
lying.** It genuinely believes the best case and states it as fact. That's the most common and most
dangerous supplier failure, and it's precisely what happened at Philips.

**Why it's unique:** you can hand a stranger a phone and invite them to lie to it. Nothing else
answers *"is this hardcoded?"* as completely.

### 3.5 We computed the counterfactual instead of claiming it

**What we did:** an **Impact** screen that replays the same starting position without the agent and
prices the difference.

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

**Why.** ROI slides get discounted to zero. A number computed from the customer's own data, on
screen, with the arithmetic shown, survives a CFO.

**Why it's unique:** it turns the sales conversation from *"trust our case study"* into *"here is your
Tuesday, run twice."*

### 3.6 We met the customer where they actually are

**What we did:** the agent connects to a **live Google Sheet** and re-reads it every cycle. Edit a
cell, and it notices within seconds.

**Why.** We assumed SAP and then read our own research: mid-market manufacturers run direct-material
sourcing on **spreadsheets and email**, with no dedicated risk function.<sup>[17]</sup> Requiring an
ERP integration would have excluded the entire segment we're selling to.

**Why it's unique:** competitors treat the spreadsheet as a migration problem. For this buyer, **the
spreadsheet *is* the ERP** — so we made it a first-class data source. Time to value goes from a
six-month integration to pasting a URL.

---

# 4. The product

**KEEL is an operations controller, not a dashboard and not a chatbot.**

| | Dashboard | Chatbot | **KEEL** |
|---|---|---|---|
| Who starts | you look | you ask | **an event does** |
| Who works | you | you | **it does** |
| While you sleep | nothing | nothing | **it keeps working** |
| Your job | interpret | ask well | **approve the 5% it can't decide** |

You don't chat with autopilot. It flies, and hands you control when something exceeds its authority.

### What it does, end to end

1. **Refuses to believe the ERP.** Reconciles three stock signals and uses the most pessimistic.
2. **Reads supplier mail properly.** A reply counts only with a specific date *and* quantity *and* no
   hedging. Anything else stops counting as supply.
3. **Verifies claims.** *"Dispatched"* is checked against the carrier record before it's allowed to
   change the plan — and if it's contradicted, alternate sourcing **continues**.
4. **Allocates recovery.** Certification and MOQ gates first, price second. Splits across suppliers,
   considers delaying low-priority production instead of paying expedite fees.
5. **Prices both sides.** Cost of speed vs cost of delay, always both.
6. **Escalates a decision, not an alert.** The tool physically refuses an incomplete brief.
7. **Remembers.** Promise-vs-actual per supplier, feeding straight back into future plan scoring.
8. **Shows its working.** 100% of actions carry stated reasoning.

### The screens

| Screen | Who | What it answers |
|---|---|---|
| **Agent Console** | Buyer | *What did it do overnight, and why?* |
| **Approvals** | Plant Manager | *What needs me?* One brief, one click. |
| **Mail** | Buyer | Real threads, with the agent's verdict attached |
| **ERP Records** | Finance / audit | Rows marked ✦ were written by the agent |
| **What it prevented** | Everyone | The counterfactual, computed |
| **Audit & Score** | Compliance | Full decision trail, exportable |

The console opens with a **shift report** — *"while you were away: 6 risks detected, 2 stock records
found wrong, 1 supplier claim disproved."* Because it isn't a dashboard you drive. It's what you read
when you arrive.

---

# 5. Who buys it

### Economic buyer — Head of Procurement / Plant Manager
Owns the downtime number. Signs off emergency spend. Currently gets *"Sir, urgent approval needed"*
on WhatsApp with no cost, no alternatives, and no statement of what happens if they say no.

**Buys because:** one prevented stoppage covers the year, and the audit trail protects the decision.

### Daily user — Senior Buyer
340 part numbers, no analyst, 31% of the week on manual chasing.

**Adopts because:** it does the chasing. Her job moves from *finding out* to *deciding*. Adoption risk
is low — she isn't asked to learn a planning suite, she's asked to read a morning summary.

### Blocker — Finance / IT
Will ask *"can it spend money on its own?"* and *"can we see why?"*

**Answered by:** a hard autonomous threshold, and an audit trail that reconstructs every decision.
Against a market where AI is deployed by 88% and governed by 12%,<sup>[9]</sup> **the audit trail isn't
a feature — it's the reason procurement signs.**

---

# 6. Market

Honest numbers, including the ones that shrink the opportunity.

### The addressable segment is smaller than MSME headlines suggest

India has ~7.85 crore registered MSMEs, but **98.9% are micro**. Only **~4.9 lakh are small and just
37,042 are medium**.<sup>[18]</sup> A pitch quoting "75 million MSMEs" as the market is not credible.

**Our realistic ICP: manufacturers with ₹100–1,000 crore turnover, 50+ suppliers, and a production
line that costs real money when it stops.** That's the medium band plus the top slice of small —
call it **40,000–60,000 firms in India**, concentrated where manufacturing is. Maharashtra alone
holds ~13% of MSME registrations.<sup>[18]</sup>

### The beachhead: auto components

| | |
|---|---|
| Industry turnover FY25 | **₹6.73 lakh crore (US$80.2bn)**, +9.6% YoY, 14% CAGR FY20–25<sup>[19]</sup> |
| Organised sector | **830+ ACMA members** = 85% of turnover<sup>[19]</sup> |
| Why this segment | Highest downtime cost, hardest certification gates (AEC-Q, PPAP), densest supplier networks — and **Pune is one of its centres** |

**Beachhead maths:** 830 ACMA members. Capture 3% in three years = **25 customers**. At ₹6L average
annual contract = **₹1.5 crore ARR** from one association's membership list, in one country, in one
vertical.

### The software market we sit inside

Estimates vary widely by methodology, so we quote the range rather than the flattering end: supply
chain risk management software is put anywhere from **$8.94bn (2025) growing at ~21% CAGR** to
**$38.51bn growing at ~4%**, depending on how the category is drawn.<sup>[20]</sup> Broader SCM
software is forecast to add **~$29.6bn between 2026–2030 at 15.2% CAGR**.<sup>[21]</sup>

**What we take from that:** the category is real and growing, and the spread in estimates tells you
it's not yet well-defined — which is where a focused product can define its own line.

---

# 7. Business model and pricing

**SaaS, per plant, annual.** Priced against downtime avoided, not seats.

| Tier | Who | Price | What's included |
|---|---|---|---|
| **Pilot** | 1 plant, 1 category | **₹50,000** one-time, 6 weeks | Connect a sheet, run live, measure prevented events |
| **Plant** | 1 site, ≤200 parts | **₹4–8 lakh/year** | Full agent, unlimited suppliers, audit export |
| **Multi-site** | 3+ plants | **₹15–30 lakh/year** | Cross-site inventory transfer, group supplier memory |

**Why this shape:**

- **Per plant, not per seat.** Value scales with lines protected, and per-seat pricing would punish
  the customer for letting more people read the audit trail — the opposite of what we want.
- **A paid pilot, deliberately.** Free pilots don't get staffed. ₹50,000 is small enough to come out
  of a discretionary budget and large enough that someone shows up to the weekly call.
- **The pilot converts on a number, not a feeling.** Six weeks of the Impact screen produces *"KEEL
  flagged 11 events, 3 would have stopped a line, ₹X avoided."* That's the renewal conversation.

**Unit economics at ₹6L ACV:** a self-serve-ish product with a live-sheet connection instead of an
ERP integration means onboarding is measured in hours, not months. That is the whole reason this
segment is servable at this price point — the incumbents can't reach it because their delivery cost
exceeds this ACV.

---

# 8. Go-to-market

### Phase 1 — Pune, on foot (0–6 months)
The beachhead is geographic as much as vertical. Chakan, Talegaon, Ranjangaon: hundreds of Tier-1 and
Tier-2 auto suppliers within an hour's drive.

- **10 paid pilots**, sourced through ACMA chapter meetings and MCCIA
- Sell on one artefact: **their Tuesday, run twice**, using their own spreadsheet
- Success metric: **3 documented prevented stoppages** across the cohort

### Phase 2 — the reference loop (6–18 months)
Manufacturing buys on peer proof. One named Tier-1 reference converts the cluster faster than any
amount of content.

- Convert pilots at target **60%** → ~₹40L ARR
- Publish the prevented-event data as an industry benchmark
- Second vertical: **pharma / API** — same shape (single-source key starting materials, hard
  certification gates, regulated audit requirements)

### Phase 3 — up-market and outward (18 months+)
- Multi-site, ERP connectors (SAP, Tally, NetSuite), WhatsApp — **Indian suppliers live on WhatsApp**
- On-prem for enterprises that won't let ERP-adjacent data leave the network

### Why Pune specifically
It's not sentiment. It's the densest concentration of our exact ICP in the country, ACMA gives a
warm-intro path to 830 organised suppliers, and being physically present matters when the buyer's
objection is *"will this actually work on my messy data?"* — because the answer is to sit down and
connect their sheet.

---

# 9. Competition, and why we win where we win

| | Who | Where they're strong | Where the gap is |
|---|---|---|---|
| **Planning suites** | Kinaxis, o9, Blue Yonder, SAP IBP | Deep planning, enterprise trust | Require the suite. Six-month implementations. Priced far above this segment. |
| **SCRM platforms** | Resilinc, Everstream, Interos, Z2Data | Broad risk feeds, n-tier mapping | Surface risk at **entity** level, not part level. Alert, don't act. Enterprise-only. |
| **Visibility / control towers** | project44, FourKites | Excellent logistics telemetry | Visibility without response — **22% effectiveness**<sup>[8]</sup> |
| **Procurement automation** | Coupa, Zip, Ivalua | Source-to-pay workflow | Manage the process, not the disruption |
| **The actual incumbent** | **Spreadsheets and email** | Free, flexible, understood | No memory, no verification, no escalation discipline |

### Our honest position

We do not beat Kinaxis at planning and won't try. **We win in a segment none of them serve
profitably**, on a job none of them do:

1. **We're competing with Excel, not with SAP.** The realistic alternative for our buyer is *nothing*,
   and that's an easier displacement than a platform migration.
2. **We act, we don't alert.** Every category above stops at telling you.
3. **We verify claims.** Nobody else joins the supplier's email to the carrier's record.
4. **We're deployable in an afternoon.** Paste a Google Sheets URL. That single fact is why the
   incumbents' cost structure can't follow us down.

---

# 10. Defensibility

Honest first: **the agent loop is not a moat.** A competent team rebuilds it in a month. What compounds:

| Layer | Why it's hard to copy | When it kicks in |
|---|---|---|
| **Supplier promise-vs-actual memory** | Anyone can buy a supplier catalogue. **Nobody else knows your suppliers' lie rate.** It only accrues by running the loop on your relationships. | Month 3+ |
| **Company-specific approval rules** | Encodes how *this* plant actually decides. Rebuilding it means re-interviewing the customer. | Month 6+ |
| **Operational memory across disruptions** | "Here's what we did last time, what it cost, whether it worked." Institutional memory that currently walks out when a buyer changes job. | Year 1+ |
| **A learned hedge vocabulary** | Every supplier has their own dialect for "no". Learned per relationship. | Year 1+ |
| **Integration surface** | Tally, SAP, WhatsApp, carrier EDI — unglamorous, slow, and a real barrier once built | Year 2+ |

The sequencing matters: the early moat is **data you can only get by operating**, and the late moat is
**switching cost**. Neither exists on day one, and we're not going to claim otherwise.

---

# 11. What exists today

Not a mockup. A working, deployed application.

| | |
|---|---|
| **Application** | 25 routes — console, mail, approvals, supplier portal, ERP, impact, audit |
| **Agent** | 15 tools, 12 modules, running on Kimi K2.5 |
| **Persistence** | Supabase Postgres — runs survive restarts, verified |
| **Live data** | Google Sheets sync — edit a cell, the agent notices in seconds |
| **Email** | Real envelopes and threading; SMTP adapter behind a flag |
| **Validation** | 28-cycle shakedown, **0 errors**, score **0.876** |
| **Counterfactual** | **₹4,83,051** exposure avoided, computed |

**Verified working end to end:** a human lies through the supplier portal → the agent checks the
carrier record → refuses the claim → cuts that supplier's reliability 0.88 → 0.53 → keeps sourcing
alternatives.

---

# 12. Roadmap

| When | What | Why it matters commercially |
|---|---|---|
| **Now** | Scheduled runs so the agent works unattended | Today the browser drives each tick. This makes *"it works overnight"* literally true — the core promise. |
| **Q1** | WhatsApp supplier channel | Where Indian suppliers actually are. Removes the main adoption objection. |
| **Q1** | Tally + SAP B1 connectors | Unlocks buyers who have an ERP and won't move to a sheet |
| **Q2** | Multi-site inventory transfer | Moves ACV from ₹6L to ₹20L+ |
| **Q2** | Learned hedge vocabulary per supplier | First compounding data asset |
| **Q3** | Pharma vertical pack | Second market, same shape |
| **Q4** | On-prem deployment | Unblocks enterprises that won't send ERP data to the cloud |

---

# 13. Risks we can name

Stating these because a pitch that claims none isn't credible.

| Risk | How real | What we'd do |
|---|---|---|
| **Buyers don't trust an agent to spend money** | High | Hard autonomous threshold, complete audit trail, and a pilot that starts advisory-only |
| **Data quality is worse than our demo** | High | It's the *premise*, not a risk — the reconciliation module exists because the data is bad. But messy tab names will need handling per customer. |
| **Long sales cycles in manufacturing** | Medium | Paid pilot at ₹50k comes out of discretionary budget and skips procurement |
| **Incumbents move down-market** | Medium | Their delivery cost exceeds our ACV. Structural, not strategic — but not permanent. |
| **LLM cost per cycle at scale** | Medium | Solvers are free; only the planner calls the model. Cheaper models handle most cycles. |
| **We're one prompt-injection away from embarrassment** | Real | Supplier text is sanitised before it reaches the model, and the agent cannot spend above threshold regardless of what it's told |

---

# 14. How it works

**Six steps. Exactly one is the LLM.**

```
1  PERCEIVE   TypeScript   re-read the sheet, deliver POs, reconcile stock,
                           parse mail, update the risk register
2  SELECT     TypeScript   pick the most urgent open risk
╔═══════════════════════════════════════════════════════════╗
║ 3  REASON     ★ LLM ★    "which ONE tool next, and why?"   ║
╚═══════════════════════════════════════════════════════════╝
4  GOVERN     TypeScript   refuse a repeat, feed that back as feedback
5  ACT        TypeScript   run the tool, advance the clock
6  RECORD     TypeScript   append to the audit trail        ↺
```

**Used for:** reading a hedged email, deciding a claim is worth verifying, choosing among 15 tools,
writing an email that forces a real date, judging whether a trade-off needs sign-off.

**Forbidden:** coverage days, split allocation, cost totals, continuity probability — all
deterministic TypeScript the model must *call*.

Economics reinforce it: solvers cost **0** simulated minutes, actions cost 5–30. **Thinking is free;
committing costs time**, exactly as in a real plant.

**Stack:** Next.js 15 · TypeScript · Kimi K2.5 (Azure AI, behind a provider adapter) · Supabase
Postgres · ExcelJS + Google Sheets sync · Vercel.

Full technical documentation: [`docs/GUIDE.md`](docs/GUIDE.md) ·
[`docs/UI-SPEC.md`](docs/UI-SPEC.md) · [`docs/problem-to-feature-mapping.md`](docs/problem-to-feature-mapping.md)

---

# 15. Engineering rigour

We wrote a harness that runs 28+ cycles with injected disruptions and human approvals. **It found
seven real defects that short runs never would** — including a governor that blocked repeat calls
without changing anything (one tool called **14×**), a replanning mechanism that never fired
(**10% of the rubric scoring zero**), and a content-safety rejection we fixed at one call site out of
two, declared fixed, and watched fail identically on the next run.

We also found **our own scorer was measuring the wrong thing** — Tool Efficiency rewarded making
*fewer* calls, so fixing eleven wasted calls moved the score by zero. Rewritten to measure waste:

```
Same seed, same 28 cycles:
  BEFORE  0.56   16/28 productive · 8 refused
  AFTER   0.76   23/28 productive · 1 refused
```

The full list is in [`docs/`](docs/). We include it because every team will claim their agent works;
far fewer can name seven bugs their own harness caught.

---

# 16. Running it

```bash
npm install
cp .env.example .env.local          # LLM + Supabase credentials
# paste supabase/migrations/0001_runs.sql into the Supabase SQL editor
npm run dev
```

Open **http://localhost:3000** → **S7 Compound** → **Run**.

```bash
node scripts/shakedown.mjs 28 4471 S7   # long-run health check
npx tsx scripts/test-claims.ts          # claim parser tests (7/7)
```

---

# 17. References

1. Supply Chain 24/7 — [Supply chain disruptions are quietly hurting company revenue](https://www.supplychain247.com/article/supply-chain-disruption-delays-revenue-loss-study) *(8.7h detect / 40.9h to quantify)*
2. Logility — [The real cost of expedited freight](https://www.logility.com/blog/the-real-cost-of-expedited-freight-in-your-supply-chain/) *(line-down cost per hour)*
3. DeHoratius & Raman, *Management Science* — [Inventory Record Inaccuracy: An Empirical Analysis](https://pubsonline.informs.org/doi/10.1287/mnsc.1070.0789) *(65% of ~370,000 records)*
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
20. Market Research Future — [Supply chain risk management software market](https://www.marketresearchfuture.com/reports/supply-chain-risk-management-software-market-26455) · Verified Market Research — [SCRM software market](https://www.verifiedmarketresearch.com/product/supply-chain-risk-management-software-market/) *(estimates vary widely by methodology)*
21. Technavio — [SCM software market growth analysis 2026–2030](https://www.technavio.com/report/supply-chain-management-software-market-industry-analysis)

<div align="center">

---

### Same fire. Same supplier. Same sentence.
### Nokia or Ericsson.

**This is how you make sure you're Nokia.**

</div>
