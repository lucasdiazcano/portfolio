# Home experiment entry shelf

The home projects section already had an engine atlas and the full experiment
directory downstream, but reaching a specific working exhibit required a
separate project selection. The server-rendered shelf is placed immediately
after the project jump index and before the atlas. It selects one distinct
interactive experiment for each of the four public cases:

| Case | Exact exhibit | Actual local preview bytes |
|---|---|---:|
| Documentary Engine | film-scale-lab | 5,782 |
| Wiel · Dragonfly | depth-counterfactual (simulated orders, no real trades) | 6,266 |
| Matter Engine | photoelastic-disk-lab | 3,380 |
| Spatial Asset Engine | scene-linear-relight | 4,524 |

All four previews are existing 320×180 WebP evidence from the public experiment
manifest (19,952 bytes total); no new media assets or private project data.
The card includes its specific evidence caption and localized descriptive
copy. The count link derives from the current directory rather than a literal
count. Each card is one semantic locale-aware link with `prefetch={false}`,
the same public target and full native no-JavaScript fallback. Images are lazy
decoded with intrinsic dimensions, no image crop. No client lab/search module,
new WebGL or runtime, no hero or prior home content changes.

Production Chromium verified at 1280/390/320 pixels in EN and ES (six cases):
no horizontal overflow or uncaught errors, interactive targets ≥44px,
visible keyboard focus, actual decoded preview dimensions and native link
destinations. With JavaScript disabled, all ten localized shelf and directory
links navigated to their exact unique anchors in the target viewport.
Existing home initial scripts stayed exactly 15 and 349,940 transferred bytes
in the local cold-browser measurement; home client-reference manifest remains
23 keys. After shelf visibility and page settling, hovering every new link
triggered no RSC prefetch in six cases. Existing home links retain their own
prefetch behavior; this is not a claim that the entire home performs no
prefetch or that site performance improves globally. No route-specific lab
runtime is introduced in the home bundle.

References: [Next.js prefetching guide](https://nextjs.org/docs/app/guides/prefetching),
[W3C link purpose](https://www.w3.org/WAI/WCAG21/Understanding/link-purpose-in-context),
[W3C target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum).

Final production build (24/24 pages), typecheck and scoped ESLint passed.
The new static catalogue/provenance/preview-budget test passed. Existing
observable suite 18/18 passed, and original Wiel Home Showcase and Matter
Showcase each passed eight real desktop/mobile bilingual browser cases
including their existing fallback checks. No feature regressions identified.
