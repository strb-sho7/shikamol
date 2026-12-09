#!/bin/bash
# Makes the tutorial again from the current ShikaMol: screenshots, slides, handouts and the page.
#   bash tutorial/tools/run.sh          everything
#   bash tutorial/tools/run.sh noshots  keep the screenshots, rebuild the documents only
# Needs node with playwright (Chromium), python3 with Pillow, and network access to npm and files.rcsb.org.
set -e
T="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$T/../.." && pwd)"
export TUT_WORK="${TUT_WORK:-${TMPDIR:-/tmp}/shikamol-tutorial}" TUT_PORT="${TUT_PORT:-8765}"
W="$TUT_WORK"; mkdir -p "$W/site/shikamol" "$W/data" "$W/shots" "$W/crops"
# pptxgenjs is installed in the work folder, so the repository keeps no dependencies
[ -d "$W/node_modules/pptxgenjs" ] || (cd "$W" && npm install --no-save --prefix "$W" pptxgenjs >/dev/null)
export NODE_PATH="$W/node_modules:${NODE_PATH:-$(npm root -g)}"
if [ "$1" != noshots ]; then
  # a copy of the app that lets the script reach NGL's stage and the app's functions
  sed "s/^const stage = new NGL.Stage(.*);\$/& window.__stage = stage;/" "$REPO/index.html" | python3 -c "
import sys; s=sys.stdin.read(); i=s.rindex('}', 0, s.rindex('</script>')); sys.stdout.write(s[:i]+'window.__ev = s => eval(s);\n'+s[i:])" > "$W/site/shikamol/index.html"
  cp "$REPO"/{ngl.js,pymol-export.js,pymol-session.js,dssp-worker.js,dssp.wasm,manifest.webmanifest,icon-192.png} "$W/site/shikamol/"
  [ -s "$W/data/7da2.cif" ] || curl -sSL -o "$W/data/7da2.cif" https://files.rcsb.org/download/7DA2.cif
  (cd "$W/site" && python3 -m http.server "$TUT_PORT" >/dev/null 2>&1) & SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT; sleep 1
  for L in ja en; do node "$T/shots.js" $L; done
fi
for L in ja en; do node "$T/slides.js" $L; node "$T/slides.js" $L page; node "$T/handout.js" $L; done
node "$T/page.js"
echo "Answer keys (not published): $W/answers/"
