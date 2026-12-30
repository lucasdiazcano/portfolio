# Independent experiment discovery additions

The index expands from 32 to 40 experiences while retaining every existing entry and preview. Eight independent interactive sections have stable public fragment targets, bilingual labels and searchable aliases:

- Matter Engine: Brownian exposure, Snell window, photoelastic disk, finite-depth particle orbits, viscous wave attenuation.
- Spatial Asset Engine: geometric feature edges, two-point diffraction, scene-linear relighting.

Aperture-only and conditional sub-controls do not become unsupported separate destinations. Thin-film detector integration, continuity trace, thermal contact resistance and other nested controls remain discoverable through the parent exhibit and aliases. The Matter/Spatial case navigation follows actual DOM order; expanded desktop rails wrap rather than squeezing all entries into a single row.

## Preview provenance

The existing 32 files remain byte-for-byte unchanged. The new 320×180 WebPs come from actual local production-browser captures of the already-public exhibit source at local commit `524ce901345a11419cffb9494a7996bdaebec6d1` (equivalent to production main `65c28d2`). No private engine output, generated imitation, or external assets. Canvas bytes or visible public render elements are captured; paired views are fitted without stretching and encoded WebP q80.

Reproduce with a built local portfolio server:

```bash
FINDER_TEST_URL=http://127.0.0.1:3281 EXPERIMENT_CAPTURE_OUT=/tmp/experiment-additions node scripts/capture-experiment-index-additions.cjs
python scripts/pack-experiment-index-additions.py /tmp/experiment-additions public/observable/experiment-index/visual
```

New preview states: longest Brownian exposure vs same initial spot; Snell air/water at 1 m and 60°; photoelastic 1000 N per contact, white-light circular; finite depth h=λ/8, λ=17.2 mm (magnified three orbit inset); viscous λ=5 mm, ν=4 cSt, t=0.25 s compared with inviscid; feature-edge all vs 30°; two-point Rayleigh at 6 mm aperture; scene-linear left/right 100/0% power. Labels describe computed models rather than photos. The preview is illustrative evidence, not a live render.

Total new assets: 26,672 bytes; overall 40-file payload: 173,568 bytes (on-disk WebP bytes), below scaled 185,715-byte budget. No client-side image downloads before search or explicit browsing. The original capillary thumbnail was already 320×200 and remains untouched; all eight additions are exact 320×180.
