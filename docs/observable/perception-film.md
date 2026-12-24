# Documentary Engine: The World We Experience
Portfolio example, 10:00, 1280×720 native 24 fps, English narration and selectable English/Spanish captions. Fifty locally authored scenes and ten navigable chapter marks. The full H/V editions are retained privately outside this public repository. This page contains only the authorized scientific film and public source credits, not private production work.

## Reproducible static artifact
The public web master is stored as eleven consecutive byte parts under `media/perception/` with per-part and full SHA-256 checksums. The local stdlib-only Node script assembles the exact MP4 before development and production builds; no media hosting service, runtime proxy, paid storage, new dependencies, security settings or MSE changes are needed. The generated MP4 is ignored by Git. The old example is available in repository history. Commands:
```sh
npm run assets:perception
node scripts/test-observable-media.mjs
npm run build
```
The bundle is fail-closed on invalid part names, sizes or hashes and publishes the assembled movie by rename. Native browser media controls, range requests, chapter jump and the existing bilingual transcript still work. Source credits: `public/demos/documentary-engine-sources.md`.

## Reframing witness (public stills only)

The editing suite includes a separate delivery-format viewer. Eight existing 960 × 540 reference stills are shown without downloading the 10-minute source. For each target aspect ratio, integer crop dimensions use `k = floor(min(W/rw, H/rh))`, so the preview has exactly the requested ratio without stretching or upscaling. The center is clamped to the source bounds, and the retained-area indicator measures crop area / source area. Drag the matte or use the X/Y sliders with the keyboard; guides are optional. PNG export uses the original decoded WebP rectangles through a local canvas at the exact crop dimensions (e.g. 297 × 528 for 9:16). This is an exploratory crop of a still, not scene-aware reframing, the vertical version of the film, or a change to the EDL. No private production assets, requests to the engine, or new dependencies. Run `node --experimental-strip-types --test scripts/test-documentary-framing.mjs scripts/test-documentary-edit.mjs`.
