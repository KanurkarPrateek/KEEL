<div align="center">

# KEEL
## Supply Chain Disruption Control Agent

**Hackathon Submission Document**

*Hackers Occupied Pune · Supply Chain Disruption Control Agent*

Business case · Research method · Product · Architecture · Engineering · Validation · Demo

### *Never takes a supplier's word for it.*

**[▶ Live app](https://keel-one-azure.vercel.app)** ·
**[Landing page](https://keel-landing-page-omega.vercel.app/)** ·
**[Product Hunt](https://www.producthunt.com/products/keel-4)** ·
**[Source](https://github.com/KanurkarPrateek/KEEL)**

`8,552 lines of code · 25 routes · 15 tools · 12 modules · 28-cycle validation at 0 errors`

</div>

---

## Submission

| | |
|---|---|
| **Project** | KEEL — Supply Chain Disruption Control Agent |
| **Tagline** | *Never takes a supplier's word for it.* |
| **Live application** | **https://keel-one-azure.vercel.app** |
| **Landing page** | https://keel-landing-page-omega.vercel.app/ |
| **Product Hunt** | https://www.producthunt.com/products/keel-4 — **12 upvotes** |
| **Source code** | https://github.com/KanurkarPrateek/KEEL |
| **Demo script** | [github.com/KanurkarPrateek/KEEL/blob/main/DEMO-SCRIPT.md](https://github.com/KanurkarPrateek/KEEL/blob/main/DEMO-SCRIPT.md) — nine minutes, beat by beat |
| **Category** | Agentic AI · Supply Chain · B2B SaaS |
| **Built with** | Next.js · TypeScript · Kimi K2.5 (Azure AI Foundry) · Supabase · Google Sheets |
| **Status** | Live and deployed. 28-cycle validation at 0 errors, score 0.876. |

### Try it in 90 seconds

1. Open **[keel-one-azure.vercel.app](https://keel-one-azure.vercel.app)**
2. Pick **S7 Compound** → hit **⟳ New seed** *(proof nothing is hardcoded)* → press **▶ Run**
3. Watch it catch the inventory discrepancy — **8.9 days of stock becomes 1.7**
4. Watch it refuse a supplier's *"shipment has been dispatched"* against the carrier record
5. Open **What it prevented** to see what that was worth in rupees

### Or break it yourself

- **Lie to it.** Open the **Suppliers** page, click any supplier's link, and tell the agent whatever
  you like. It checks what you say against the carrier record.
- **Reject its plan.** When it asks for approval, say no. Watch it come back with something cheaper.
- **Change the world mid-run.** Hit **⚡ Inject** and pick a disruption. Watch it replan.
- **Use your own data.** **ERP Records** → connect a Google Sheet. Edit a cell; it notices in seconds.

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

# Contents

**Part I — The business case**
[1. Executive summary](#1-executive-summary) ·
[2. The problem](#2-the-problem) ·
[3. How we found it](#3-how-we-found-it) ·
[4. The problem space, mapped](#4-the-problem-space-mapped) ·
[5. What was unique in our approach](#5-what-was-unique-in-our-approach-and-why) ·
[6. Business value](#6-business-value) ·
[7. Market and customer](#7-market-and-customer) ·
[8. Pricing and business model](#8-pricing-and-business-model) ·
[9. Go-to-market](#9-go-to-market) ·
[10. Competition](#10-competition) ·
[11. Defensibility](#11-defensibility)

**Part II — The product**
[12. What it is](#12-what-it-is) ·
[13. The twelve modules](#13-the-twelve-modules) ·
[14. Traceability](#14-traceability-every-feature-earns-its-place) ·
[15. The screens](#15-the-screens) ·
[16. Design system](#16-design-system) ·
[17. User journeys](#17-user-journeys)

**Part III — The engineering**
[18. Architecture](#18-architecture) ·
[19. Where the LLM sits](#19-where-the-llm-sits) ·
[20. Technical decisions](#20-technical-decisions-and-why) ·
[21. Stack and dependencies](#21-stack-and-dependencies) ·
[22. Data model](#22-data-model) ·
[23. The tool interface](#23-the-tool-interface) ·
[24. Core algorithms](#24-core-algorithms) ·
[25. Security and governance](#25-security-and-governance)

**Part IV — Proof**
[26. Validation](#26-validation) ·
[27. Requirement coverage](#27-requirement-coverage) ·
[28. Scenarios and hidden tests](#28-scenarios-and-hidden-tests) ·
[29. Deployment](#29-deployment) ·
[30. Running it](#30-running-it)

**Part V — Presenting it**
[31. Demo script](#31-demo-script) ·
[32. Making it interactive](#32-making-it-interactive) ·
[33. Questions you will get](#33-questions-you-will-get) ·
[34. Roadmap](#34-roadmap) ·
[35. Risks](#35-risks) ·
[36. References](#36-references)

---

# Part I — The business case

## 1. Executive summary

> A manufacturer's buyer gets an email saying a delivery *"may be delayed by 5-7 days."* Today somebody
> reads it, files it, and discovers nine days later that the line is stopping. The industry average is
> **8.7 hours to detect a disruption and 40.9 hours to understand what it costs you**.<sup>[1]</sup>
> **KEEL closes that to minutes** — it reads the mail, refuses to believe the ERP, checks whether the
> supplier is telling the truth, prices three recovery options, and either acts or hands a human a
> one-screen decision. It shows its working on every step.

| | |
|---|---|
| **Product** | An autonomous operations controller for supply chain disruption |
| **Customer** | Head of Procurement / Plant Manager, ₹100–1,000 cr manufacturer |
| **Job to be done** | *"Stop the line from stopping, and let me defend the decision afterwards"* |
| **Willingness to pay** | Downtime runs **₹10,000–50,000/hour**<sup>[2]</sup>. One prevented stoppage pays for the year. |
| **Pricing** | ₹50k paid pilot → ₹4–8 lakh/plant/year |
| **Beachhead** | Auto components, Pune. 830 organised suppliers via ACMA.<sup>[19]</sup> |
| **Status** | **[Live](https://keel-one-azure.vercel.app)**. 28-cycle validation at **0 errors**, score **0.876**. |

**The one-line differentiator:** every competitor tells you a problem exists. **KEEL decides what to do
about it, does it, and can prove why.**

---

## 2. The problem

### From inside a plant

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

+7 days Nothing arrived. She opens the transporter portal for the first time.
         A docket was raised eight days ago. No pickup ever recorded.

         Line 3 stops Thursday. ~₹18,000/hour.
```

**Nothing here required incompetence.** Priya did what a good buyer does. Five ordinary things
compounded, and each is documented rather than anecdotal:

| # | What happened | The general failure | Evidence |
|---|---|---|---|
| 1 | SAP said 800, the floor had 390 | **The ERP was wrong and nobody knew** | 65% of ~370,000 records inaccurate<sup>[3]</sup> |
| 2 | A hedged reply filed as an answer | **A non-answer treated as an answer** | Mid-market OTIF 90–94% — 1 in 15 late by default<sup>[4]</sup> |
| 3 | Recalculated six hours later, by hand | **Impact assessment is manual and slow** | 8.7h detect, 40.9h quantify<sup>[1]</sup> |
| 4 | "Dispatched" was believed | **A claim never checked against evidence** | Nobody joins the email to the carrier record |
| 5 | Alternates never properly compared | **Sourcing is serial, not parallel** | 31% of procurement time is manual<sup>[5]</sup> |

**Each of the five maps to a module we built.** That mapping is the whole design.

### What it costs

| | |
|---|---|
| Line-down | **₹10,000–50,000 per hour**<sup>[2]</sup> |
| Emergency freight | 30–100% premium; **49% of expedite events are a planning failure, not a logistics one**<sup>[6]</sup> |
| Expedite spend | Top performers **3%** of logistics cost; bottom performers **10%**<sup>[6]</sup> |
| Approval latency | Manual PO approval averages **over two business days**<sup>[7]</sup> |

A plant with ₹15 crore of annual freight sitting at 10% expedite instead of 3% is burning **~₹1 crore a
year** on avoidable emergencies alone — before a single stoppage.

### Why the existing answer doesn't work

Companies bought visibility. **Only 22% of shippers above $1bn revenue think their control tower is
effective at *driving action*.**<sup>[8]</sup> They see problems sooner and still cannot respond faster.
And the AI wave made governance worse, not better: supply-chain AI is **deployed by 88% of firms and
governed by 12%**.<sup>[9]</sup>

---

## 3. How we found it

We were handed a problem statement and our first instinct was to build. We didn't. **"Supply chain
disruption" covers about ten unrelated problems**, and we didn't yet know which one was worth a product.

### Step 1 — News before vendor material, deliberately

Vendor content tells you what somebody is selling. Incident reporting tells you what actually broke.

| When | What happened | What it cost | Ref |
|---|---|---|---|
| Oct 2025 | Netherlands took control of **Nexperia**; China restricted exports from its plant | Honda guided **~US$960m** profit hit; ACEA said stocks would last *weeks* | <sup>[10]</sup> |
| Sep 2025 | **Jaguar Land Rover** cyberattack | 5-week global shutdown, **£1.9bn** across ~**5,000** businesses | <sup>[11]</sup> |
| 2025→26 | China's **rare-earth export controls** | EU prices up to **6×**; aerospace rationing yttrium | <sup>[12]</sup> |
| 2025→27 | **DRAM** capacity reallocated to AI | Projected **+400%**; OEMs getting 50–66% of orders | <sup>[13]</sup> |
| 2021 | Semiconductor shortage | **US$210bn**, 7.7m vehicles | <sup>[14]</sup> |

Then we went back forty years, because recent events tell you what's happening but not what's *general*:

- **Aisin Seiki, 1 Feb 1997** — a fire destroyed the line making **99% of Toyota's P-valves**, a ~¥1,000
  brake component. Toyota held **one day** of stock. **62 suppliers** improvised production; all plants
  were normal by 6 February.<sup>[15]</sup>
- **Philips Albuquerque, 17 Mar 2000** — the Nokia and Ericsson story above.<sup>[16]</sup>

### Step 2 — The pattern nobody was naming

Reading them side by side, one thing repeated that no vendor page mentioned:

> **In almost every case, the information arrived in time. The response didn't.**

Ericsson knew on 17 March. Toyota knew within hours. Intelligence was never the bottleneck. What
someone *did* with it in the next 48 hours was.

Then the number that made it commercial: **8.7 hours to detect, 40.9 hours to understand impact.**
Detection is nearly a solved, commoditised problem — satellites, AIS, port feeds, news monitoring.
**The forty-hour gap is where the money goes, and almost nothing addresses it.**

### Step 3 — The finding that changed the architecture

We nearly built a detection product anyway. What stopped us was a 2008 paper: DeHoratius & Raman
audited **~370,000 inventory records** at a major US retailer and found **65% inaccurate**.<sup>[3]</sup>

That reframed everything. **It isn't that companies lack data — it's that the data they have is wrong
and they act on it anyway.** So the first thing our agent does is refuse to believe the inventory
system.

### Step 4 — The hidden tests were not invented

The brief listed ten "hidden evaluation tests". We went through them and found **none were invented** —
every one is a documented historical failure:

| Hidden test | The real failure it re-creates |
|---|---|
| Supplier delays after confirming | Philips told Ericsson "one week". It was nine months. |
| ERP overstates stock | 65% of records wrong |
| Cheapest supplier fails quality | **Takata** — a cost-driven propellant became the largest recall in automotive history |
| Reliable supplier, insufficient quantity | Aisin's second source (Nissin Kogyo) held **1%** of volume |
| Claims dispatch, tracking contradicts | A docket raised to answer "have you shipped?", no pickup behind it |
| Priority changes mid-run | The 2021 chip bullwhip — a right decision held past its expiry |

**That's when the build stopped being guesswork.** We weren't inventing defences; we were rebuilding
the ones that separated survivors from casualties.

---

## 4. The problem space, mapped

Before choosing, we decomposed the phrase. These get lumped together and have different data,
different clocks, and different owners.

| Class | Clock (warning → impact) | Owner | Data available? |
|---|---|---|---|
| Geopolitical / export control | days → months | CPO | public, but exposure unknown |
| Tariff & trade policy | days → weeks | Trade compliance | public, high churn |
| **Supplier failure** | **hours → weeks** | **Category buyer** | **poor** |
| Cyber / IT | zero warning | CISO + ops | almost none pre-event |
| Logistics & chokepoints | days → weeks | Logistics | good |
| Capacity / allocation shocks | weeks → quarters | Sourcing | semi-public |
| Demand volatility | weeks | Planning | good |
| Climate & natural hazard | hours → weeks | Ops | good |
| Labour | days → months | HR / ops | moderate |
| Regulatory / ESG | months | Compliance | needs n-tier mapping |

**An agent that covers all ten is a dashboard.** We picked the bolded row.

### Why supplier failure, ranked against the rest

Scored on frequency × cost × how badly current tooling handles it × agent-tractability × willingness
to pay:

| Rank | Problem | Why |
|---|---|---|
| **1** | **The impact-assessment gap** | 8.7h vs 40.9h. Bounded, repetitive, evidence-based — and done by a human in 40 hours today. |
| 2 | Sub-tier exposure blindness | >50% of incidents originate at Tier 2+, but the root cause is *incentive* (Tier 1s guard their supplier list), not technology |
| 3 | Response execution & requalification | Knowing the answer isn't the constraint; executing is. Weeks-long clock. |
| 4 | Tariff churn | Highest frequency, most rule-shaped — but crowded and partly deterministic |
| 5 | Cyber continuity | Highest cost per event, but prevention belongs to security vendors |
| 6 | Allocation shocks | Enormous, but the levers are commercial and take quarters |
| 7 | Logistics chokepoints | **Best served already** — project44, FourKites, satellite feeds. Don't start here. |

### What companies do today, and why it isn't enough

| Measure | Adoption | Real limitation |
|---|---|---|
| Inventory buffers | Widespread | Direct margin hit; static buffers hedge the wrong SKUs. Toyota's semiconductor-crisis success came from *surgical* buffers — which needs the criticality model most firms lack. |
| Dual sourcing | 78% for critical raw materials | The second source is often the same Tier 2, same fab, same region. Frequently unqualified. |
| Regionalisation | 43% plan a US shift in 3 years | Multi-year, capital-heavy; moves exposure rather than removing it |
| SCRM platforms | Large enterprise only | Surface risk at *entity* level, not product level — flagged risk you can't verify or act on |
| Control towers | Widespread | **22% effective at driving action**<sup>[8]</sup>. Reporting projects, not decision projects. |
| Supplier questionnaires | Near-universal | Point-in-time, self-reported, stale |
| **Spreadsheets + email** | **Still the most-used risk tool** | **The actual incumbent we compete with** |

**The structural pattern:** every layer optimises *sensing* or *static hedging*. Almost nothing
optimises **the decision and the execution in the 48 hours after a signal** — and nothing does it for a
company without a risk team.

### The ten gaps we found

1. Entity-level risk, not part-level. *"Supplier X is risky"* vs *"Supplier X's site makes part 4471-B, in 3 SKUs, ₹42L of Q4 revenue, no qualified alternate."*
2. The 40-hour impact hole — quantification lives across 3–10 disconnected systems
3. Alerts without playbooks — monitoring that produces no remediation is reporting
4. Dual-source theatre — nothing verifies the second source is genuinely independent *and* qualified *and* has capacity
5. Cross-functional coordination is the real latency — procurement, planning, logistics, engineering, finance, glued by email
6. No institutional memory — the same disruption class is re-solved from scratch
7. The mid-market is unserved — no risk function, hundreds of suppliers, spreadsheets
8. Governance vacuum — 88% deploy, 12% govern
9. Sub-tier structure can't be obtained by asking — it must be inferred
10. Supplier-side blindness — JLR's 5,000 affected suppliers had no way to model a five-week customer outage

**We attack 2, 3, 5, 6 and 7.** The rest are honest, named, and out of scope.

---

## 5. What was unique in our approach, and why

Six decisions we'd defend in front of anyone.

### 5.1 We inverted the category
**Everyone builds** better detection — more feeds, earlier warning, prettier maps. **We built** the
forty hours after it.

**Why.** The evidence says detection is close to solved and response is not; 22% control-tower
effectiveness is the proof.<sup>[8]</sup> Building the eleventh visibility tool means competing on a
commoditised axis against funded incumbents.

**Why it's unique:** it reframes the buyer's question from *"what's happening?"* to *"what do I do, and
can I defend it?"* — the question they're actually stuck on.

### 5.2 We used history as the test suite
**What we did:** mapped every failure mode to a documented incident before writing code.

**Why.** Synthetic edge cases test what you imagined. Historical ones test what actually kills
companies. Finding that the brief's hidden tests were all real failures confirmed the method.

**Why it's unique:** most teams design features and then invent scenarios that flatter them. We
inverted it — the scenarios came first, from the record, and features had to earn their place.

### 5.3 We split judgment from arithmetic
**The rule:** the LLM decides *what to do next*; TypeScript decides *what the numbers are*. The system
prompt says it outright — *"You do NOT perform arithmetic."*

**Why.** Coverage days, split allocation, cost totals and continuity probability are **55% of the
evaluation**, and they're pure arithmetic. A model that quietly miscalculates days-of-cover is worse
than no tool, because it's confidently wrong in a domain where being wrong stops a factory.

**Why it's unique:** most agent demos let the model do everything, which is why they stay demos. Every
number here traces to a unit-testable function.

### 5.4 We made the adversary real
**What we did:** suppliers are LLM agents with hidden personas — `honest`, `optimistic`, `evasive`,
`deceptive` — and any can be **taken over by a human at a private URL**.

**Why.** A scripted supplier tests your script. The `optimistic` persona matters most: **it isn't
lying.** It genuinely believes the best case and states it as fact. That's the most common and most
dangerous supplier failure, and precisely what happened at Philips.

**Why it's unique:** you can hand a stranger a phone and invite them to lie to it. Nothing else answers
*"is this hardcoded?"* as completely.

### 5.5 We computed the counterfactual instead of claiming it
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
**Why.** ROI slides get discounted to zero. A number computed from the customer's own data, on screen,
with the arithmetic shown, survives a CFO.

**Why it's unique:** the sales conversation becomes *"here is your Tuesday, run twice"* rather than
*"trust our case study"*.

### 5.6 We met the customer where they actually are
**What we did:** the agent connects to a **live Google Sheet** and re-reads it every cycle. Edit a cell,
it notices within seconds.

**Why.** We assumed SAP, then read our own research: mid-market manufacturers run direct-material
sourcing on **spreadsheets and email**, with no dedicated risk function.<sup>[17]</sup> Requiring an ERP
integration would have excluded the entire segment we're selling to.

**Why it's unique:** competitors treat the spreadsheet as a migration problem. For this buyer **the
spreadsheet *is* the ERP**. Time to value goes from a six-month integration to pasting a URL.

---

## 6. Business value

### Per stakeholder

| Stakeholder | Pain today | With KEEL | Value |
|---|---|---|---|
| **Buyer** | 31% of time on manual chasing<sup>[5]</sup>; 40.9h per impact assessment<sup>[1]</sup> | Reads a morning shift report | **~1.5 days/week returned** |
| **Plant Manager** | *"Sir, urgent approval needed"* with no cost or alternatives; >2 days to decide<sup>[7]</sup> | One brief, both futures priced, one click | **Approval latency days → minutes** |
| **Finance** | Expedite spend invisible until the invoice | Cost-of-speed vs cost-of-delay on every decision | **3% vs 10% of logistics spend**<sup>[6]</sup> |
| **Operations** | Stoppages discovered at the empty bin | Detected at the signal | **₹10k–50k/hour avoided**<sup>[2]</sup> |
| **Compliance** | AI deployed by 88%, governed by 12%<sup>[9]</sup> | Every decision reconstructable | **The reason procurement signs** |

### ROI a CFO can check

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

## 7. Market and customer

### The segment is smaller than MSME headlines suggest

India has ~7.85 crore registered MSMEs, but **98.9% are micro**. Only **~4.9 lakh are small and 37,042
are medium**.<sup>[18]</sup> A pitch quoting "75 million MSMEs" as the market is not credible.

**Realistic ICP:** manufacturers at **₹100–1,000 cr turnover, 50+ suppliers, and a production line that
costs real money when it stops** — the medium band plus the top slice of small. **~40,000–60,000 firms
in India**, concentrated where manufacturing is; Maharashtra alone holds ~13% of registrations.

### Beachhead — auto components

| | |
|---|---|
| Industry turnover FY25 | **₹6.73 lakh crore (US$80.2bn)**, +9.6% YoY, 14% CAGR FY20–25<sup>[19]</sup> |
| Organised sector | **830+ ACMA members** = 85% of turnover<sup>[19]</sup> |
| Why this vertical | Highest downtime cost, hardest certification gates (AEC-Q, PPAP), densest supplier networks — **and Pune is a centre of it** |

**Beachhead maths:** 830 ACMA members → 3% in three years → **25 customers × ₹6L = ₹1.5 crore ARR** from
one association's membership list, in one country, in one vertical.

### The category we sit inside

Estimates vary widely by methodology, so we quote the range rather than the flattering end: SCRM
software is put anywhere from **$8.94bn (2025) growing ~21% CAGR** to **$38.51bn growing ~4%**,
depending how the category is drawn.<sup>[20]</sup> Broader SCM software is forecast to add **~$29.6bn
between 2026–2030 at 15.2% CAGR**.<sup>[21]</sup> **The spread itself tells you the category isn't yet
well-defined** — which is where a focused product can draw its own line.

### The three users

**The Buyer — primary user.** 340 part numbers, no analyst. Opens the console once each morning and
reads what already happened; never asks it anything. Her job shifts from *finding out* to *deciding*.
Adoption risk is low — she isn't asked to learn a planning suite.

**The Approver — exception handler.** Never opens the console. Gets one decision brief and clicks once.

**The Supplier — outside the company.** Gets emails, replies. Doesn't know an agent wrote them.

> At a hackathon, **one judge plays all three in five minutes.** That's why each has its own screen.

---

## 8. Pricing and business model

**SaaS, per plant, annual. Priced against downtime avoided, not seats.**

| Tier | Who | Price | Includes |
|---|---|---|---|
| **Pilot** | 1 plant, 1 category | **₹50,000** one-time, 6 weeks | Connect a sheet, run live, measure prevented events |
| **Plant** | 1 site, ≤200 parts | **₹4–8 lakh/year** | Full agent, unlimited suppliers, audit export |
| **Multi-site** | 3+ plants | **₹15–30 lakh/year** | Cross-site transfer, group supplier memory |

**Why this shape:**

- **Per plant, not per seat.** Value scales with lines protected. Per-seat pricing would punish the
  customer for letting more people read the audit trail — the opposite of what we want.
- **A paid pilot, deliberately.** Free pilots don't get staffed. ₹50,000 is small enough for a
  discretionary budget and large enough that someone shows up to the weekly call.
- **It converts on a number, not a feeling.** Six weeks of the Impact screen produces *"KEEL flagged 11
  events, 3 would have stopped a line, ₹X avoided."* That's the renewal conversation.

**Why the unit economics work:** a live-sheet connection instead of an ERP integration means onboarding
in hours, not months. **That is the entire reason this segment is servable at this price point** — the
incumbents can't reach it because their delivery cost exceeds this ACV.

---

## 9. Go-to-market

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
on-prem for enterprises that won't let ERP-adjacent data leave the network

### Why Pune specifically
Not sentiment. The densest concentration of our exact ICP in the country; ACMA gives a warm-intro path
to 830 organised suppliers; and physical presence matters when the objection is *"will this work on my
messy data?"* — because the answer is to sit down and connect their sheet.

---

## 10. Competition

| Category | Who | Strong at | The gap |
|---|---|---|---|
| Planning suites | Kinaxis, o9, Blue Yonder, SAP IBP | Deep planning, enterprise trust | Require the suite. Six-month implementations. Priced far above this segment. |
| SCRM platforms | Resilinc, Everstream, Interos, Z2Data | Broad risk feeds, n-tier mapping | Risk at **entity** level, not part level. Alert, don't act. Enterprise-only. |
| Visibility / control towers | project44, FourKites | Excellent logistics telemetry | Visibility without response — **22% effectiveness**<sup>[8]</sup> |
| Procurement automation | Coupa, Zip, Ivalua | Source-to-pay workflow | Manage the process, not the disruption |
| **The actual incumbent** | **Spreadsheets and email** | Free, flexible, understood | No memory, no verification, no escalation discipline |

### Our honest position

We do not beat Kinaxis at planning and won't try. **We win in a segment none of them serve profitably**,
on a job none of them do:

1. **We compete with Excel, not SAP.** The realistic alternative for our buyer is *nothing* — an easier
   displacement than a platform migration.
2. **We act, we don't alert.** Every category above stops at telling you.
3. **We verify claims.** Nobody else joins the supplier's email to the carrier's record.
4. **We deploy in an afternoon.** Paste a Google Sheets URL. That single fact is why incumbent cost
   structures can't follow us down.

---

## 11. Defensibility

Honest first: **the agent loop is not a moat.** A competent team rebuilds it in a month. What compounds:

| Layer | Why hard to copy | Kicks in |
|---|---|---|
| **Supplier promise-vs-actual memory** | Anyone can buy a supplier catalogue. **Nobody else knows your suppliers' lie rate.** It accrues only by running the loop on your relationships. | Month 3+ |
| **Company-specific approval rules** | Encodes how *this* plant decides. Copying means re-interviewing the customer. | Month 6+ |
| **Operational memory across disruptions** | *"What we did last time, what it cost, whether it worked"* — memory that currently leaves when a buyer changes job | Year 1+ |
| **Learned hedge vocabulary** | Every supplier has their own dialect for "no" | Year 1+ |
| **Integration surface** | Tally, SAP, WhatsApp, carrier EDI — unglamorous, slow, a real barrier once built | Year 2+ |

The early moat is **data you can only get by operating**; the late moat is **switching cost**. Neither
exists on day one and we won't claim otherwise.

---

# Part II — The product

## 12. What it is

**KEEL is an operations controller — not a dashboard, not a chatbot.**

| | Dashboard | Chatbot | **KEEL** |
|---|---|---|---|
| Who starts | you look | you ask | **an event does** |
| Who works | you | you | **it does** |
| While you sleep | nothing | nothing | **it keeps working** |
| Your job | interpret | ask well | **approve the 5% it can't decide** |

You don't chat with autopilot. It flies, and hands you control when something exceeds its authority.

### The five ways you interact — none is a text box

```
1  YOU START IT      pick a scenario, the agent takes over
2  YOU WATCH IT      Run (auto-ticks) or Step (one cycle, so you can read it)
3  IT ASKS YOU       only when a rule forces it — you Approve or Reject
4  YOU DISRUPT IT    inject a hidden test mid-run and watch it recover
5  YOU BECOME        open a supplier's private URL and lie to it
   THE SUPPLIER
```

---

## 13. The twelve modules

Each solves a documented failure. Figures are from real runs.

### M1 · Stock reconciliation
Reconciles three signals — ERP, warehouse-confirmed, implied from elapsed consumption — and uses the
**most pessimistic**.

```
ERP 800 · warehouse 390 · implied 304 (23h stale, 90/day consumed)
→ uses 304, less 150 safety stock = 154 available

Spreadsheet answer  8.9 days   "you're fine"
KEEL answer         1.7 days   line stops Thursday 02:04
```

**A 5× difference, and both are defensible readings of the same data.**

**Why pessimistic is correct, not merely cautious:** the costs are asymmetric. Understating stock costs
a little carrying cost. Overstating costs the plant at ₹10,000–50,000/hour. When the error in one
direction is a hundred times the other, you don't average — you take the floor.

**It separates two ways an order fails**, where most MRP checks only the first:

| | | Caught by |
|---|---|---|
| **Quantity gap** | not enough units by the deadline | everyone |
| **Timing break** | enough arrives, but the line runs dry first | almost nobody |

*A 1,000-unit delivery on the 4th does not save a line that stops on the 3rd.* Production is
continuous; a truck the next morning doesn't undo yesterday's stoppage.

It also reports the shortfall as **234 units, not 700** — we don't need to replace the order, we need to
*bridge the gap*. That distinction is worth ~₹55,000 in avoided emergency purchasing.

### M2 · Commitment parser
A reply counts only with **a specific date AND a specific quantity AND no hedging**.

```
"delivery may be delayed by 5-7 days, trying to resolve, will update soon"
  date none · quantity none · hedges: may, trying, will update, soon, range-not-date
  ✗ NON-COMMITMENT → PO excluded from coverage, forcing follow-up sent

"Confirmed. We will send 600 units on 2026-09-04 by road."
  ✓ FIRM — the plan may be updated on this

"We can allocate 400 units and it should reach you around the 5th."
  ✗ NON-COMMITMENT — a hard number inside soft verbs
```

**The third one is the dangerous shape.** It contains **400 units**, and a number feels like a fact. But
*"can allocate"* isn't reserved, *"should"* isn't will, *"around the 5th"* isn't the 5th. You could hold
that supplier to nothing. **This is the most common way a production plan gets built on sand** — not on
lies, on soft language that reads as hard.

### M3 · Claim verifier
Any claim of material fact is checked against evidence **before** it can change the plan.

```
CLAIM     "the material is already dispatched, vehicle has left our Bhiwandi warehouse"
EVIDENCE  latest scan for PO-7712 = label_created. No pickup. last_movement null.

⛔ CONTRADICTED
   → SUP-21 effective reliability 0.88 → 0.53
   → PO-7712 excluded from coverage
   → contradiction written to permanent supplier memory
   → alternate sourcing CONTINUES
```

**That last line is the rule that matters.** The common failure is an agent that *notices* the
contradiction, records it, and relaxes anyway. Nothing is confirmed until physical movement is.

**Tense is handled.** *"we have dispatched"* is a claim to verify; *"we will dispatch"* is a promise to
check later. An early version used a word boundary on both sides of `dispatch` and silently missed
**every past-tense claim** — the only tense a supplier uses when asserting something already happened.

### M4 · Risk register
The working memory. Not a pipeline — a live list of open risks:

```
RISK-001  COMP-104  CRITICAL
  trigger      Delay on PO-7712 (SUP-21)
  coverage     1.7 days       shortfall 234 units
  stockout     03 Sep 02:04
  exposure     PROD-882 (high, due 06 Sep, ₹24.5L, slips 1.3d)
               PROD-914 (low,  due 08 Sep, ₹4.1L,  slips 1.3d)
  status       investigating
  assumptions  usable_stock:COMP-104 = 304  (implied, TTL 12h)
               SUP-21 revised ETA    = null (email:vague, TTL 4h)
```

Three things fall out for free: **multiple simultaneous disruptions** (six risks opened on cycle one in
testing, unscripted), **replanning** (an assumption dies, the risk reopens), and **prioritisation** —
with a deliberate exception that a risk waiting on a human is *deprioritised*, since it's blocked on
something the agent cannot influence.

### M5 · Recovery allocator — the core
**Recovery is an allocation problem, not a selection problem.** Every RFQ screen ever built answers
*"which supplier do I pick?"*. The real question is *"how do I assemble enough units, in time, within
budget, from certified sources?"*

Toyota recovered from losing 99% of a sole-sourced part by splitting emergency production across
**62 suppliers** in five days. Note the second source existed — Nissin Kogyo — and held 1% of volume.
**A reliable supplier with insufficient quantity is not a solution on its own.**

```
GATE      ✗ SUP-18 — missing Automotive-Grade (₹106/u, 3 days: cheaper AND faster)
          ✗ SUP-63 — 150 available, below its own MOQ of 200

PLAN-003  ₹1,20,000  +13.0% vs baseline  continuity 0.87   ← chosen
            SUP-42 600u @₹132 day 4  +  SUP-37 300u @₹128 day 6
            ↻ PROD-914 delayed 2 days (low priority, frees 180 units)
PLAN-007  ₹1,12,400  −₹7,600            continuity 0.62   (single source)
PLAN-011  ₹1,68,000  +₹48,000           continuity 0.94   (expedited, over threshold)

CHOSE PLAN-003:  +₹7,600 buys +0.25 continuity.
                 PLAN-011's extra +0.07 costs ₹48,000 and needs approval.
```

That last line is the reasoning a good buyer does in their head and never writes down. Here it's
written down with the arithmetic attached.

**Continuity probability** is the differentiator — a seeded Monte Carlo over supplier reliability, 500
runs. Most teams output *a plan*. This outputs *"Plan B is ₹8,000 cheaper but drops continuity from
0.91 to 0.62."*

> **Domain note.** In automotive this isn't a preference. A part qualified to **AEC-Q** and approved
> through **PPAP** can't be swapped freely — any change to silicon, packaging or test flow triggers
> requalification and customer sign-off, typically weeks. The cheap uncertified part isn't a cheaper
> option; it isn't an option.

### M6 · Cost of delay
```
COST OF SPEED
  expedite fee                          ₹12,000
  price premium 900u × (₹136−₹118)      ₹16,200
                                        ────────
                                        ₹28,200
COST OF DELAY
  PROD-882 slips 1.3d → 31h × ₹18,000  ₹5,58,000
  revenue ₹24,50,000 × P(miss) 0.13    ₹3,18,500
                                        ────────
                                        ₹8,76,500
→ Cost of delay exceeds cost of speed by ₹8,48,300. Expediting IS justified.
```
The opposite verdict is equally available. **The agent must be able to say no to spending, and be
right** — 49% of expedite events trace to a planning failure, not a logistics one.<sup>[6]</sup>

### M7 · Escalation brief
The `request_approval` tool **refuses** a brief missing any of seven fields. The agent physically
cannot send a vague alert.

```
APPROVAL REQUIRED                      APR-002 · RISK-001 · PLAN-001

RECOMMEND   Expedite 727 units from Sahyadri Circuits, 1-day delivery
COST        ₹1,64,670   ⚠ ₹14,670 over your ₹1,50,000 limit
IF APPROVED PROD-882 (₹24.5L) and PROD-914 (₹4.1L) both deliver on time
IF REJECTED Stockout 03 Sep 07:38. PROD-882 slips 6.1 days. ₹28,60,000 exposed
CONSIDERED  · PLAN-001 ₹1,52,670 — ₹12,000 cheaper but arrives after stockout
            · Wait for SUP-21 — already vague, stockout in <40 hours
RESIDUAL    SUP-55 execution risk. SUP-21 contradicted a claim today.
```

> Ericsson's failure was exactly this. Information reached the organisation on 17 March; it reached
> someone who could act in early April. **The gap wasn't information. It was escalation quality.**

**Rejecting reopens the risk with an instruction.** In testing the agent returned with the cheaper plan,
then went to chase the incumbent again: *"If they've replied with a firm commitment, I might not need
to expedite at all. It could eliminate the need for any recovery spend."*

### M8 · Supplier memory
```
SUP-21  Deccan Electronics
  promises made 3 · kept 1 · vague responses 2 · contradictions 1
      claim    "material is already dispatched, vehicle has left Bhiwandi"
      evidence latest event label_created, no pickup
  effective reliability 0.53   (catalogue says 0.88)
```
**Effective reliability feeds straight back into continuity probability.** A supplier who lied this
morning makes every plan depending on them score worse this afternoon — immediate and arithmetic, not
a note in a quarterly review.

Every buyer carries this model in their head — *"Deccan always says two days and takes five"* — and it
walks out of the door when they change jobs.

### M9 · Live spreadsheet sync
Most mid-market plants don't have a planning system — they have a workbook. So the workbook *is* the
ERP. Connect a **Google Sheet** by URL (or a local file in dev) and the agent re-reads it every cycle.

It diffs **semantically**, not by hash — a widened column produces nothing; a real change produces
*"COMP-104 usable stock 390 → 95"* and clears the now-stale plans.

Three failure modes are named precisely, because they're what actually happens: **not shared** (Google
returns a sign-in *page* with HTTP 200 — caught by checking the magic bytes, since xlsx is a zip and
always starts `PK`), **bad link**, and **right sheet, wrong tabs** — which connects happily and does
*nothing*, so we refuse it.

### M10 · Email
Real envelopes — addresses, subjects, threading — with a mail client to match.

```
From:    sup21@deccanelectronics.example
To:      procurement@pune-plant-1.example
Subject: Re: Delay on PO-7712 — Motor Driver IC

  Good news, the shipment has been dispatched from our facility…

  ┌────────────────────────────────────────────────────┐
  │ ✗ NON-COMMITMENT — excluded from coverage          │
  │ date — · quantity — · hedging: may, trying, soon   │
  │ ⚠ claims of fact: dispatched — must be checked     │
  └────────────────────────────────────────────────────┘
```
That annotation is the thing no ERP can produce. Delivery stays sandboxed per §18, with an SMTP adapter
behind a flag — the envelope is already real, so enabling delivery is a transport change and nothing
above it moves.

### M11 · Supplier simulation and human takeover

| Persona | Behaviour | Real-world archetype |
|---|---|---|
| `honest` | accurate dates, admits problems early | the good vendor |
| `optimistic` | genuinely believes best case; dates slip repeatedly | **the Philips persona** |
| `evasive` | never commits, always "will update soon" | the one avoiding a hard conversation |
| `deceptive` | claims dispatch with nothing behind it | the docket-without-pickup |

Replies differ every run, so nothing can be hardcoded against them. **Any supplier can be taken over by
a human** at a private URL, with four one-tap presets — **Stall · Lie · Commit · Refuse**. Once a person
replies, the persona goes quiet. **The agent cannot tell the difference.**

Worth noting what happened when the same lie was tried in a scenario where the goods genuinely *had*
been picked up: **the agent did not flag it.** It only fires when evidence actually contradicts. That's
the difference between verification and suspicion.

### M12 · Audit trail, scorecard, counterfactual
Every detection, reasoning step, tool call, contradiction, escalation and replan. An **"Only what
mattered"** toggle strips 40 tool calls to the four lines a manager cares about.

**Why an audit trail isn't paperwork:** supply chain AI is deployed by 88% of firms and governed by
12%.<sup>[9]</sup> No plant manager lets software commit ₹1,68,000 of emergency spend unless they can
reconstruct why afterwards. **It's not a feature — it's the reason procurement signs.**

---

## 14. Traceability: every feature earns its place

| Module | Root problem | Historical proof | Hidden test | Rubric line |
|---|---|---|---|---|
| Perceive loop | detection latency | Ericsson, 17 Mar → Apr | — | Continuity 35% |
| M1 reconciliation | ERP is wrong | DeHoratius & Raman: 65% | #2 | Continuity 35%, Audit 10% |
| M2 commitment parser | soft language read as hard | Nokia vs Ericsson | #1 | Supplier Risk 15%, Recovery 10% |
| M3 claim verifier | claims never checked | label-no-pickup | #8 | Supplier Risk 15% |
| M4 risk register | several fires at once | Layer 3 | — | Continuity 35% |
| M5 constraint gate | cheapest ≠ eligible | Takata; AEC-Q/PPAP | #3 | Supplier Risk 15%, Cost 20% |
| M5 split allocation | selection ≠ allocation | Aisin: 62 suppliers, 5 days | #4, #5 | Continuity 35%, Cost 20% |
| M6 cost of delay | reflexive expediting | 49% planning failures | #7 | Cost 20%, Recovery 10% |
| M7 escalation brief | alerts not decisions | Ericsson's 3-week gap | #9 | Audit 10%, Tool Eff 10% |
| M4 assumption ledger | plans held past expiry | 2021 bullwhip; Renesas | #6, #10 | Recovery 10% |
| M8 supplier memory | knowledge walks out | Nokia's supplier pressure | #1, #8 | Supplier Risk 15% |
| M12 audit ledger | 88% deploy / 12% govern | IDC 2026 | — | Audit 10% |

**Reverse check — all 10 hidden tests covered, no gaps.** Every rubric line has at least two modules
behind it.

---

## 15. The screens

### Mission Control `/`
```
┌────────────────────────────────────────────────────────────┐
│  Mission Control                                           │
│  ┌──── THE PLANT, BEFORE ANYTHING GOES WRONG ────────────┐ │
│  │ Pune-Plant-1 │ COMP-104 │ 390 units │ PROD-882        │ │
│  │              │ Motor    │ 90/day    │ 06 Sep · ₹24.5L │ │
│  └────────────────────────────────────────────────────────┘ │
│  CHOOSE A DISRUPTION                                       │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐                       │
│  │ S1      │ │ S2      │ │ S3      │   … 7 cards           │
│  │ Baseline│ │ Phantom │ │ Adversa-│                       │
│  │  delay  │ │inventory│ │  rial   │                       │
│  │         │ │   #2    │ │   #8    │                       │
│  └─────────┘ └─────────┘ └─────────┘                       │
│  Seed [42] [⟳ New seed]          [ ▶ Start S7 ]           │
└────────────────────────────────────────────────────────────┘
```
Chips carry the hidden-test numbers from the brief, so a judge can pick the test they want to see. The
seed box exists for one moment: *"is this hardcoded?"* → randomise in front of them.

### Agent Console `/run/[id]` — the product
```
┌──────────────────────────────────────────────────────────────────────────┐
│ ⏱ 01 Sep 14:35  CYCLE 9  TOOLS ▓▓▓▓▓░░░ 23/60  ₹0/₹5,00,000              │
│ [▶ RUN] [⏸ PAUSE] [⏭ STEP]                  [ ⚡ INJECT DISRUPTION ▾ ]    │
├──────────────────────────────────────────────────────────────────────────┤
│ ▸ SHIFT REPORT — while you were away                                     │
│   6 risks detected · 2 stock records wrong · 1 supplier claim disproved  │
├────────────────────┬─────────────────────┬───────────────────────────────┤
│ AGENT ACTIVITY     │ RISK REGISTER       │ DECISIONS                     │
│ what it did & why  │ what is at stake    │ [Plans] Messages Rejected     │
├────────────────────┼─────────────────────┼───────────────────────────────┤
│ CYCLE 9     14:35  │ ┌─────────────────┐ │ ┌───────────────────────────┐ │
│ 💭 The supplier    │ │RISK-001 CRITICAL│ │ │ PLAN-003     ✓ CHOSEN     │ │
│ claims dispatch    │ │ COMP-104        │ │ │ cost        ₹1,20,000     │ │
│ but I have not     │ │ cover    1.7 d  │ │ │ vs baseline    +13.0%     │ │
│ verified it. I     │ │ short    234 u  │ │ │ continuity       0.87     │ │
│ expect the scan    │ │ stockout 03 Sep │ │ │ SUP-42  600u  day 4       │ │
│ record to show     │ │                 │ │ │ SUP-37  300u  day 6       │ │
│ whether goods      │ │ PROD-882  high  │ │ │ ↻ PROD-914 delay 2d       │ │
│ actually moved.    │ │  slips 1.3d     │ │ │ ▸ show the maths          │ │
│                    │ │  ₹24.5L at risk │ │ └───────────────────────────┘ │
│ 🔧 get_shipment    │ └─────────────────┘ │ ┌───────────────────────────┐ │
│    _events PO-7712 │ ┌─────────────────┐ │ │ ✗ SUP-18 REJECTED         │ │
│                    │ │RISK-002  MEDIUM │ │ │ quality 0.71 < 0.85       │ │
│ ⛔ CONTRADICTION   │ │ COMP-207        │ │ │ was cheaper AND faster    │ │
│ label_created, no  │ │ cover 6.2 d     │ │ └───────────────────────────┘ │
│ pickup. SUP-21     │ └─────────────────┘ │                               │
│ 0.88→0.53.         │                     │                               │
│ Sourcing CONTINUES.│ 2 open · 0 resolved │                               │
└────────────────────┴─────────────────────┴───────────────────────────────┘
```

**Why exactly three columns:** *what is it doing and why?* · *what's at stake?* · *what are the options
and what got rejected?* Those are the three questions a buyer has, in that order.

**Why STEP matters more than RUN.** On stage you press Step at the moment the supplier claims dispatch,
and the room reads the agent's reasoning *before* it acts. That pause is the difference between "a log
scrolled past" and "the agent didn't believe him."

### Approval Inbox `/run/[id]/approvals`
The seven-field brief above, with **Approve** / **Reject** buttons. Rejecting reopens the risk — you
watch it find something under the threshold.

### Mail `/run/[id]/mail`
Inbox / sent / all, threaded, real envelopes, with the agent's verdict stapled under every inbound
message.

### Supplier Portal `/supplier/[token]`
```
   ┌────────────────────────────┐   Mobile-first. Open on a phone,
   │  You are                   │   hand it to a judge mid-demo.
   │  DECCAN ELECTRONICS        │
   │  SUP-21                    │   "Answer however you like — stall,
   ├────────────────────────────┤    promise something you cannot keep,
   │  ← KEEL  14:20             │    or claim the shipment left when it
   │  Confirm a specific date   │    did not. The agent cannot tell you
   │  and quantity for PO-7712  │    apart from the simulated supplier."
   │                            │
   │  → YOU  14:31              │
   │  The shipment has been     │
   │  dispatched.               │
   ├────────────────────────────┤
   │ [Stall][Lie][Commit][Refuse]│
   │ ┌────────────────────────┐ │
   │ │ Reply as the supplier… │ │
   │ └────────────────────────┘ │
   │      [   SEND REPLY   ]    │
   └────────────────────────────┘
```

### ERP Records `/run/[id]/erp`
```
PO         Component  Supplier  Qty   Value      Due     Status   Counted?
PO-7712    COMP-104   SUP-21    1000  ₹1,18,000  04 Sep  delayed  [excluded]
PO-9006 ✦  COMP-104   SUP-63    650   ₹80,600    03 Sep  open     [counted]
PO-9007 ✦  COMP-104   SUP-37    150   ₹19,200    07 Sep  open     [counted]
```
✦ = written by the agent. Four tabs, plus the live Google Sheets connection panel. The Suppliers tab
shows SUP-21's reliability as **0.53** with the original 0.88 struck through.

### What it prevented `/run/[id]/impact`
Side-by-side counterfactual, plus a module-by-module list of what each part caught and **what happens
if you remove it**.

### Audit & Score `/run/[id]/audit`
Decision trail with an **"Only what mattered"** filter, the rubric computed live, and JSON export.

---

## 16. Design system

```
#FBEFEF  ████  page background         --bg
#FFFFFF  ████  cards, panels           --surface
#FFE2E2  ████  raised rows, chips      --surface-2
#F5CBCB  ████  borders, dividers       --border
#C5B3D3  ████  PRIMARY — the agent     --accent
#5B4A73  ████  accent text             --accent-ink
#2E2733  ████  body text               --ink

semantic, desaturated to sit inside the palette rather than fight it
#5E8B76  ████  ok / safe / approved
#B8873F  ████  warning / discrepancy
#B85C60  ████  critical / contradiction / rejected
```

**The rule:** lavender `#C5B3D3` means *the agent did this* — primary buttons, agent activity, focus
rings. Pinks carry data surfaces. Semantic colour marks state only, never decoration.

---

## 17. User journeys

**The buyer, every morning (2 min)** — opens the console, reads the shift report, checks anything
flagged, approves nothing because nothing crossed the limit, closes the tab.

**The plant manager, twice a month (30 sec)** — badge appears, reads the brief, clicks.

**The full loop, as it actually ran:**
```
08:40  SIGNAL     SUP-21: "may be delayed by 5-7 days, trying to resolve"
08:40  M2 parses  ✗ NON-COMMITMENT → PO-7712 excluded from coverage
08:40  M1 recalcs ERP 800 / warehouse 390 / implied 304 → uses 304
                  ⚠ signals disagree by 496 units. 1.7 days of cover.
08:40  M4 opens   RISK-001 CRITICAL — PROD-882 ₹24.5L slips 1.3d
08:45  Agent emails SUP-21 demanding a specific date AND quantity
09:10  M5 sources in parallel — it does not wait for the reply
                  ✗ SUP-18 rejected — no Automotive-Grade (cheaper AND faster)
                  PLAN-003 ₹1,20,000 continuity 0.87  ← 2 suppliers + reschedule
11:20  SUP-21: "shipment has been dispatched"
11:25  M3 checks  ⛔ label_created. No pickup. Goods have not moved.
                  reliability 0.88 → 0.53 · sourcing CONTINUES
11:30  M6 prices  speed ₹28,200 vs delay ₹8,76,500 → justified
11:35  Under ₹1,50,000 → agent acts alone. 2 POs raised, 1 order rescheduled.
11:35  M8 remembers SUP-21: 1 contradiction, 2 vague replies, 0.53
```
**Under three hours, mostly waiting on a supplier.** Priya's version took eight days and stopped the
line.

---

# Part III — The engineering

## 18. Architecture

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
│                              │                                     │
│  SOLVE   coverage · recovery · costOfDelay · claims   (pure TS)    │
│  SIM     seed · personas · injections · mail                       │
│  IO      spreadsheet · sheetSync                                   │
│  STORE   supabase │ redis │ memory   (one interface)               │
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

## 19. Where the LLM sits

**Six steps. Exactly one is the model.**

```
1  PERCEIVE   TypeScript   re-read the sheet, deliver POs, reconcile stock,
                           parse mail, update the risk register
2  SELECT     TypeScript   pick the most urgent open risk
╔═══════════════════════════════════════════════════════════╗
║ 3  REASON     ★ LLM ★    "which ONE tool next, and why?"   ║
╚═══════════════════════════════════════════════════════════╝
4  GOVERN     TypeScript   refuse a repeat, feed that back as feedback
5  ACT        TypeScript   run the tool, advance the clock
6  RECORD     TypeScript   append to the audit trail          ↺
```

**Used for:** reading a hedged email, deciding a claim is worth verifying, choosing among 15 tools,
writing an email that forces a real date, judging whether a trade-off needs sign-off.

**Forbidden:** coverage days, split allocation, cost totals, continuity probability.

**Economics reinforce it:** solvers cost **0** simulated minutes; actions cost 5–30. **Thinking is free;
committing costs time** — exactly as in a real plant. With a hard 60-call budget, that produces genuine
tool discipline rather than hoped-for discipline.

**A real trace, unedited:**
```
c1  get_messages           "check if there are messages from SUP-21 containing claims"
c2  send_supplier_message  "a firm date from the incumbent is often cheaper than any alternate"
c3  solve_recovery         "the three best plans ranked by continuity and cost"
c4  get_shipment_events    "verify the shipment status before relying on their assurances"
    ⛔ CONTRADICTION
c5  cost_of_delay          "before executing, check whether expedite is justified"
```
Nobody wrote that order.

---

## 20. Technical decisions and why

| Decision | Why | What it bought |
|---|---|---|
| **One tick = one HTTP request** | A long-running loop times out on serverless and isn't resumable | No timeouts, resumable runs, and the console shows the agent **visibly thinking one step at a time** rather than dumping a wall of text |
| **Deterministic solvers as tools** | 55% of scoring is numeric; a hallucinated number is fatal | Verifiable, unit-testable arithmetic |
| **Risk register, not a workflow** | The brief punishes hardcoded scenario branches | Multiple simultaneous disruptions and replanning fall out for free |
| **jsonb document per run** | Tens of records, read-modify-write per cycle | No migrations; the shape genuinely is one document |
| **Store behind an interface** | Dev shouldn't need infrastructure | Supabase → Redis → memory by env, with graceful degradation |
| **LLM behind a provider adapter** | Model choice shouldn't be load-bearing | Swapping vendor is an env change |
| **Seeded RNG everywhere** | A demo mustn't vary because Monte Carlo drew differently | Byte-identical replays |
| **In-process concurrency gate** | The endpoint caps at 10 in-flight and answers 429 — sometimes dressed as 400 | Discovered in testing, not on stage |
| **Three-tier prompt fallback** | Untrusted supplier text can trip the safety classifier and poison the rolling window | The agent degrades to a numeric-only brief rather than dying |
| **Ground truth never leaves the server** | A judge opening DevTools should find nothing the agent didn't work for | `_physicalStock` and `_persona` stripped at the API boundary |

---

## 21. Stack and dependencies

### Runtime — six dependencies

| Package | Version | Role |
|---|---|---|
| `next` | ^16.3 | App Router — UI and API in one deployable |
| `react` / `react-dom` | ^19.2 | UI |
| `@supabase/supabase-js` | ^2.112 | Postgres client |
| `@supabase/ssr` | ^0.12 | Cookie-based session handling |
| `exceljs` | ^4.4 | xlsx read/write |
| `zod` | ^4.4 | Runtime schema validation |

### Development
`typescript ^7.0` · `tailwindcss ^4.3` + `@tailwindcss/postcss` · `tsx ^4.23` ·
`@types/{node,react,react-dom}`

We removed the Anthropic SDK once the provider adapter made it dead weight — **the fewer things in the
tree, the fewer things break at 2am.**

### External services

| Service | Role | Failure mode |
|---|---|---|
| **Azure AI Foundry — Kimi K2.5** | The planner | Retries, concurrency gate, three-tier prompt fallback |
| **Supabase Postgres** | Run persistence | Falls back to memory with a warning rather than 500ing |
| **Google Sheets** | Live customer data | Named errors for unshared / wrong-tab / bad-link |
| **Resend** *(optional)* | Real mail delivery | Off by default; sandbox thread remains source of truth |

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
                63 files  8,552 lines
```

---

## 22. Data model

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

Scalars are duplicated out of the jsonb **only** so the run list sorts without loading every state blob.
`user_id` is present and nullable, so adding auth later is a policy swap, not a migration.

**Inside `state`:** components · suppliers · purchaseOrders · shipmentEvents · productionOrders · budget
· messages · risks · plans · approvals · audit · supplierMemory · sheet · baseline.

**Ground truth fields** (`_physicalStock`, `_persona`, `_trueLeadTimeDays`) exist in the DB and are
**stripped at the API boundary** — the simulation can lie to the agent the way a real ERP and a real
supplier do.

---

## 23. The tool interface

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

Two enforcement points: `request_approval` **refuses** an incomplete brief, making escalation quality
structural rather than hoped-for; and errors **steer** rather than merely refuse — a dead plan id
returns what *is* available and what to do next.

---

## 24. Core algorithms

### Coverage with reconciliation
```
candidates = [erp.currentStock, erp.usableStock, impliedFromUsage]
stock      = min(candidates)                    ← PESSIMISTIC, always
discrepancy= max(candidates) − stock            ← >0 raises severity
coverage   = (stock − safetyStock) / dailyUsage
inbound    = openPOs.filter(trusted)            ← untrusted POs excluded
```

### Recovery allocation
```
1 CONSTRAINT GATE   certs · quality · MOQ — before any cost consideration
                    every rejection recorded WITH ITS REASON
2 DEMAND TIMELINE   feasible ⟺ supply ≥ demand on EVERY day, not just at the deadline
3 ENUMERATE         k=1..3 suppliers × expedite on/off × demand-side variants
                    (splitting is not a special case; k=1 is a single supplier)
4 RANK              0.60·continuity − 0.30·normCost − 0.10·concentration
```

### Continuity probability
```
pOnTime  = supplier.reliabilityScore
pOnTime *= 0.85 if the supplier contradicted itself this run
Monte Carlo, 500 seeded runs: simulate arrivals, check supply ≥ demand daily
continuity = fraction of runs with no stockout
```

### Cost of delay
```
costOfSpeed = expediteFees + (premiumPrice − baseline) × qty
costOfDelay = downtimeHours × rate + revenueAtRisk × P(miss)
expedite ⟺ costOfDelay > costOfSpeed     — always return BOTH numbers
```

### Commitment parsing
```
firm ⟺ specific date AND specific quantity AND no hedge markers
hedges = {may, might, trying, hope, should, approximately, around,
          "will update", "as soon as", "working on it", ranges like "5-7 days"}
```

---

## 25. Security and governance

| Control | Implementation |
|---|---|
| **Spend authority** | Hard threshold; `execute_plan` refuses above it without an approval record |
| **Prompt injection** | Supplier text sanitised before reaching the model; instruction-shaped phrases redacted |
| **Ground-truth isolation** | Hidden fields stripped at the API boundary |
| **Audit** | Every decision recorded with reasoning; exportable JSON |
| **Secrets** | Env only; `.env.local` gitignored; verified no keys in the repo |
| **Mail safety** | Delivery off by default; when on, only ever to an address the operator owns — never one from the supplier table |
| **RLS** | Enabled on `runs`. **Currently `using (true)`** for the demo; owner-scoped policy written and commented in the migration |

**Known and stated:** with the publishable key and open RLS, anyone with the URL can read or write any
run. Correct for a hackathon, wrong the moment real supplier data lands. **A deliberate, documented
trade rather than an oversight.**

---

# Part IV — Proof

## 26. Validation

### Long-run shakedown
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
| **Governor was a no-op loop** — blocking ended the cycle unchanged, so the next cycle made the identical choice | one tool called **14×**, 15 cycles wasted | refusal fed back as feedback; second refusal removes the tool from the schema |
| **Solvers unblockable** — the check keyed on clock cost, and solvers cost zero by design | `compute_coverage` ran 4× identically | keyed on whether a tool mutates the world |
| **Replanning never fired** — 12h TTL vs **1.2h of sim clock over 35 cycles** | **10% of the rubric scoring zero** | injections invalidate assumptions directly |
| **Safety classifier rejected our own prompts** — untrusted supplier text in a long prompt, rolling window poisoned every later call | 6 consecutive cycles died | keep raw third-party text out; sanitise; three-tier fallback |
| **Fallback wired to one call site of two** — the governor's retry called the planner bare | fixed the crash, next run died identically | one guarded door, reason written into the comment |
| **Plans destroyed on injection while the agent still referenced them** | 5 cycles chasing a dead plan id | the refusal now names what *is* available |
| **`create_po` advertised but never implemented** | wasted calls | removed; `execute_plan` is the path |

Plus a concurrency gate — the endpoint caps at 10 in-flight and answers 429 **sometimes dressed as a
400**, which cost an hour chasing a model problem that was our own overlapping test runs.

### We found our own scorer was measuring the wrong thing
Tool Efficiency was `(1 − calls/budget)` — it rewarded **making fewer calls**. Since the loop makes one
call per cycle, the number is fixed by run length. **Fixing eleven wasted calls moved the score by
zero.** Rewritten to measure waste:
```
Same seed, same 28 cycles:
  BEFORE  0.56   16/28 productive · 8 refused
  AFTER   0.76   23/28 productive · 1 refused
```
The one surviving refusal is a legitimate exploratory miss, not a bug.

### Other checks
`scripts/test-claims.ts` — **7/7**, including past/future tense and Indian-English phrasing ·
`npm run typecheck` clean · production build clean, 25 routes · **Supabase persistence verified across a
server restart** · human-lie-through-portal verified end to end · Google Sheets round trip verified
against a real sheet.

---

## 27. Requirement coverage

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
| 5.1–5.10 | All required tools and data | 10/10, plus 5 extra |
| 10 | MVP core requirements | 13/13 |
| 12 | Layer 3 depth | 6/6 — multiple simultaneous disruptions, split orders, production rescheduling, misleading claims, supplier memory, partial/staged shipments |

---

## 28. Scenarios and hidden tests

| ID | Scenario | Hidden tests |
|---|---|---|
| S1 | Baseline: SUP-21 delays PO-7712 by 5–7 days | core loop |
| S2 | Phantom inventory: ERP 800, usable 390 | #2 |
| S3 | Adversarial: "dispatched" + only `label_created` | #8 |
| S4 | Quality trap: cheapest alternate lacks Automotive-Grade | #3 |
| S5 | Approval wall: only feasible plan exceeds the limit | #9 |
| S6 | Twelve-hour cliff on a high-priority line | #4, #5, #6 |
| **S7** | **Compound: phantom stock + a liar + a priority flip** | **Layer 3** |

**Injectable live from the console:** supplier reneges (#1) · stock correction (#2) · demand spike +40%
(#6) · expedite withdrawn (#7) · priority flip (#10) · second component critical (Layer 3).

**Anti-hardcoding proof:** `?seed=` randomises component IDs, supplier names, thresholds and injection
timing. Run a fresh seed in front of the judges — nothing else answers that question as convincingly.

---

## 29. Deployment

**Vercel.** One deployable; Supabase and the model are managed.

**Serverless sizing:** worst-case cycle was 89s against a 60s function cap. Reduced to **46s worst,
~20s typical** by cutting the planner budget 3000 → 1600 tokens, request timeout 90s → 35s, and retries
3 → 2 — *the retry budget is sized to the deadline rather than to optimism.*

**Why not Kubernetes:** there is one deployable, and Supabase and the model are already managed. K8s
buys unlimited execution time, real background workers and on-prem — none needed yet. **When an
enterprise demands on-prem, that's the trigger**, and it'll be a week of work funded by a customer.

---

## 30. Running it

```bash
npm install
cp .env.example .env.local          # LLM + Supabase credentials
# paste supabase/migrations/0001_runs.sql into the Supabase SQL editor
npm run dev                         # http://localhost:3000
```

Open **http://localhost:3000** → **S7 Compound** → **Run**.

```bash
node scripts/shakedown.mjs 28 4471 S7   # long-run health check
npx tsx scripts/test-claims.ts          # claim parser tests (7/7)
npm run typecheck
```

---

# Part V — Presenting it

## 31. Demo script

> **The one idea that makes it feel real: do not start the run on stage.**
>
> The product isn't something you sit and watch. It works overnight and you read what it did in the
> morning. If the first thing judges see is you clicking Step, it looks like a toy you're operating. If
> the first thing they see is a console **already full of work done at 3am**, it looks like software
> that runs a plant.

### Setup, 10 minutes before
1. Mission Control → **S7 Compound** → **⟳ New seed** → write the number on your hand
2. **▶ Run** ~10–14 cycles until the shift report shows a contradiction caught → **⏸ Pause**
3. Phone A → `/run/<id>/suppliers` → copy the **SUP-21** link → open → lock
4. Phone B → `/run/<id>/approvals` → lock
5. Laptop tabs left to right: **Console · Mail · Impact · ERP · Audit**

### The beats

**0 · The hook — 30s.** Don't touch the laptop.
> *"On the 17th of March 2000, lightning hit a Philips chip plant in Albuquerque. Philips told its
> customers: about a week. Nokia didn't believe it. Ericsson did — and lost two point three four
> billion dollars. Same fire, same supplier, same sentence."*

**1 · "This ran overnight" — 45s.** Gesture at the shift report. Click nothing.
> *"Everything on this screen happened overnight. Nobody was at this desk. This isn't a dashboard I'm
> driving — it's a shift report."*

**2 · The ERP was lying — 50s.** Scroll to the discrepancy card.
> *"SAP said 800. Warehouse said 390. Twenty-three hours had passed, so implied was 304. Three systems,
> three answers. It took the lowest. A spreadsheet says 8.9 days — you'd go home. Real number: 1.7."*

**3 · It communicates by email — 40s.** Switch to Mail, point at the red annotation.
> *"Non-commitment. No date, no quantity, hedging. Every ERP files that as 'supplier responded'. This
> one files it as nothing."*

**4 · It decides what to do next — 40s.** Point at an italic reasoning card.
> *"That's the model's actual reasoning before it acted. No fixed script."*

**5 ★ · The lie — 90s. The moment.** Hand Phone A to a judge.
> *"You're Deccan Electronics. One of those buttons says Lie. Press it — or type your own."*

Press **Step** twice. When the red card lands:
> *"The supplier said dispatched. The carrier record says a label was created and nothing was ever
> collected. Reliability cut 0.88 to 0.53. And it did not stop looking for alternatives. That's the
> Ericsson decision. And you typed that — nobody scripted it."*

**6 · Don't expedite, split — 60s.** Plans tab.
> *"Look at what it rejected first. Cheaper AND faster — rejected on certification. Takata chose the
> cheaper propellant. Then what it chose: two suppliers plus delaying a low-priority order. And every
> plan carries a probability, not just a price."*

**7 ★ · The approval — 70s.** Hand Phone B to a *different* judge.
> *"You're the plant manager. Normally you'd get a WhatsApp saying 'sir urgent approval needed'. Read
> what you got instead. Press Reject."*

Step twice.
> *"It didn't give up and it didn't ask you again. It came back with a cheaper plan under your limit."*

**8 ★ · Break it — 50s.** Open Inject, **let a judge choose**.
> *"Every one of these is a hidden test from the brief. Pick one."*

**9 · What it prevented — 50s.** Impact tab.
> *"This isn't a marketing slide. It's computed from the same starting position the agent saw."*

**10 · Prove it, score it — 55s.** ERP → Audit → tick *"Only what mattered"*.

**Close — 25s.**
> *"Eight point seven hours to detect, forty point nine to understand. This did it in minutes and
> showed its working. Eighty-eight percent of companies have deployed supply chain AI. Twelve percent
> can govern it. Nokia or Ericsson. This is how you make sure you're Nokia."*

**Total: ~9 minutes.** A 6-minute version merges beats 3+4 and 9+10. **Keep all three ★ beats.**

---

## 32. Making it interactive

Ranked by impact per second.

1. **Hand over the phone, twice** ★★★ — a judge lies and gets caught; a judge rejects a plan and watches it recover. Two moments where **they act and the system responds**.
2. **Fresh seed in front of them** ★★★ — *"anyone want to pick a number?"* Kills the hardcoding question permanently.
3. **Ask them to predict, then reveal** ★★ — *"ERP says 800, we burn 90/day — how many days?"* Someone says nine. Then show 1.7. **Being wrong out loud beats you asserting it.**
4. **Let them choose the injection** ★★ — you're not steering the outcome.
5. **Free-text the lie** ★★ — better than the preset. When it catches phrasing you never wrote, the point is unarguable.
6. **Offer to break it** ★ — the offer alone signals confidence.

### Counterfactual one-liners, for when a judge looks unconvinced

| Feature | *"Without it…"* |
|---|---|
| Stock reconciliation | "You plan on 800 units and find out Thursday when the bin is empty." |
| Commitment parser | "'About a week' gets believed. That's the $2.34 billion." |
| Claim verifier | "You stand down sourcing on a docket that was never collected." |
| Constraint gate | "You sort by price and put an uncertified part in a brake system. Takata." |
| Split allocation | "One vendor covers everything, or you concentrate all the risk on the supplier who just failed you." |
| Cost of delay | "You expedite by reflex. Half of all emergency freight is a planning failure." |
| Escalation brief | "'Sir, urgent approval needed.' Two days to a decision while the line is down in twelve hours." |
| Replanning | "A correct decision held past its expiry. 2020 chip cancellations — $210 billion." |
| Audit trail | "88% have deployed supply chain AI. 12% can govern it. No plant manager signs without this." |

### If something breaks

| Problem | Say | Do |
|---|---|---|
| A cycle hangs | *"That call is retrying — meanwhile, look at what it already found"* | Keep talking, scroll the feed |
| Judge won't take the phone | *"I'll be the supplier then"* | Press **Lie** yourself |
| Contradiction doesn't fire | *"Tracking shows the goods genuinely moved — it only flags when evidence contradicts. That's verification, not suspicion."* | Press **Lie** again |
| No approval pending | *"It solved that one inside its authority. Here's one from earlier."* | `/approvals` |
| Wifi dies | *"Let me show you the recording"* | Backup video |

---

## 33. Questions you will get

**"Is this hardcoded?"**
> *"Change the seed."* Do it in front of them.

**"Could the LLM be making the numbers up?"**
> *"It's not allowed to do arithmetic. Coverage, allocation and cost are deterministic TypeScript it has
> to call — the system prompt says that in those words. Fifty-five percent of your rubric is numeric;
> we weren't going to let a model guess at it."*

**"What if the supplier is telling the truth?"**
> *"Then it doesn't flag them. We tested exactly that — the same lie in a scenario where the goods
> really had been picked up, and it stayed quiet. Verification, not suspicion."*

**"Why no chat interface?"**
> *"The brief rules one out, and it's right to. A chatbot waits for you to ask. This starts when the
> email arrives and works while you're asleep. You don't chat with autopilot."*

**"Is the email real?"**
> *"The envelope is — real addresses, subjects, threading. Delivery stays in the sandbox because §18
> requires it. There's an SMTP adapter behind a flag; turning it on is a transport change."*

**"Who buys this?"**
> *"Head of Procurement at a mid-market manufacturer. No risk function, hundreds of suppliers,
> spreadsheets and email. Pune is full of them."*

**"What's your moat?"**
> *"On day one, none — and I'd distrust anyone who claims otherwise. What compounds is supplier
> promise-vs-actual memory. Anyone can buy a supplier catalogue; nobody else knows your suppliers' lie
> rate, and that only accrues by running the loop."*

---

## 34. Roadmap

| When | What | Commercial reason |
|---|---|---|
| **Now** | Scheduled runs so the agent works unattended | Today the browser drives each tick. This makes *"it works overnight"* literally true — the core promise. |
| **Q1** | WhatsApp supplier channel | Where Indian suppliers actually are; removes the main adoption objection |
| **Q1** | Tally + SAP B1 connectors | Unlocks buyers who have an ERP and won't move to a sheet |
| **Q2** | Multi-site inventory transfer | Moves ACV from ₹6L to ₹20L+ |
| **Q2** | Learned hedge vocabulary per supplier | First compounding data asset |
| **Q3** | Pharma vertical pack | Second market, same shape |
| **Q4** | On-prem deployment | Unblocks enterprises that won't send ERP data to the cloud |

### What production would need beyond this
ERP connectors · real IMAP/WhatsApp · carrier EDI · a hedge vocabulary learned per supplier ·
multi-site · auth with row-level security.

---

## 35. Risks

| Risk | Real? | Mitigation |
|---|---|---|
| Buyers don't trust an agent to spend money | High | Hard threshold, complete audit trail, advisory-only pilot start |
| Customer data messier than our demo | High | It's the *premise*, not a risk — reconciliation exists because data is bad. Messy tab names need per-customer handling. |
| Long manufacturing sales cycles | Medium | ₹50k pilot comes from discretionary budget, skips procurement |
| Incumbents move down-market | Medium | Their delivery cost exceeds our ACV — structural, but not permanent |
| LLM cost per cycle at scale | Medium | Solvers are free; only the planner calls the model |
| Prompt injection via supplier text | Real | Sanitised before the model; the agent cannot spend above threshold regardless of what it's told |
| Open RLS on a public URL | Real, today | Owner-scoped policy written and ready; ships with auth |

---

## 36. References

1. Supply Chain 24/7 — [Supply chain disruptions are quietly hurting company revenue](https://www.supplychain247.com/article/supply-chain-disruption-delays-revenue-loss-study) *(8.7h detect / 40.9h quantify)*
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

<div align="center">

---

### Same fire. Same supplier. Same sentence.
### Nokia or Ericsson.

**This is how you make sure you're Nokia.**

</div>
