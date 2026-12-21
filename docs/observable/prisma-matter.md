# Prisma / Matter

Color alone did not differentiate the previous sculptural phases. This hero
has no fixed outline, shared spindle, number of states, or visible counter.
An independent pause button, mouse/touch orbit, keyboard and reduced-motion
fallback remain available. The prior Phase Engine stays as a historical lab.

## Sequence (15.8 s)

1. A folded transparent film catches a broad iridescent stripe. A puncture
   grows and exposes the region behind the sheet; the lit edge is the
   retreating tear boundary, not a decal over a solid surface.
2. Drops appear at the pierced point (local .4, .06), then grow and separate.
   Seeded instanced shapes shrink as the matching point population advects
   into grains. Their trajectories are stable between repeated cycles.
3. A single bounded density proxy grows where the droplets disperse. The
   camera sees a finite 3D integration through an uneven animated density,
   not a plane with a baked smoke image.
4. Branched violet channels advance inside the cloud and add light near the
   charge path. As the cloud disperses, the hole closes on the incoming film.
   This is art-directed choreography, not a physical simulation of state
   changes, electromagnetic plasma, or fracture. Film color is an approximate
   view-dependent interference palette, not measured optics.

## Runtime and budgets

Three.js only: no new npm dependencies, input textures, remote models, or
runtime videos. A clipped local smoke volume integrates 18 steps on phone and
28 on the higher tier; no renderer or offscreen framebuffer is added. The
droplet tier draws up to 68/116 instances and 250/540 points. A native shader
creates a true visible cutout and computes smoothly varying normals from its
deformed surface so triangulation does not print through the highlights.
The existing adaptive DPR and page visibility behavior stay in place. The
object clock pauses while the tab is hidden or the object is offscreen; the
site's independent background renderer is not part of that claim.

The standalone lab is not part of the production route:
```sh
npm ci --ignore-scripts
mkdir -p /tmp/matter-lab
cp scripts/observable/matter-lab/index.html /tmp/matter-lab
./node_modules/.bin/esbuild scripts/observable/matter-lab/entry.ts --bundle --outfile=/tmp/matter-lab/bundle.js
./node_modules/.bin/esbuild scripts/observable/matter-lab/contracts.ts --bundle --platform=node --format=esm --outfile=/tmp/matter-lab/contracts.mjs
node /tmp/matter-lab/contracts.mjs
# Same options as other Observable browser checks.
PLAYWRIGHT_MODULE=/absolute/path/to/playwright OBS_BROWSER_BINARY=/path/to/chromium node scripts/observable/matter-lab/capture.mjs
# Against a running production build set OBS_BASE_URL and run:
node scripts/observable/check-matter-browser.mjs
```

The lab generates native-alpha desktop/phone posters and can step any
timestamp without skipping a slow frame. Video is encoded only as QA
evidence from those WebGL frames, never loaded by the portfolio. Concept art
is an art-direction reference, not an image used in the experience.

## Evidence

The software-Chromium lab rendered 402 frames without shader or WebGL errors:
380 consecutive 24 fps frames plus checkpoints at both quality tiers and two
transparent posters. Tested up to 4 submitted draw calls for this object,
16,580 / 10,820 triangles and 540 / 250 points at high / phone checkpoints.
These counters exclude the existing page background. The timing in the lab
is CPU-side submission/dispatch, not a hardware FPS claim.

In the first review, the drops looked like a separate swarm. The final
candidate links the retracting membrane lip to the first droplets during
the breakup with five briefly visible filaments. The cloth-normal shading
was also changed from face normals to finite-difference vertex normals to
avoid triangular highlights. The browser checks cover pause, keyboard/orbit,
vertical touch scroll, shared-route orientation, reduced-motion poster and
recovery from webglcontextlost.
