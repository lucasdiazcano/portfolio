# Public browser visual mini-documentary preview
This feature is an on-device visual experiment, not a publicly deployed
private Documentary Engine worker. It uses the previously public checker-shadow
film frame and public single-element lens ray model. No private code or data
was imported, no prompt is sent to a server, and no narration is generated.
Five reviewed six-beat topics are available in English and Spanish question
aliases: perception, optical focus, diffraction, Brownian motion and [thermal conduction](browser-thermal-film.md). Unknown or compound prompts fail closed. The user can vary a visual
parameter (modeled thermal diffusivity for heat conduction), choose portrait or landscape, inspect the exact timeline, play and
generate a new silent WebM. This is not model-authored open-domain generation.
The preview avoids background animation until explicitly played. Codec support
is probed on-device. When unavailable, the preview remains usable and export
is disabled honestly. Cancel stops the actual encoder and releases buffers.
No hosted render, paid API, credentials, hidden prompt forwarding or storage.
Scientific sources: E. H. Adelson (2000), Lightness Perception and Lightness Illusions,
https://web.mit.edu/9.35/www/archives/2020/vision/papers/lightness_review.pdf ;
OpenStax University Physics volume 3, Thin Lenses,
https://openstax.org/books/university-physics-volume-3/pages/2-4-thin-lenses .
The lens explicitly uses geometric refraction and no diffraction; a paraxial or
spherical-aberration-aware focus estimate is not a calibrated camera.

Verified 2026-12-24: actual Chromium desktop EN 1440px generated perception
wide (960×540), mobile ES 390px generated focus portrait (540×960). Browser
export + download + metadata validation took 42.232s / 43.658s on this software
test environment (not real phone or hardware performance). Independent FFprobe
and decoded framemd5 each confirmed 60.000s, 1,440 unique frames, exact
microsecond frame timestamps, native 24fps and one VP8 video track only.
4,071,993 B / 9,895,383 B. Actual preview/seek/play, unsupported question,
cancellation, responsive layout and no page errors; 320px codec-disabled
still previews but disables download, and no-JS static scope/anchor works.
The exporter independently passed actual VP8 H/V and VP9 fallback. Ten
relevant tests, typecheck/build and scoped lint passed. No additional assets;
existing checker image and lens model only.
