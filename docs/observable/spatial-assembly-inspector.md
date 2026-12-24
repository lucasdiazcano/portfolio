# Spatial Asset Engine — interactive assembly inspector

The existing public camera GLB remains unchanged (SHA-256
`6320a555dc3da0b755335d19af9b3d3bf9095f3e52a58afca27d22b2bdef98b1`).
The same shared WebGL field renders its seven real named top-level groups.
The new Components controls expose a 0–100% reversible translation along
existing physical assembly axes; 0% returns exact original transforms.
Selecting an assembly hides the other actual groups, rather than drawing
a separate model, changing the source GLB or estimating a count from
screen pixels. Show all restores visibility and retains the chosen separation.
Each of seven loaded groups is validated against its recorded triangle
count (sum 41,464). The selected count is from the actual asset validation
record, independently matched to its loaded mesh geometry.

## Boundaries and framing

`spatialAssembly.ts` validates dataset values against the four modes, integer
percentage and seven group names; invalid input gives the safe assembled
all-visible state (unknown selection is ignored). Outside explicit Components
mode the adapter restores zero separation/all parts. The shared renderer
reads inputs only from the case seat; gallery/archive seats always request
the original material mode, including after an isolated case. The stored
orientation and existing orbit keyboard/pointer controls are untouched.
No new WebGL canvas, draw pass, texture, asset or dependency; unrelated
home, city, other labs and graphics paths unchanged.

Component metric bounds are computed once on the actual GLB before topology
overlays; subsequent bounding union follows the translated visible group
bounds. The selected assembly (or full exploded union) is centered via
the exhibit root, not by modifying individual source transforms other than
the reversible translation. The bounding sphere is fit against the narrower
of vertical/horizontal perspective frustum half-angles, with padding for
the orbit and controls. The original normalized scale is maintained.
Isolating permits a closer camera without changing the stored orientation.
The shadow/halo are hidden only in Components inspection. When live 3D
is unavailable (a static preference, reduced motion, lost/unavailable
context), the existing reference poster and static seven-part ledger
remain. Dynamic controls are disabled unless an actual rendered frame
is marked ready; the UI does not pretend an image responds to isolation.

## Verify

```
npm run typecheck
npm run build
node --test scripts/test-spatial-assembly.mjs scripts/test-spatial-scanner.mjs
node --test scripts/test-observable*.mjs scripts/test-lens-bench.mjs scripts/test-mesh-budget.mjs scripts/test-material-light.mjs
```

The new test parses the **real** public GLB via GLTFLoader, checks exact
component triangle counts and root ownership, half/full reversibility,
visibility and restoration, bad dataset values and fit over five
separations, eight isolation states, four orientations, five aspect ratios
using sampled actual geometry vertices. The optional browser script
`scripts/test-spatial-assembly-browser.cjs` runs on a locally started
production server with environment-supplied Playwright/Chromium, not app
dependencies. It checks real render telemetry, user-operated slider,
isolation, orientation, restoration, shared canvas, and static controls.
Viewport captures and test evidence are retained separately.

Actual local evidence (2026-12-24): production build, typecheck, scoped lint
and 35 relevant Node tests passed. English 1280×900 browser selected all
seven named groups and matched their exact loaded counts, exercised the
slider 0→100→0→100, restored all parts/material mode, preserved keyboard
orientation and had no overflow, page errors or remote HTTP requests.
Spanish 390 and 320 CSS-pixel widths in the CPU software browser (DPR .75)
rendered the exploded and isolated LensBarrel states, verified 20,720
isolated and 41,464 restored triangles, zero separation on returning to
Materials, and no overflow/page errors. Static 2D at both narrow widths
showed the verified Components poster with disabled controls and no canvas.
A forced unavailable WebGL context at 320px left its poster visible and
never marked live-ready. No target-hardware FPS claims. The first browser
probe's separate server namespace could not connect; the second paused
while the model was offscreen after a lower component click. The corrected
probe returns the field to view before asserting actual painted telemetry.
This is test-only scroll, not a new scroll behavior in the application.

Desktop SPA navigation was explicitly exercised after LensBarrel isolation:
the existing **All projects** link mounted the archive seat in the exact same
canvas element. Its painted telemetry returned separation 0, isolate all,
41,464 triangles, and the restored camera visibly had all parts assembled.
The actual archive screenshot was inspected. The comprehensive browser
runner's redundant mobile replay after this passing route assertion was
stopped to free CPU; the two mobile widths and no-WebGL fallback had
already been independently verified through the same production entry
point in separate runs as described above.
