#!/bin/bash
# Serve a debug copy of ShikaMol on http://localhost:8765/ for the figure scripts.
# The copy adds two hooks: window.__stage and window.__ev (evaluate code inside the app's script block).
set -e
REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
DIR="$(mktemp -d)"
sed -e "s/^const stage = new NGL.Stage(.*);\$/& window.__stage = stage;/" \
    -e "s/^window.MV = {status,/window.__ev = s => eval(s); &/" "$REPO/index.html" > "$DIR/index.html"
cp "$REPO/ngl.js" "$REPO/manifest.webmanifest" "$REPO"/*.png "$DIR/"
echo "serving $DIR on http://localhost:8765/"
cd "$DIR" && exec python3 -m http.server 8765
