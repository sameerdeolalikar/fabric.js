# Uniform gradient border reproduction

Baseline: fabricjs/fabric.js master `37eaafb0a0fa9983ebdf0b387a5231febac2681a`.
Compare `sameerdeolalikar/fabric.js`, branch `fix/uniform-gradient-stroke`.
AI-assisted fixture and validation.

The fixture checks scaling, save/reopen and SVG export for a uniform gradient border, with pixel gradients and ordinary scaled strokes as controls. The 30 checks pass after the change in each browser; before, Chromium has nine failures and Firefox six. The checker uses real canvas/SVG rendering and UI buttons, not native resize-handle gestures.

![Before](before.png)
![After](after.png)

## Run

With Node 24, a Fabric source checkout and Chromium/Firefox installed for Playwright:

```sh
npm install --no-save esbuild playwright
FABRIC_REPO=/path/to/fabric.js node build.cjs
python3 -m http.server 4186 --bind 127.0.0.1
# In another terminal:
node check.cjs http://127.0.0.1:4186 artifacts/chromium
BROWSER=firefox node check.cjs http://127.0.0.1:4186 artifacts/firefox
```

Build separately against each source revision. Stop the fixture server when finished. Read the resulting JSON pass/fail counts; the process exit code indicates successful measurement collection, not that every assertion passed.
