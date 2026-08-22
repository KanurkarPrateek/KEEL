# KEEL — Demo Script

**Two versions.** The **Full Run (9 min)** demonstrates every capability in §4.1–4.10 with nothing
skipped. The **Tight Run (6 min)** is the same story with three beats compressed, for when the slot
is short. Beats marked ★ are audience moments — do not cut those.

---

## The one idea that makes it feel real

> **Do not start the run on stage.**

The product is not something you sit and watch. It works overnight and you read what it did in the
morning. If the first thing judges see is you clicking Step, it looks like a toy you are operating.
If the first thing they see is a console **already full of work done at 3am**, it looks like software
that runs a plant.

Start the run before you walk up. Arrive as a buyer arrives — at 08:40, to a screen that has been busy.

---

## Setup — 10 minutes before

| # | Do | Why |
|---|---|---|
| 1 | Laptop → Mission Control → **S7 Compound** → **⟳ New seed** → write the number on your hand | A fresh seed answers "is this hardcoded?" before it is asked |
| 2 | **▶ Run** until the shift report shows a contradiction caught and ideally an approval pending (~10–14 cycles) | This is your "overnight" |
| 3 | **⏸ Pause** | You control the pace from here |
| 4 | Phone A → `/run/<id>/suppliers` → copy **SUP-21 Deccan Electronics** link → open → lock | The judge's supplier phone |
| 5 | Phone B → `/run/<id>/approvals` → lock | The plant manager's phone |
| 6 | Laptop tabs, left to right: **Console · Mail · Impact · ERP · Audit** | You will move left to right, once |
| 7 | Laptop back on **Console** | Your opening frame |

**Backup:** have the recording ready and the seed written down.

---

## Capability checklist — tick these off as you go

Nothing here is optional. Every one is named in the brief.

| § | Capability | Beat | What the judge sees |
|---|---|---|---|
| 4.1 | Autonomous monitoring | 1 | Shift report + 6 risks found unattended |
| 4.5 | Inventory & production reasoning | 2 | 8.9d → 1.7d, three stock signals reconciled |
| 4.4 | Supplier communication | 3 | **Mail screen** — real headers, real threads |
| 4.2 | Dynamic task decomposition | 4 | Reasoning cards, no fixed script |
| 4.3 | Tool selection | 4 | Targeted calls + a blocked redundant one |
| — | Adversarial claim handling | 5★ | A judge lies; the agent refuses it |
| 4.6 | Supplier & RFQ evaluation | 6 | Three ranked plans + rejections with reasons |
| 4.7 | Constraint & resource management | 6 | Certification gate, MOQ, budget & tool gauges |
| 4.9 | Human escalation | 7★ | Seven-field brief, a judge decides |
| 4.8 | Replanning & recovery | 8★ | A judge picks the disruption; agent recovers |
| — | Counterfactual | 9 | **Impact page** — ₹5.8L avoided, computed |
| — | ERP writes | 10 | Rows marked ✦ |
| 4.10 | Audit trail | 10 | Decision trail + rubric score |

---

# FULL RUN — 9 minutes

## BEAT 0 · The hook — 30s
**Do:** stand away from the laptop. Don't touch it.

> "On the 17th of March 2000, lightning hit a Philips chip plant in Albuquerque. Fire was out in ten
> minutes. Philips told its customers: **about a week**.
>
> Two customers got that same sentence. **Nokia** didn't believe it — pushed for daily updates, had
> two other fabs rescheduled within days. **Ericsson** believed it. Their division head engaged three
> weeks later. **Two point three four billion dollars.** They left the phone business.
>
> Same fire. Same supplier. Same sentence. The difference was whether one person treated 'about a
> week' as information or as a placeholder.
>
> We built the Nokia response, in software, for companies that can't staff a Nokia."

---

## BEAT 1 · "This ran overnight" — 45s · **§4.1**
**Do:** turn to the laptop. Point at the **shift report**. Click nothing.

> "Tier-1 auto supplier outside Pune. One buyer, three hundred and forty part numbers.
>
> At 6pm yesterday a supplier emailed to say a delivery *may* be delayed by five to seven days.
>
> Everything on this screen happened overnight. Nobody was at this desk."

**Read the shift report aloud:**

> "Six risks detected. Two stock records found wrong. Two evasive supplier replies. One supplier
> claim disproved. It found five more problems while working the first one."

**The framing line — this is the one that lands:**

> "This isn't a dashboard I'm driving. It's a **shift report**. I'm arriving at 8:40 to read what
> already got done."

---

## BEAT 2 · The ERP was lying — 50s · **§4.5**
**Do:** scroll the activity feed to the earliest cycles. Point at the discrepancy card.

> "First thing it did was refuse to believe the inventory system.
>
> SAP said eight hundred units. Warehouse said three hundred and ninety — a lot got quarantined and
> nobody updated the record. Twenty-three hours had passed, so the implied number was three hundred
> and four.
>
> Three systems, three answers. **It took the lowest.**"

**Point at RISK-001's coverage:**

> "Spreadsheet says eight point nine days. You'd go home. Real number: **one point seven**. The line
> stops Thursday morning.
>
> There's a study of three hundred and seventy thousand inventory records at a US retailer —
> **sixty-five percent were wrong**. This isn't an edge case. It's Tuesday."

**↩ Counterfactual (say it here):**
> "Without that reconciliation, the buyer plans on eight hundred units and finds out on Thursday when
> the bin is empty."

---

## BEAT 3 · It communicates by email — 40s · **§4.4**
**Do:** switch to the **Mail** tab.

> "It doesn't ping an internal chat. It sends email, because that's what suppliers use."

**Point at the headers:**

> "From procurement at the plant, to sales at Deccan Electronics. Real subject, real thread.
>
> And look at what's stapled under the supplier's message —"

**Point at the red annotation:**

> "**Non-commitment.** No date. No quantity. Hedging: *may, trying, will update, soon.* A date
> *range* instead of a date.
>
> Every ERP on earth files that as 'supplier responded'. This one files it as **nothing**, and drops
> that delivery out of the stock maths."

**↩ Counterfactual:**
> "That single line is the Ericsson decision. Believe 'about a week' and you're planning on air."

---

## BEAT 4 · It decides what to do next — 40s · **§4.2, §4.3**
**Do:** back to **Console**. Point at an italic reasoning card.

> "That italic text is the model's actual reasoning before it acted — not a log line.
>
> There's no fixed script here. Each cycle it looks at the most urgent open risk and picks **one**
> tool. It went: read the mail, compute coverage, source alternates, verify the shipment claim, price
> the delay."

**Scroll to find a blocked call if there is one:**

> "And here — it tried to repeat a call whose inputs hadn't changed, and got blocked. Sixty-call
> budget, and it doesn't waste it."

---

## BEAT 5 ★ · The lie — 90s · **the moment**
**Do:** unlock **Phone A**. Hand it to a judge.

> "You are now Deccan Electronics. Four buttons at the bottom. One says **Lie**. Press it — or type
> your own, whatever a supplier would actually say."

*(Free text is better if they'll do it. Then it is unmistakably not scripted.)*

**Do:** press **⏭ Step**. Read the reasoning aloud as it lands.

> "It's asking for the carrier record before it does anything with that."

**Do:** press **⏭ Step** again. Red card.

> "There it is.
>
> The supplier said the shipment was dispatched. The carrier record says **a label was created and
> nothing was ever collected**. A docket exists. The goods never moved.
>
> Reliability cut from zero point eight eight to zero point five three. That delivery thrown out of
> the maths. And — this is the part that matters — **it did not stop looking for alternatives.**"

**To the room:**
> "That's the Ericsson decision. That's the two point three four billion."

**To the judge:**
> "And you typed that. Nobody scripted it."

**↩ Counterfactual:**
> "Believe the claim, stand down sourcing, and nothing arrives. You find out next Tuesday."

---

## BEAT 6 · Don't expedite — split — 60s · **§4.6, §4.7**
**Do:** **plans** tab in the right column.

> "While that was going on it had already sourced in parallel. Three plans. Look at what it
> **rejected** first —"

> "This supplier was **cheaper and faster**. Rejected — the part is automotive-grade and they only
> hold ISO-9001. In this industry that's not a preference. A part qualified through PPAP can't be
> swapped without requalification. **Takata chose the cheaper propellant and it became the largest
> recall in automotive history.**
>
> Another one rejected because its available quantity fell below its own minimum order quantity.
>
> Then what it chose: not one supplier — **two**, plus delaying a low-priority production order to
> free stock. Cheaper than an expedite fee."

**Point at continuity probability:**

> "Every plan carries a **probability**, not just a price. Seven thousand six hundred rupees more
> buys twenty-five points of continuity. That's the trade-off a good buyer makes in their head and
> never writes down."

**Point at the header gauges:**
> "Tool calls, budget, and it knows both limits."

---

## BEAT 7 ★ · The approval — 70s · **§4.9**
**Do:** point at the lavender banner. Unlock **Phone B**. Hand it to a *different* judge.

> "One decision crossed the plant manager's fifteen-lakh limit, so it stopped.
>
> You're the plant manager. Normally you'd get a WhatsApp saying 'sir urgent approval needed'. Read
> what you got instead."

**Five seconds, then:**

> "Cost. How much over. What happens if you approve. **What happens if you reject.** Everything else
> it tried and why it failed. Residual risk.
>
> That's a decision, not an alert. Manual PO approval in a plant averages over two business days.
> When the line stops in twelve hours, **the approval process is the disruption**.
>
> Press **Reject**."

**Do:** **⏭ Step** twice.

> "It didn't give up, and it didn't ask you again. It came back with a cheaper plan under your limit."

---

## BEAT 8 ★ · Break it — 50s · **§4.8**
**Do:** **⚡ Inject**. Show the menu so they see the list. **Let a judge choose.**

> "Every one of these is a hidden test from the brief. Pick one."

**Do:** fire it, then **⏭ Step**.

> "Its assumptions just expired, so the risk reopened. It's replanning — **only the affected branch**,
> not from scratch."

**↩ Counterfactual:**
> "In 2020 automakers cancelled chip orders on a demand forecast. Demand came back, the fab capacity
> was gone, and it cost the industry two hundred and ten billion dollars. **A correct decision, held
> past its expiry.** That's what an assumption with no expiry date does."

---

## BEAT 9 · What it prevented — 50s · **the counterfactual, computed**
**Do:** switch to the **Impact** tab.

> "Same Tuesday, run two ways. This isn't a marketing slide — it's computed from the same starting
> position the agent saw."

**Point left, then right:**

> "Without it: the ERP says **eight point nine days**, the buyer goes home, and discovers the problem
> at two in the morning on the third when the bin is empty. Line down **thirty-one hours**. Five point
> five eight lakh of downtime, plus panic air freight. **Five point eight three lakh exposed.**
>
> With it: problem known in minutes. **Zero downtime.**"

**Scroll to the module list:**

> "And here's every part of it, with what it caught — and what happens if you take that part out."

---

## BEAT 10 · Prove it, then score it — 55s · **§4.10**
**Do:** **ERP** tab.

> "Everything starred was written by the agent. Purchase orders raised. Budget committed. Production
> orders rescheduled. The original delivery struck out. Deccan's reliability — old number crossed out."

**Do:** **Audit** tab. Tick **"Only what mattered."**

> "Forty tool calls collapse to the four lines a plant manager cares about.
>
> And we implemented your rubric ourselves, so we could measure against it while building."

**Point at the score.**

---

## CLOSE — 25s

> "Industry average: **eight point seven hours** to detect a disruption, **forty point nine hours** to
> work out what it costs you. That second number is the one that kills you.
>
> This did it in minutes, showed its working, and stopped when it hit the limit of its authority.
>
> Eighty-eight percent of companies have deployed supply chain AI. **Twelve percent can govern it.**
> That audit trail isn't a feature — it's the reason a plant manager would ever let it spend money.
>
> Nokia or Ericsson. Same fire, same sentence. This is how you make sure you're Nokia."

---

# TIGHT RUN — 6 minutes

Same order, three compressions:
- **Merge 3 + 4** — show Mail, point at the non-commitment annotation, then go straight to Beat 5.
- **Cut Beat 8's counterfactual line** — keep the injection, drop the 2020 chip story.
- **Merge 9 + 10** — Impact page only, mention ERP writes verbally, end on the score.

Keep all three ★ beats. They are what people remember.

---

# How to make it interactive

Ranked by impact per second spent.

### 1. Hand over the phone — twice ★★★
A judge lying to your agent and being caught, and a judge rejecting your agent's plan and watching it
recover. Two moments where **they act and the system responds**. Nothing else you can do in six
minutes comes close.

### 2. Fresh seed, in front of them ★★★
Before you start: *"Anyone want to pick a number?"* Type it in. Supplier names, thresholds and
injection timings all change. It kills the hardcoding question permanently.

### 3. Ask them to predict, then reveal ★★
Before Beat 2: *"ERP says 800 units, we burn 90 a day. How many days of cover?"* Someone says nine.
Then show 1.7. **Being wrong out loud makes the point better than you asserting it.**

Before Beat 6: *"Cheapest supplier, three days, ₹106 a unit. Take it?"* Most will say yes. Then show
the certification rejection.

### 4. Let them choose the disruption ★★
Open the Inject menu and let a judge pick. You are not steering the outcome.

### 5. Free-text the lie ★★
Better than the **Lie** preset if they will do it. Ask them to write what a real supplier would say.
When it catches phrasing you never wrote, the point is unarguable.

### 6. Offer to break it ★
*"Anyone want to try something that should break it?"* You need nerve, but if you have run the
shakedown you will usually be fine — and the offer alone signals confidence.

### 7. Hand over the Engine Lab afterwards ★
For the judge who wants to poke at it: `/lab` has live inputs on the coverage and commitment engines.
Good for the queue after your slot.

---

# Counterfactual one-liners — keep these in your pocket

Drop the matching one whenever a judge looks unconvinced by a feature.

| Feature | "Without it…" |
|---|---|
| Stock reconciliation | "You plan on 800 units and find out on Thursday when the bin is empty." |
| Commitment parser | "'About a week' gets believed. That's the $2.34 billion." |
| Claim verifier | "You stand down sourcing on a docket that was never collected." |
| Constraint gate | "You sort by price and put an uncertified part in a brake system. Takata." |
| Split allocation | "One vendor covers everything, or you concentrate all the risk on the supplier who just failed you." |
| Cost of delay | "You expedite by reflex. Half of all emergency freight is a planning failure, not a logistics one." |
| Escalation brief | "'Sir, urgent approval needed.' Two days to a decision while the line is down in twelve hours." |
| Replanning | "A correct decision held past its expiry. 2020 chip cancellations — $210 billion." |
| Audit trail | "88% have deployed supply chain AI. 12% can govern it. No plant manager signs without this." |

---

# If something breaks

| Problem | Say | Do |
|---|---|---|
| A cycle hangs | "That call is retrying — meanwhile, look at what it already found" | Keep talking, scroll the feed |
| Judge won't take the phone | "I'll be the supplier then" | Press **Lie** yourself |
| Contradiction doesn't fire | "Tracking shows the goods genuinely moved — it only flags when evidence contradicts. That's verification, not suspicion. Watch." | Press **Lie** again |
| No approval pending | "It solved that one inside its authority. Here's one from earlier." | `/approvals`, show a decided brief |
| Wifi dies | "Let me show you the recording" | Backup video |

---

# Questions you will get

**"Is this hardcoded?"**
> "Change the seed." Do it in front of them.

**"Could the LLM be making the numbers up?"**
> "It's not allowed to do arithmetic. Coverage, allocation and cost are deterministic TypeScript it
> has to call. The system prompt says that in those words. Fifty-five percent of your rubric is
> numeric — we weren't going to let a model guess at it."

**"What if the supplier is telling the truth?"**
> "Then it doesn't flag them. We tested exactly that — same lie in a scenario where the goods really
> had been picked up, and it stayed quiet. Verification, not suspicion."

**"Why no chat interface?"**
> "The brief rules one out, and it's right to. A chatbot waits for you to ask. This starts when the
> email arrives and works while you're asleep. You don't chat with autopilot."

**"Is the email real?"**
> "The envelope is — real addresses, subjects, threading. Delivery stays in the sandbox because §18
> requires that. There's an SMTP adapter behind a flag; turning it on is a transport change, nothing
> above it moves."

**"Who buys this?"**
> "Head of Procurement at a mid-market manufacturer. No risk function, hundreds of suppliers,
> spreadsheets and email. Pune is full of them."
