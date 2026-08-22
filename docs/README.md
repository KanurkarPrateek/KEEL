# KEEL — documentation index

**KEEL** keeps a production line running when suppliers fail: it detects disruption, challenges
supplier claims against hard evidence, sources alternates, allocates recovery across vendors under
budget and certification constraints, and escalates with a decision brief instead of an alert.

## Start here

| Document | Read it when you want… | Status |
|---|---|---|
| **[deck/KEEL-Business-Case.pdf](./deck/KEEL-Business-Case.pdf)** | The pitch: research-grounded problem, solution, alignment with the brief, what we built beyond it, value and market — 34 slides | ✅ current |
| **[deck/KEEL-Technical-Deck.pdf](./deck/KEEL-Technical-Deck.pdf)** | The engineering deck: cycle, boundaries, tools, solvers, simulation, trade-offs — 32 slides | ✅ current |
| **[ARCHITECTURE.md](./ARCHITECTURE.md)** | How the system is built: the cycle, the tools, the solvers, the data model, the boundaries | ✅ current, verified against code |
| **[USER-JOURNEY.md](./USER-JOURNEY.md)** | Who uses it, the journey through the screens, use cases, benefits | ✅ current, verified against code |
| **[GUIDE.md](./GUIDE.md)** | The long-form walkthrough: why each module exists, worked examples, real-world grounding | ✅ current |
| **[DEMO.md](./DEMO.md)** | How to present it — beat by beat, with timings | ✅ current |
| [UI-SPEC.md](./UI-SPEC.md) | The screen-by-screen design intent | ⚠️ written before Mail, Impact and Integrations shipped; §1 updated, later sections still describe six screens |
| [PRD.md](./PRD.md) | The original build plan and scope split | ⚠️ historical — the stack table was superseded during the build (see the note in §3) |
| [problem-statement.md](./problem-statement.md) | The hackathon brief, verbatim | 📄 source |
| [problem-to-feature-mapping.md](./problem-to-feature-mapping.md) | Each root problem → evidence → the feature that answers it | ✅ current |
| [supply-chain-disruption-research.md](./supply-chain-disruption-research.md) | The research the design is grounded in (Nokia/Ericsson, Aisin, inventory-record accuracy, expedite economics) | 📄 source |

## The one-minute version

- **One Next.js app.** UI, API and agent in one deployable. No worker, no queue, no database.
- **One cycle = one HTTP request.** Perceive → select → reason → govern → act → record.
- **Exactly one LLM call per cycle** (occasionally a second when a repeat call is refused). It
  chooses *what to do next*. Every number comes from deterministic TypeScript.
- **Fifteen tools** in three classes: read (costs simulated minutes), solve (free), act (mutates).
- **The risk register is the memory.** Multiple disruptions are just multiple rows; replanning is a
  row going back to `open` when an assumption it depended on expires.
- **Suppliers are LLM agents with hidden personas** — or a real person at a portal link. The agent
  cannot tell them apart.
