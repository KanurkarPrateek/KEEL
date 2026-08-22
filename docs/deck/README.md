# KEEL — presentation decks

Two decks, built from HTML sources so the PDF and the PowerPoint stay in sync.

| File | What it is |
|---|---|
| **KEEL-Business-Case.pdf** | 34 slides · research-grounded problem, the solution, alignment with the brief, what we built beyond it, value, market, model, risk |
| **KEEL-Technical-Deck.pdf** | 32 slides · architecture, the cycle, the model boundary, tools, solvers, simulation, I/O, measurement, trade-offs |
| KEEL-Business-Case.pptx | The same deck, editable in PowerPoint / Keynote / Google Slides |
| KEEL-Technical-Deck.pptx | ditto |
| `business-case.html` · `technical-deck.html` | **The masters.** Edit these. |
| `_deck.css` | Shared design system — the product's own palette |
| `build-pptx.py` | HTML → .pptx converter |

The PDFs are the high-fidelity artefact: 1280 × 720 (16:9), real diagrams, exact
typography. The `.pptx` files are a faithful but simpler conversion — text, tables and
cards survive; the hand-drawn SVG figures are marked for reference to the PDF.

## Rebuilding

**PDF** — Chrome renders the HTML with `@page { size: 1280px 720px }`:

```bash
cd docs/deck
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless --disable-gpu --no-pdf-header-footer --virtual-time-budget=6000 \
  --print-to-pdf="$PWD/KEEL-Business-Case.pdf" "file://$PWD/business-case.html"
```

**PPTX** — needs `python-pptx` (Python 3.12 or 3.13; 3.14 on this machine has a
broken `pyexpat`):

```bash
uv venv pptxenv --python 3.12 && VIRTUAL_ENV=$PWD/pptxenv uv pip install python-pptx
./pptxenv/bin/python build-pptx.py business-case.html KEEL-Business-Case.pptx "KEEL · Business Case"
./pptxenv/bin/python build-pptx.py technical-deck.html KEEL-Technical-Deck.pptx "KEEL · Technical"
```

## Editing

Each slide is one `<section class="slide">`. Add `dark` for an inverted divider.
Building blocks: `.card` (with `.acc` / `.ok` / `.warn` / `.bad` / `.soft` tones),
`.flow` + `.step` for a process row, `.tw` + `<table class="xs">` for a data table,
`.code` for monospace, `.g2` / `.g3` / `.g4` / `.g23` / `.g32` for grids.

Slide footers renumber themselves only if you run the renumber pass — otherwise
update the right-hand `<span>` when you insert a slide.

**Watch for overflow.** A slide is a fixed 720px and clips silently. To check one:

```bash
./shot.sh "$PWD/business-case.html" 18 /tmp/check.png   # renders slide 18 as a PNG
```
