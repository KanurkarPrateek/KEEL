#!/bin/bash
# shot.sh <html> <slide-index> <out.png>
f="$1"; n="$2"; out="$3"
tmp="/tmp/shot_$n.html"
cp "$(dirname "$f")/_deck.css" /tmp/_deck.css
python3 - "$f" "$n" "$tmp" <<'PY'
import sys
src,n,dst=sys.argv[1],int(sys.argv[2]),sys.argv[3]
h=open(src).read()
h=h.replace('</head>', f'<style>body{{background:#fff}}.slide{{display:none!important;margin:0!important;box-shadow:none!important}}.slide:nth-of-type({n}){{display:flex!important}}</style></head>')
open(dst,'w').write(h)
PY
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --no-sandbox --hide-scrollbars \
  --window-size=1280,720 --screenshot="$out" --virtual-time-budget=2500 "file://$tmp" >/dev/null 2>&1
