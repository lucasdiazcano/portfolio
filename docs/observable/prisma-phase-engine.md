# PRISMA — Phase Engine (archived hero revision)

The interactive hero has since moved to [Prisma / Matter](prisma-matter.md).
This document records the original Phase Engine build; its former application smoke test now targets Matter.

This draft supersedes the radial low-poly study in PR #9. The shared concept
board is a reference, not an input, texture, or imitation asset. The object
stays recognizable through a tall optical spindle, real openings, careful
edge highlights and navy / sapphire / silver finishes.

## Build order

1. Four independent research passes compared watertight parametric sweeps,
   bounded TPMS extraction, local PMREM/transmission, non-corresponding
   topology choreography and actual baseline WebGL costs.
2. Keep the Observable compositor and interaction handlers. Builders are
   separate for optical, parametric, topological, fluid and architectural
   families; the 20-state registry drives materials and hold timing.
3. Closed surfaces, internal passages and separate components are procedural.
   Gyroid and Schwarz P use bounded thick **nodal approximations**, not
   mathematical exact minimal surfaces. Voronoi and Diamond have physical
   struts. The Möbius solid closes its width and thickness together.
4. Physical surface settings control IOR, roughness, anisotropy, coatings
   and thin film. Carbon weave is procedurally sampled only on UV-capable
   pieces; primary brushed presets need UVs. Desktop hero optical primaries
   use a half-resolution Three transmission pass when the adaptive tier
   permits it. It can see opaque objects in its local scene, not HTML or a
   separate earlier viewport. Mobile and secondary views use PMREM, not
   screen-space transmission. No path tracing or physical fluid simulation.
5. C² phases retract pieces into a persistent spindle, then assemble the
   next group with staggered folds, turns and constrained displacement.
   There is no blind interpolation of different vertex layouts and no
   alpha crossfade. These are authored geometric operators, not a continuous
   physical simulation of a topology change. Cycle 20 closes on 01.
6. Preserve normal mouse, touch, keyboard and route handoff. The hero has
   an independent toggle that pauses the phase and keeps orbit available.
7. Desktop/mobile LOD, desktop transmission gating, adaptive DPR, bounded
   caches and teardown. The invisible specimen's phase clock does not
   advance while it is offscreen. The **global** existing background still
   has its own RAF; it is not claimed to sleep offscreen. Cached TPMS base
   geometries are CPU-only, with one per field and detail tier.
8. Inspect in the development lab with all states, intermediate transforms,
   angle, LOD, normals, wireframe, draw calls, triangles, memory counters
   and CPU wall-time per render. No lab/debug route is shipped.
9. Run the validation below and check the actual rendered compositions
   before opening a PR. Performance targets (60 fps desktop, 30 fps mobile)
   require physical devices; software Chromium does not certify them.

## Local and reproducible

Use the existing lockfile and Node 24; no new runtime packages or asset
downloads. The lab uses the lockfile's esbuild CLI and your own Playwright
installation (the same as other Observable browser tests).

```sh
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm run build
export PRISMA_LAB_DIR=/tmp/phase-lab
mkdir -p "$PRISMA_LAB_DIR"
cp scripts/observable/prisma-lab/index.html "$PRISMA_LAB_DIR/"
./node_modules/.bin/esbuild scripts/observable/prisma-lab/entry.ts --bundle --outfile="$PRISMA_LAB_DIR/bundle.js"
./node_modules/.bin/esbuild scripts/observable/prisma-lab/contracts.ts --bundle --platform=node --outfile="$PRISMA_LAB_DIR/contracts.cjs"
node "$PRISMA_LAB_DIR/contracts.cjs"
# Open the lab index locally, or export all browser witnesses:
# Set PLAYWRIGHT_MODULE and OBS_BROWSER_BINARY to your installed tools.
node scripts/observable/prisma-lab/capture.mjs
# Optional no-audio clip assembled from actual browser renders:
ffmpeg -framerate 24 -i "$PRISMA_LAB_DIR/motion-%03d.png" -c:v libx264 -pix_fmt yuv420p "$PRISMA_LAB_DIR/prisma.mp4"
# Test the exact app served by npm start, with OBS_BASE_URL pointing to it:
node scripts/observable/check-matter-browser.mjs
```

Convert the generated `poster.png` and `poster-narrow.png` to WebP with
Pillow `Image.save(...,quality=92,method=6)` retaining RGBA. These are
captured from the new renderer using the no-transmission fallback, so the
same design is recognizable even when WebGL is unavailable.

### References

- [Schoen, original TPMS report (NASA)](https://ntrs.nasa.gov/citations/19700020472)
- [Three r182 transmission pass](https://github.com/mrdoob/three.js/blob/r182/src/renderers/WebGLRenderer.js#L1832-L1944)
- [Three.js physically based material parameters](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- [Burley, physically based shading (Disney)](https://www.disneyanimation.com/publications/physically-based-shading-at-disney/)

### Validation evidence in this revision

- Four read-only preparation experiments; material parameters checked over
  160 combinations. Geometry contracts: 40 state/tier combinations, finite
  unit normals, valid winding, exact deterministic reruns and closed edge
  neighborhoods (modular seams remain separate authored components).
- 434 software-Chromium renders: all desktop/mobile holds, all adjacent
  transitions sampled at 26/50/74%, and 270 animation frames from six
  excerpts, including the wrap. No WebGL/shader errors. Independent visual
  review prompted sharper optical tips, a rebuilt Split Crystal, smoother
  implicit fields and a ribbed Metamaterial.
- Isolated branch validation: 2,600–21,892 submitted triangles for desktop,
  1,376–10,984 for mobile; up to 14 draw calls, three live states in cache.
  Submission+capture setup CPU time (not GPU, not FPS): median 0.85 ms
  desktop tier / 0.70 ms mobile tier for the sampled 234×256 lab draws;
  p95 19.32 and 4.34 ms including cold stages.
- Transmission witness: one extra opaque capture with glass on, none with
  it off; all neighbor-viewport pixels matched exactly after both draws.
  Browser tests checked autoplay, pause/resume, manual and keyboard rotation,
  native vertical touch scroll, identity handoff and forced context restore;
  reduced motion keeps poster-only behavior.
- Full repository lint returned 25 errors and 11 warnings in the base as
  well as this revision. Scoped lint and TypeScript pass. No unrelated UI
  changes or suppressions were made to sweep those findings under the rug.
