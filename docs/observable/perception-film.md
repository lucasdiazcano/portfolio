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
