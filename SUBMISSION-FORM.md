# Hackathon submission form — copy-paste answers

---

## Project Title
```
KEEL
```

## Name of the project
```
KEEL — Supply Chain Disruption Control Agent
```

---

## Describe your Project

```
KEEL is an autonomous operations controller that keeps a factory running when suppliers fail.

A buyer at a manufacturing plant gets an email: "delivery may be delayed by 5-7 days." Today
somebody reads it, files it, and finds out nine days later that the production line is stopping.
Industry average is 8.7 hours to detect a disruption and a further 40.9 hours to work out what it
costs you. That second number is where companies lose money, and almost nothing addresses it.

KEEL closes that gap to minutes. When a signal arrives it:

1. REFUSES TO BELIEVE THE ERP. It reconciles three independent stock signals — what the system
   says, what the warehouse confirmed, and what's implied by elapsed consumption — and uses the
   most pessimistic. A study of 370,000 inventory records found 65% were inaccurate. In our demo
   the ERP reports 8.9 days of cover; the real number is 1.7.

2. READS SUPPLIER EMAIL PROPERLY. A reply counts as a commitment only if it contains a specific
   date AND a specific quantity AND no hedging. "May be delayed by 5-7 days, trying to resolve"
   commits to nothing, so that delivery stops counting as stock.

3. VERIFIES CLAIMS AGAINST EVIDENCE. When a supplier says "shipment dispatched", it checks the
   carrier record before acting. A shipping label with no pickup is not supply. When contradicted,
   it downgrades that supplier's reliability permanently and — critically — does not stand down
   alternate sourcing.

4. ALLOCATES RECOVERY. Certification and minimum-order gates are applied before price, so a cheaper
   uncertified part is rejected outright with the reason recorded. It splits orders across
   suppliers and considers delaying low-priority production instead of paying emergency freight.
   Every plan carries a continuity probability, not just a cost.

5. ESCALATES A DECISION, NOT AN ALERT. Above the spend threshold it stops and produces a one-screen
   brief: cost, how much over, what happens if you approve, what happens if you REJECT, every
   alternative it tried and why each failed, and residual risk. The tool physically refuses to send
   an incomplete brief.

The historical anchor: on 17 March 2000 a fire at a Philips chip plant produced one notice sent to
both Nokia and Ericsson. Nokia challenged the estimate and rerouted production within days.
Ericsson believed it, engaged three weeks later, lost US$2.34 billion and exited the handset
business. Same fire, same supplier, same sentence. KEEL is the Nokia response, in software, for
manufacturers who cannot staff a Nokia.

It is not a chatbot and not a dashboard. Nobody asks it anything. It starts when the email arrives,
works while the office is empty, and hands a human the 5% it is not allowed to decide alone.

Who it is for: the Head of Procurement at a ₹100–1,000 crore manufacturer — 300+ part numbers, 40+
suppliers, no dedicated risk function, currently running on spreadsheets and email. Downtime costs
₹10,000–50,000 per hour, so one prevented stoppage pays for the year.

Built and validated: 8,552 lines across 63 files, 25 routes, 15 agent tools, 12 modules. A
28-cycle long-run test with injected disruptions and human approvals completes with 0 errors at a
self-scored 0.876 against the official rubric, and computes ₹4,83,051 of exposure avoided.
```

---

## What Tools did you use? (Comma-Separated)

```
Next.js 16, React 19, TypeScript, Tailwind CSS, Kimi K2.5, Azure AI Foundry, Supabase, PostgreSQL, Google Sheets API, ExcelJS, Zod, Vercel, Node.js, Resend, Git, GitHub
```

---

## What Challenges did you solve and how?

```
1. WE ALMOST BUILT THE WRONG PRODUCT
Problem: "Supply chain disruption" covers ten unrelated problems and we didn't know which was worth
building. Our first instinct was a detection system.
How we solved it: We read incident reporting before any vendor material — Nexperia (Oct 2025,
US$960m hit to Honda), Jaguar Land Rover (£1.9bn across 5,000 businesses), the 2021 chip shortage
(US$210bn) — then went back to Aisin 1997 and Philips 2000. One pattern repeated: the information
always arrived in time; the response didn't. Detection is commoditised (only 22% of large shippers
say their control tower actually drives action). We inverted the category and built the 40 hours
after detection instead.

2. AN LLM DOING ARITHMETIC WOULD HAVE BEEN FATAL
Problem: 55% of the evaluation is numeric — coverage days, order splitting, costs. A model that
quietly miscalculates days-of-cover is worse than no tool, because it is confidently wrong in a
domain where being wrong stops a factory.
How we solved it: We split judgment from arithmetic. The LLM decides WHAT TO DO NEXT; deterministic
TypeScript decides WHAT THE NUMBERS ARE. Coverage, allocation, cost-of-delay and continuity
probability are solver tools the model must call — the system prompt says "You do NOT perform
arithmetic." Every number traces to a unit-testable function. We reinforced it economically:
solvers cost 0 simulated minutes, actions cost 5–30, so thinking is free and committing costs time.

3. THE AGENT KEPT CALLING THE SAME TOOL FOREVER
Problem: A 35-cycle test showed one tool called 14 times with identical arguments; 15 cycles
wasted. Our repeat-blocker ended the cycle without changing anything, so the next cycle presented
identical state and the model made the identical choice — a no-op loop.
How we solved it: The refusal is now fed back to the model as feedback with the earlier result
attached, and on a second refusal that tool is removed from the schema entirely. We also found the
check keyed on clock cost, which silently exempted the zero-cost solvers; it now keys on whether a
tool mutates the world. Same seed, same 28 cycles: refused calls went from 8 to 1.

4. REPLANNING NEVER FIRED — 10% OF THE RUBRIC SCORING ZERO
Problem: Assumptions carried a 12-hour expiry, but the simulated clock advanced only 1.2 hours over
35 cycles. Nothing ever expired, so the agent never replanned despite five injected disruptions.
How we solved it: Expiry is too slow a mechanism to catch a discrete event. Injections now
invalidate the affected assumptions directly and reopen the risks. Recovery & Replanning went from
0.00 to 1.00 — twelve replans against five injections.

5. THE MODEL PROVIDER REJECTED OUR OWN PROMPTS
Problem: Azure's jailbreak classifier started rejecting our planner prompts. Because supplier email
bodies sat in a rolling context window, one message tripped the filter and then poisoned every
later call — six consecutive cycles died.
How we solved it: Untrusted third-party text is kept out of the prompt (summarised by what the
parser made of it), what remains is sanitised for instruction-shaped phrases, and there is a
three-tier fallback ending in a prompt built only from numbers we generated ourselves. We also
learned the hard way to centralise it — we first guarded one call site out of two, declared it
fixed, and watched the next run die identically.

6. WE COULDN'T TELL A HUMAN LIE FROM A SCRIPTED ONE
Problem: Scripted supplier replies only test what you imagined. And our claim detector used the
regex \bdispatch\b, which cannot match "dispatched" — meaning it missed every past-tense claim, the
only tense a supplier actually uses.
How we solved it: Suppliers are LLM agents with hidden personas (honest, optimistic, evasive,
deceptive), and any can be taken over by a human at a private URL — the agent cannot tell the
difference. We fixed the tense handling and wrote a test suite covering past tense, future tense
and Indian-English phrasing (7/7 passing). Verified end to end: a human typed "the material is
already dispatched, vehicle has left our Bhiwandi warehouse" and the agent checked the carrier
record and refused it.

7. OUR OWN SCORING WAS MEASURING THE WRONG THING
Problem: We implemented the official rubric to measure ourselves. Our Tool Efficiency formula
rewarded making FEWER calls — but the loop makes one call per cycle, so the number is fixed by run
length. Fixing eleven wasted calls moved the score by exactly zero.
How we solved it: Rewrote it to measure waste — calls that errored or were refused, plus reads
repeated with identical arguments. Repeated writes aren't penalised, because raising two purchase
orders is legitimate. The metric now moves when the agent gets better: 0.56 to 0.76 on the
identical run.

8. MID-MARKET MANUFACTURERS DON'T HAVE AN ERP TO INTEGRATE WITH
Problem: We assumed SAP. Our own research said this segment runs direct-material sourcing on
spreadsheets and email, with no dedicated risk function. Requiring an ERP integration would exclude
every customer we're targeting.
How we solved it: We made the spreadsheet a first-class data source. Connect a Google Sheet by
pasting the browser URL — we derive the export link ourselves — and the agent re-reads it every
cycle, diffing semantically so a widened column produces nothing but a real change produces
"COMP-104 usable stock 390 → 95". Time to value went from a six-month integration to pasting a URL.

9. 89-SECOND CYCLES AGAINST A 60-SECOND SERVERLESS LIMIT
Problem: Worst-case agent cycles ran 89 seconds. Vercel kills a function at 60. Every slow cycle
would have failed in production.
How we solved it: Cut the planner token budget 3000 to 1600 (a reasoning model fills whatever you
give it), request timeout 90s to 35s, retries 3 to 2 — sizing the retry budget to the deadline
rather than to optimism. Worst case is now 46s, typical ~20s. We also added an in-process
concurrency gate after discovering the endpoint caps at 10 in-flight requests and answers 429
sometimes dressed as a 400.

10. PROVING IT ISN'T HARDCODED
Problem: Any agent demo invites the question "is this scripted for the demo?"
How we solved it: Three ways. A seed parameter randomises component IDs, supplier names, thresholds
and disruption timing — you can run a fresh seed in front of a judge. Suppliers are LLM-driven, so
replies differ every run. And a judge can pick up a phone, become a supplier, and type whatever
they like.
```

---

## Project Git Repo Link (make it Publicly Visible)

```
https://github.com/KanurkarPrateek/KEEL
```

---

## Live Demo / Deployment Link

```
https://keel-one-azure.vercel.app
```

---

## Additional Resources (Optional)

```
https://www.producthunt.com/products/keel-4
```

*(If it accepts more than one, also add the landing page:
https://keel-landing-page-omega.vercel.app/)*

---

## Submit your Document (.md)

Upload **`README.md`** from the repo root — 1,600 lines covering the business case, research
method, product, architecture, engineering, validation and demo.

---

## Project Logo

Upload **`logo.png`** from the repo root. `logo-square.png` and `logo-wordmark.png` are also
provided if the form wants a different aspect ratio.

---

## Demo video (2–3 minutes) — shot list

Record with screen capture and a voiceover. Target **2:40**.

**0:00–0:20 — The hook.** Slide or landing page.
> "On 17 March 2000, lightning hit a Philips chip factory. Philips told its customers: about a week
> of delay. Two customers got that message. Nokia didn't believe it and rerouted production within
> days. Ericsson believed it, engaged three weeks later, lost two point three four billion dollars,
> and left the phone business. Same fire, same supplier, same sentence. KEEL is the Nokia response,
> in software."

**0:20–0:40 — The problem.** Console, already populated.
> "A parts factory outside Pune. One buyer, three hundred and forty components. Last night a
> supplier said a delivery might be five to seven days late. Everything on this screen happened
> overnight — nobody was at this desk. It isn't a dashboard. It's a handover note."

**0:40–1:05 — It refuses to believe the ERP.** Scroll to the discrepancy card.
> "The system said eight hundred units. The warehouse said three hundred and ninety. Based on
> consumption since the last count, closer to three hundred. Three answers — it took the lowest. A
> spreadsheet says eight point nine days of cover. The real number is one point seven. The line
> stops Thursday. Sixty-five percent of inventory records are wrong; this is a normal Tuesday."

**1:05–1:35 — It catches the lie.** Mail tab, then Step twice.
> "The supplier replied: shipment dispatched. Before acting, the agent checked the carrier record —
> a label was printed and nothing was ever collected. You've all seen tracking stuck on 'shipping
> label created' for a week. It cut that supplier's trust score from point eight eight to point
> five three, threw the delivery out of its calculations, and kept looking for alternatives. That
> single behaviour is the two point three four billion dollar difference."

**1:35–2:00 — It decides.** Plans tab.
> "Three rescue plans. It rejected the cheapest one — cheaper and faster — because that supplier
> lacks the automotive safety certificate. Then it split the order across two suppliers and pushed
> back a low-priority job, which came out cheaper than emergency freight. Every plan carries a
> probability, not just a price."

**2:00–2:20 — It knows its limits.** Approvals screen.
> "One option cost more than it's allowed to spend, so it stopped. Not an alert — a decision. The
> cost, how much over, what happens if you approve, what happens if you reject, everything else it
> tried and why. Reject it and it comes back with something cheaper."

**2:20–2:40 — Proof and close.** Impact screen, then audit score.
> "Same day, run twice. Without it: line down thirty-one hours. With it: zero. Five point eight
> lakh avoided, calculated from the same starting data. Eight point seven hours to detect a
> problem, forty more to price it — that's the industry average. This did it in minutes and showed
> its working. Nokia or Ericsson. This is how you make sure you're Nokia."

**Recording tips**
- Pre-run the agent ~11 cycles before you hit record. Never show a loading spinner.
- Zoom the browser to 125% — the reasoning text must be readable on a phone.
- Do the voiceover in one take after recording the screen; it's far easier to match.
- If a cycle is slow, cut it. Nobody needs to watch a 20-second API call.
