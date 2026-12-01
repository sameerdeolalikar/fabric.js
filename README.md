# Shared pattern SVG export reproduction

Baseline: fabricjs/fabric.js master `37eaafb0a0fa9983ebdf0b387a5231febac2681a`.
Compare with `sameerdeolalikar/fabric.js`, branch `fix/shared-pattern-svg`.
AI-assisted fixture and validation.

The fixture shares one pattern between three rectangles, changes its transform, and tests repeat, repeat-x, repeat-y and no-repeat. It also checks repeated export without mutating the live scene. Explicit left/top origins keep the complete shapes visible with current Fabric defaults.

![Before](before.png)
![After](after.png)

## Run

With Node 24, a Fabric source checkout and Chromium/Firefox installed for Playwright:

```sh
npm install --no-save esbuild playwright
FABRIC_REPO=/path/to/fabric.js node build.cjs
mkdir -p artifacts
python3 -m http.server 4185 --bind 127.0.0.1
# In another terminal:
node check.cjs before
node check.cjs after
BROWSER=firefox node check.cjs after-firefox
node oracle.cjs after-oracle-chromium
BROWSER=firefox node oracle.cjs after-oracle-firefox
```

Build separately against each source revision. `BROWSER_PATH` optionally selects an existing browser binary. Stop the fixture server when finished.

The direct canvas/SVG check passes ten Chromium cases after the fix (nine fail before). Firefox 153/159 has a baseline CanvasPattern discrepancy for the six disabled-repeat cases: its canvas stretches edge colors, whereas the SVG retains the finite tile. This also occurs before the patch. `oracle.cjs` independently draws transformed image tiles under a rectangle clip, without CanvasPattern. All ten exported SVG cases match that reference in both Chromium and Firefox, ignoring antialiased boundary pixels. Direct Firefox canvas equality is not claimed.
