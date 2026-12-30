# Pip-Boy housing, display and render-pass validation

## Scope and method

This is an original procedural product-style model, not a photographed or measured device. The route keeps its original screen plane, data, keyboard/pointer navigation, orbit controls and measured camera-fit layout. Its coating, surface roughness, shapes and illumination are intentionally authored examples rather than a calibrated material or CRT model.

- [Three.js PBR material](https://threejs.org/docs/pages/MeshStandardMaterial.html) and [color management](https://threejs.org/manual/pages/color-management.html): pigment is sRGB, roughness/height are linear data; paint and rubber are dielectric, bare fasteners/trim metallic. The original dark PNG is no longer fetched for the device. Two deterministic 256² RGBA maps use 524,288 base bytes (approximately 699k with mipmaps), rather than the original 2624×1632 RGBA image's 17.13MB decoded base. Actual baseline browser transfer was 8,184,656 bytes for that image; this request is absent in the candidate. Texture memory figures are estimates, not measured GPU residency.
- [RoundedBoxGeometry](https://threejs.org/docs/pages/RoundedBoxGeometry.html) gives actual curved edges. The knurl has real radial ridges; louvers have separate recessed gaps; small details are tessellated less densely. Same-material, same-shadow-state static panels use a geometry batch, with original UVs and rigid transforms. Other repeated details are instanced. The display, interactive scene, control callbacks and data remain separate.
- [Khronos GLSL derivative functions](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf): the CRT mask attenuates, never adds alternating luminance to black pixels; mean transmission .96 and range [.92,1]. Derivative-based low-pass attenuation suppresses subpixel scanlines. The original display plane is unchanged and uses undistorted UV hit coordinates; internal height4.06 with physical aspect3.5:2.2 gives width6.459 and approximately 1.1485× virtual text scale relative to the former perspective at the UI plane. The thin glass cover is an approximate PBR surface, not simulated curved-glass refraction.
- Fixed local studio directions, user-selected daylight color/intensity and local environment reflection sources. Reduced-motion mode holds the object transform and directional key fixed; the per-light depth map is refreshed on setup and context restoration and cached thereafter. Color/intensity and camera orbit/reset do not invalidate a directional shadow. Normal motion retains every-frame shadow updates; effect cleanup restores the prior autoUpdate property.

## Numerical and source tests

`node scripts/test-pipboy-visual.mjs`:
- Two seed-deterministic maps and distinct seed output; RGB ranges107–130,116–139,94–115, roughness byte122–163; correct color-space annotations.
- Actual rounded geometry for 13 panel dimensions, main300 and small108 triangles, extents within1.91e-7 scene units. Real knurl radii .11088–.13. Logo curve subdivisions8→4 reduce actual three-stdlib text triangles17,856→9,312; independent fine-vs-coarse outline distance≤.000279 local unit.
- Five batches, 17 static parts, 4,332 triangles retained. Independent rigid per-position error≤1.073e-7, normals≤3.125e-8, UVs exactly equal. Screen mask mean discrepancy≤1.28e-14 across101 derivative widths.
- Existing `node scripts/test-pipboy-fit.mjs`:1000 arbitrary box/direction/aspect cases and8000 actual Three corner projections; NDC≤.880000000000004.

## Actual browser evidence and bounded results

Matched reduced-motion desktop1440×900 and mobile390×844, local Chromium software WebGL:

| Metric | Original fitted route | V2 visual | V3 batched |
|---|---:|---:|---:|
| Native device outer triangles | not instrumented | 17,928 | 17,928 |
| Native mesh entries | not instrumented | 54 | 42 |
| Blank display green high-pass RMS, desktop | 18.211 | .008527 |  .008527 |
| Blank display green high-pass RMS, mobile | 17.803 | ~0 | ~0 |
| Body display-luma median, desktop | 24.50 | 93.58 | 93.58 |
| Body display-luma median, mobile | 23.72 | 94.29 | 94.29 |

The first visual candidate exceeded the preregistered 30,000 outer triangle limit at 30,888. Logo and tiny-curvature tessellation were reduced before V2 rather than weakening the gate. V2/V3 reduced-motion stationary exterior pixel comparison (excluding time-varying screen content): desktop172,287 pixels RGB MAE .0000793 code, p99=0, fraction>2 codes .0000058; mobile27,379 pixels MAE .015998, p99=1, max1. Actual V2/V3 matched orbit silhouette differences: desktop287,451 pixels MAE.000246/p99=0; mobile42,600 pixels MAE.095/p99=1. Reset exterior MAE.0000793 desktop and.016 mobile. Night stars are randomized, so no full-frame equality claim. This is actual rendered equivalence within tested poses, not a universal photometric guarantee. Final V3 native desktop/mobile pointer sweep passed all eight geometrically projected STATS/PROJECTS/SKILLS/DATA taps, day/night/orbit/reset captured, zero external requests or page errors; the old desktop DATA tap failed once (preserved negative). Small dotted shadow edge alias remains in the visual model. The full device view on mobile still limits glyph pixel size; an explicit screen-focused view is a separate opportunity.

### Measured render submission and diagnostic software timings

Normal-motion, sequential same-host software-WebGL pass witness (finite frame observations, not hardware FPS, not a general speed claim):

| View | Original draws / median ms | V2 draws / median ms | V3 draws / median ms |
|---|---:|---:|---:|
| Desktop | 97 / 700.00 | 132 / 924.95 | 114 / 824.95 |
| Mobile | 98 / 266.65 | 132 / 299.95 | 115 / 258.35 |

Observed normal V3 vs V2 draw count −13.6%/−12.9%, software median time −10.8%/−13.9%. Render-pass viewport classification: main scene56→44 draws; active shadow8→3; inner screen52–53 and bloom15 unchanged. V3 reduced-motion steady shadow8→0, draws131→111.5 desktop,132→112 mobile. Software medians908.35→900.00 desktop and266.70→283.30 mobile are not a consistent speed improvement; the deterministic redundant draw suppression is the verified result. Night/orbit/reset retain zero shadow draws in reduced mode, normal preference restores three, reducing again returns zero after initial refresh. A transient nonfinite `drawElementsInstanced` argument in the existing text path invalidated the initial aggregate triangle submission counter; it is retained as a diagnostic, not treated as measured geometry. Actual outer scene graph count is separately verified.

### Slow-renderer loading regression

The first combined V3 viewport sweep passed five of six cases, but EN1440 still displayed the decorative loader after actual screen readiness. A direct recheck observed `LOADING... 100%`, `1/1 ASSETS` at6.504s with actual screen ready at6.448s; the cover only disappeared at25.054s (18.605s later, software scheduling). The fix scopes a CSS gate to the Pip-Boy shell and hides the loader as soon as **both** actual fitted-device and terminal-readiness attributes are present; no arbitrary extra timer or geometry changes. The original asset progress mechanism remains before readiness. A native EN1440 MutationObserver observed loader `display:flex` at851ms, then actual readiness at6233ms with its DOM still present but computed `display:none`; all nine native control center hit tests passed, no external requests/errors. `display:none` removes the decorative overlay from pointer interception and the accessibility tree.

The corrected combined production build then passed all six native EN/ES cases (1440×900, 390×844, 320×640), 72 actual toolbar/theme/resized center hit checks, two keyboard/detail/wheel flows and two reduced-motion cases; no page errors or external requests, loader hidden in all six. Production build/typecheck passed. The loader correction changes only the scoped decorative overlay; the earlier V3 material, geometry and render-pass witnesses remain applicable.

### Reproduction

Run the production build and local server for the original and candidate on separate sequential ports. Browser tools use a local Chromium executable (`CHROMIUM_PATH` defaults to `/tmp/chromium`):

```sh
node scripts/test-pipboy-visual.mjs
node scripts/test-pipboy-fit.mjs
PIPBOY_BASE=http://127.0.0.1:PORT PIPBOY_OUT=/tmp/pip-before PIPBOY_PHASE=baseline python scripts/test-pipboy-visual-browser.py
PIPBOY_BASE=http://127.0.0.1:PORT PIPBOY_OUT=/tmp/pip-after PIPBOY_PHASE=candidate PIPBOY_MATCH_BASELINE=/tmp/pip-before/results.json python scripts/test-pipboy-visual-browser.py
python scripts/compare-pipboy-visual.py /tmp/pip-before /tmp/pip-after /tmp/pip-comparison
PIPBOY_BASE=http://127.0.0.1:PORT PIPBOY_OUT=/tmp/pip-regression python scripts/test-pipboy-browser.py
PIPBOY_BASE=http://127.0.0.1:PORT PIPBOY_LOADER_OUT=/tmp/pip-loader python scripts/test-pipboy-loader.py
PIPBOY_BASE=http://127.0.0.1:PORT PIPBOY_PERF_OUT=/tmp/pip-perf PERF_MOTIONS=no-preference,reduce PERF_CACHE_WITNESS=1 python scripts/test-pipboy-render-passes.py
```

Timing depends strongly on software renderer, browser, host load and resolution. Visual tests cover the actual route and native projected tab coordinates, not a replacement screenshot or synthetic display.
