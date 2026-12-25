# Heat diffusion A/B comparison

The initial previews are not photographs: they are the exact existing analytic visualization rasterized at 896×648 from `renderHeatVolume(ctx, mode, 0.9, -0.85, 0.4, true, 2)` in Chromium Canvas2D, then encoded WebP quality 0.92. They show the existing normalized Gaussian marginal and instantaneous flux at an identical camera and time. No new simulation, material data, or private input is involved.

| Preview | Bytes | SHA-256 |
|---|---:|---|
| isotropic | 38514 | f788723f36d658f4d9e0428802ad2abc9f0ed83849f2e302db37a1799abd1154 |
| anisotropic | 47648 | c6155abb3e7240c0da278c4732e3e7996a00e24434e39719dda79fe67f66a970 |
| diagonal | 39762 | 95c3e198ab4bed1d010c7e4ac013758ef4542cbe2ade28addba4686cd3061ac7 |

The default is still side-by-side; the optional A/B wipe shares time, camera, exact scales, and color transfer. The existing diagonal switch chooses diagonal vs full tensor in wipe mode. A native range input or direct pointer drag adjusts the clip, so dragging the divider does not recompute the field. Offscreen drawing is deferred using IntersectionObserver (120 px margin); playback keeps the existing 448-pixel cap, while a settled view can use up to 896 backing pixels with CSS-sized annotations. A 2× backing store is intentionally not enabled during animation: software Chromium 448px rendering took approximately 23–77 ms per sample and 896px 92–136 ms before integration, not a cross-platform GPU benchmark. DPR is capped at two. No JS and unavailable Canvas2D show the initial labeled posters instead of blank panels.

References: [Canvas scaling and optimization](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas), [Intersection Observer](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API), [WAI image alternatives](https://www.w3.org/WAI/tutorials/images/).

Validation: existing mathematical tests, new static asset contract, portfolio anchor and registry tests. Production Chromium at 390 DPR2, 1280 DPR1, 320 DPR2: zero canvas pixel writes during divider changes at fixed time; idle native widths 646, 728, 512; moving cap ≤448; keyboard, original three-card mode, time, view and playback were tested. EN/ES no-JS poster decoding tested. No changes to the governing model or its scientific claims.

Independent raster regression: 18 matched baseline/current 448×324 renders (three modes, three times, both flux settings) were byte-identical in decoded RGBA with annotation scale 1.
