#!/usr/bin/env python3
"""
Build editable .pptx decks from the HTML slide sources.

The HTML is the master — it is what renders the PDFs, and it carries the real
layout. This produces a PowerPoint version for anyone who needs to edit slides
in Keynote or PowerPoint rather than in a browser.

    ./pptxenv/bin/python build-pptx.py business-case.html KEEL-Business-Case.pptx

Fonts are deliberately chosen for portability (Georgia / Helvetica / Menlo),
not for fidelity with the PDF, which uses macOS faces.
"""
import re, sys
from html.parser import HTMLParser
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# ── palette (the product's own) ────────────────────────────────────────────
PAPER   = RGBColor(0xFB, 0xEF, 0xEF)
SURFACE = RGBColor(0xFF, 0xFF, 0xFF)
LINE    = RGBColor(0xF5, 0xCB, 0xCB)
ACC     = RGBColor(0xC5, 0xB3, 0xD3)
ACC_SOFT= RGBColor(0xEF, 0xE8, 0xF5)
ACC_INK = RGBColor(0x5B, 0x4A, 0x73)
INK     = RGBColor(0x2E, 0x27, 0x33)
DIM     = RGBColor(0x7C, 0x70, 0x85)
FAINT   = RGBColor(0xA9, 0x9F, 0xB0)
OK_S    = RGBColor(0xE6, 0xF0, 0xEA)
WARN_S  = RGBColor(0xFA, 0xEE, 0xDC)
BAD_S   = RGBColor(0xFB, 0xE5, 0xE6)
NIGHT   = RGBColor(0x24, 0x1E, 0x29)
NIGHT_2 = RGBColor(0x2E, 0x27, 0x33)
NIGHT_L = RGBColor(0x46, 0x3A, 0x4C)
PAPER_L = RGBColor(0xF4, 0xEA, 0xF0)
DIM_D   = RGBColor(0xC0, 0xB2, 0xC4)

SERIF, SANS, MONO = "Georgia", "Helvetica Neue", "Menlo"
TONE = {"acc": ACC_SOFT, "ok": OK_S, "warn": WARN_S, "bad": BAD_S,
        "soft": RGBColor(0xFF, 0xF6, 0xF6)}


# ── HTML → blocks ──────────────────────────────────────────────────────────
class Deck(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.slides, self.cur, self.stack = [], None, []
        self.buf, self.grab = [], None
        self.table, self.row, self.cell = None, None, None

    # -- helpers
    def _cls(self, attrs):
        return dict(attrs).get("class", "")

    def _flush(self):
        t = re.sub(r"\s+", " ", "".join(self.buf)).strip()
        self.buf = []
        return t

    def handle_starttag(self, tag, attrs):
        cls = self._cls(attrs)
        if tag == "br":
            if self.grab or self.cell:
                self.buf.append(" ")
            return
        if tag == "section" and "slide" in cls:
            self.cur = {"dark": "dark" in cls, "eyebrow": "", "title": "",
                        "blocks": [], "foot": ""}
            self.slides.append(self.cur)
            return
        if self.cur is None:
            return
        if tag in ("script", "style", "svg"):
            self.stack.append(("skip", None))
            if tag == "svg":
                self.cur["blocks"].append({"kind": "note",
                                           "text": "[diagram — see the PDF for the rendered figure]"})
            return
        if any(s[0] == "skip" for s in self.stack):
            return

        if tag == "div" and "eyebrow" in cls:
            self.grab = "eyebrow"; self.buf = []
        elif tag in ("h1", "h2"):
            self.grab = "title"; self.buf = []
        elif tag == "div" and "code" in cls:
            self.grab = "code"; self.buf = []
        elif tag == "div" and "card" in cls:
            tone = next((t for t in TONE if t in cls.split()), None)
            self.stack.append(("card", {"kind": "card", "tone": tone, "k": "", "lines": []}))
        elif tag == "div" and "step" in cls:
            self.stack.append(("card", {"kind": "card",
                                        "tone": "acc" if "llm" in cls else None,
                                        "k": "", "lines": []}))
        elif tag == "div" and cls.strip() == "k":
            self.grab = "k"; self.buf = []
        elif tag == "span" and cls.strip() in ("n", "t", "d"):
            self.grab = "line"; self.buf = []
        elif tag == "table":
            self.table = []
        elif tag == "tr" and self.table is not None:
            self.row = []
        elif tag in ("th", "td") and self.row is not None:
            self.cell = "th" if tag == "th" else "td"; self.buf = []
        elif tag in ("h3", "p", "li", "dt", "dd") and self.cell is None:
            self.grab = "line"; self.buf = []
        elif tag == "div" and "foot" in cls:
            self.grab = "foot"; self.buf = []

    def handle_endtag(self, tag):
        if self.cur is None:
            return
        if tag in ("script", "style", "svg"):
            if self.stack and self.stack[-1][0] == "skip":
                self.stack.pop()
            return
        if any(s[0] == "skip" for s in self.stack):
            return

        if tag in ("th", "td") and self.cell:
            self.row.append(self._flush()); self.cell = None
        elif tag == "tr" and self.row is not None:
            self.table.append(self.row); self.row = None
        elif tag == "table" and self.table is not None:
            self.cur["blocks"].append({"kind": "table", "rows": self.table})
            self.table = None
        elif tag in ("h1", "h2") and self.grab == "title":
            self.cur["title"] = self._flush(); self.grab = None
        elif tag == "div" and self.grab == "eyebrow":
            self.cur["eyebrow"] = self._flush(); self.grab = None
        elif tag == "div" and self.grab == "code":
            self.cur["blocks"].append({"kind": "code", "text": self.raw_code})
            self.grab = None; self.buf = []
        elif tag == "div" and self.grab == "k":
            txt = self._flush(); self.grab = None
            if self.stack and self.stack[-1][0] == "card":
                self.stack[-1][1]["k"] = txt
        elif tag == "div" and self.grab == "foot":
            self.cur["foot"] = self._flush(); self.grab = None
        elif tag in ("h3", "p", "li", "dt", "dd", "span") and self.grab == "line":
            txt = self._flush(); self.grab = None
            if not txt:
                return
            if self.stack and self.stack[-1][0] == "card":
                self.stack[-1][1]["lines"].append(txt)
            else:
                self.cur["blocks"].append({"kind": "para", "text": txt})
        elif tag == "div" and self.stack and self.stack[-1][0] == "card":
            card = self.stack.pop()[1]
            if card["k"] or card["lines"]:
                self.cur["blocks"].append(card)

    def handle_startendtag(self, tag, attrs):
        if tag == "br" and (self.grab or self.cell):
            self.buf.append(" ")

    def handle_data(self, data):
        if any(s[0] == "skip" for s in self.stack):
            return
        if self.grab == "code":
            self.raw_code = getattr(self, "raw_code", "") + data
            return
        if self.grab or self.cell:
            self.buf.append(data)

    def feed(self, data):
        self.raw_code = ""
        super().feed(data)


def parse(path):
    d = Deck()
    src = open(path, encoding="utf-8").read()
    # keep code blocks verbatim
    d.feed(src)
    return d.slides


# ── pptx rendering ─────────────────────────────────────────────────────────
W, H = Inches(13.333), Inches(7.5)
M = Inches(0.62)


def box(slide, x, y, w, h, fill, line=None, radius=True):
    shp = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE, x, y, w, h)
    shp.fill.solid(); shp.fill.fore_color.rgb = fill
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line; shp.line.width = Pt(0.75)
    shp.shadow.inherit = False
    if radius:
        try:
            shp.adjustments[0] = 0.06
        except Exception:
            pass
    return shp


def text(slide, x, y, w, h, runs, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame; tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    for i, (txt, size, color, font, bold, space) in enumerate(runs):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(space)
        r = p.add_run(); r.text = txt
        r.font.size = Pt(size); r.font.name = font
        r.font.bold = bold; r.font.color.rgb = color
    return tb


def render(slides, out, deck_name):
    prs = Presentation()
    prs.slide_width, prs.slide_height = W, H
    blank = prs.slide_layouts[6]

    for idx, s in enumerate(slides, 1):
        sl = prs.slides.add_slide(blank)
        dark = s["dark"]
        bg = sl.background.fill; bg.solid()
        bg.fore_color.rgb = NIGHT if dark else PAPER
        ink = PAPER_L if dark else INK
        dim = DIM_D if dark else DIM
        card_bg = NIGHT_2 if dark else SURFACE
        card_ln = NIGHT_L if dark else LINE

        y = Inches(0.5)
        if s["eyebrow"]:
            text(sl, M, y, W - 2 * M, Inches(0.24),
                 [(s["eyebrow"].upper(), 9.5, dim, MONO, False, 0)])
            y += Inches(0.34)
        if s["title"]:
            n = max(1, len(s["title"]) // 52 + 1)
            size = 30 if idx > 1 else 40
            text(sl, M, y, W - 2 * M, Inches(0.5 * n),
                 [(s["title"], size, ink, SERIF, True, 0)])
            y += Inches(0.46 * n + 0.22)

        blocks = s["blocks"]
        tables = [b for b in blocks if b["kind"] == "table"]
        cards = [b for b in blocks if b["kind"] == "card"]
        codes = [b for b in blocks if b["kind"] == "code"]
        paras = [b for b in blocks if b["kind"] in ("para", "note")]
        avail_h = H - y - Inches(0.75)

        if tables:
            merged = []
            for t in tables:
                rows = [r for r in t["rows"] if r]
                if merged and rows and len(rows[0]) == len(merged[0]):
                    merged.extend(rows[1:])          # same shape → one continuous table
                elif not merged:
                    merged = rows
            for t in [{"rows": merged}]:
                rows = [r for r in t["rows"] if r]
                ncol = max(len(r) for r in rows)
                rows = [r + [""] * (ncol - len(r)) for r in rows]
                gt = sl.shapes.add_table(len(rows), ncol, M, y,
                                         W - 2 * M, min(avail_h, Inches(0.32) * len(rows))).table
                for ri, row in enumerate(rows):
                    for ci, cell in enumerate(row):
                        c = gt.cell(ri, ci)
                        c.text = cell
                        c.margin_left = c.margin_right = Inches(0.08)
                        c.margin_top = c.margin_bottom = Inches(0.04)
                        c.fill.solid()
                        c.fill.fore_color.rgb = (ACC_SOFT if ri == 0 else
                                                 (SURFACE if not dark else NIGHT_2))
                        for p in c.text_frame.paragraphs:
                            p.space_after = Pt(0)
                            for r in p.runs:
                                r.font.size = Pt(9 if ri else 8.5)
                                r.font.name = MONO if ri == 0 else SANS
                                r.font.bold = ri == 0 or ci == 0
                                r.font.color.rgb = ACC_INK if ri == 0 else ink
                y = y + Inches(0.32) * len(rows) + Inches(0.14)
            rest = cards + paras
        else:
            rest = cards + codes + paras

        if rest:
            n = len(rest)
            cols = 1 if n == 1 else (2 if n <= 4 else 3)
            rows_n = -(-n // cols)
            gap = Inches(0.16)
            cw = (W - 2 * M - gap * (cols - 1)) / cols
            ch = max(Inches(0.8), (avail_h if not tables else H - y - Inches(0.8)
                                   ) / rows_n - gap)
            for i, b in enumerate(rest):
                r, c = divmod(i, cols)
                bx = M + c * (cw + gap)
                by = y + r * (ch + gap)
                if by + ch > H - Inches(0.55):
                    break
                tone = TONE.get(b.get("tone")) if b.get("tone") else None
                fill = tone if tone and not dark else card_bg
                box(sl, bx, by, cw, ch, fill, card_ln)
                runs = []
                if b["kind"] == "code":
                    for ln in b["text"].strip("\n").split("\n")[:16]:
                        runs.append((ln or " ", 8.5, ink, MONO, False, 1))
                else:
                    if b.get("k"):
                        runs.append((b["k"].upper(), 8.5, dim, MONO, False, 4))
                    for j, ln in enumerate(b.get("lines", []) or
                                           [b.get("text", "")]):
                        runs.append((ln, 10.5 if j or not b.get("k") else 11,
                                     ink, SANS, False, 4))
                text(sl, bx + Inches(0.14), by + Inches(0.12),
                     cw - Inches(0.28), ch - Inches(0.24), runs)

        foot = s.get("foot", "")
        text(sl, M, H - Inches(0.46), W - 2 * M, Inches(0.22),
             [(f"{deck_name}   ·   {idx:02d} / {len(slides)}", 8.5, FAINT if not dark else NIGHT_L,
               MONO, False, 0)])

    prs.save(out)
    print(f"{out}  ·  {len(slides)} slides")


if __name__ == "__main__":
    src, out = sys.argv[1], sys.argv[2]
    name = sys.argv[3] if len(sys.argv) > 3 else "KEEL"
    render(parse(src), out, name)
