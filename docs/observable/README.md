# The Observable

An editorial portfolio with a navigable spatial layer, rather than a WebGL-only microsite. HTML carries the copy, anchors, navigation, videos and the portfolio's complete reading order. Modelled objects supply a second, visual reading of the same work.

## Art direction

An optical instrument introduces the problem of making complex systems visible, without pretending to be a portrait. Each exhibit then interprets the work with a different object, instead of re-skinning the introductory instrument.

| Asset | Visual metaphor |
| --- | --- |
| Identity | Ceramic and dark-alloy perception observatory with a separate computational layer. The real photograph remains on About. |
| Documentary Engine | A cutaway assembly with research cassettes, edit lanes, optical carriage and export plate. The artefact is explanatory, not a screenshot of the engine. |
| Wiel | A raked terminal with capture and review layers and a clearly simulated order panel. Never linked to a real account. |
| BBVA | Interleaved microfrontend layers and conduits. No internal layouts or data. |
| Johnson & Johnson | Dispersed observations resolve into an indexed structure. No patient data. |
| Banco Hipotecario | A foundation and progressively assembled layers describe a greenfield system. |
| CITY | A light exterior diorama, not an embedded copy of that experience. |
| PIP-BOY | An exterior instrument display. The real PIP-BOY route is isolated. |
| Archive | An orbital engraving and stacked graphite field plates; the article body remains text-first. |

### References and decisions

- [Dogstudio](https://dogstudio.co/) and [Lusion](https://lusion.co/) suggest committing to a signature object, materials and light. No reference art is imported.
- [Active Theory](https://activetheory.net/) and [Bruno Simon](https://bruno-simon.com/) motivated a fully navigable world with a direct professional route. Native links remain the default, and scroll is not captured.
- [35mm](https://tympanus.net/codrops/2025/05/30/deconstructing-the-35mm-website-a-look-at-the-process-and-technical-details/) and [KODE](https://tympanus.net/codrops/2025/06/16/inside-the-frontier-of-ai-webxr-real-time-3d-crafting-kode-immersive/) informed hard-surface joins, face details and shared material batches.
- [Emotion Agency](https://tympanus.net/codrops/2026/12/18/emotion-agency/), [More Than a Portfolio](https://tympanus.net/codrops/2026/04/28/more-than-a-portfolio-building-a-scroll-driven-3d-world-with-something-to-say/) and [Trionn](https://tympanus.net/codrops/2026/07/15/the-architecture-behind-trionn-coordinating-gsap-three-js-lenis-and-web-audio/) informed the continuous exhibition idea. No external animation library or scroll override was necessary for this implementation.

## Runtime

The locale layout mounts one deferred transparent renderer for editorial routes. An allowlist excludes CITY and PIP-BOY. Visible exhibit slots share that context with rectangular scissor regions, inspired by [Drei View](https://drei.docs.pmnd.rs/portals/view). There is at most one reusable scene per known asset key, not one renderer or environment per card. Models load on demand, with at most two concurrent loads and at most three visible views. Narrow screens don't prefetch offscreen GLBs, and the visible poster is allowed to finish before the renderer starts. The Home hero has a 640 px source on narrow screens. No remote models, decoder, texture or environment fetches. The archive uses the same scene in an editorial composition, not a full-screen animation behind text.

The frame scheduler pauses when hidden or when there are no loaded views in the viewport. It also stops after the brief camera settling period: static reading does not keep a 60 Hz GPU loop alive. It caps DPR by viewport and adapts it with separate thresholds and hysteresis. Camera and orbit vary by exhibit, scroll progress, and pointer; pressing a diagram step selects a subassembly. A single low-cost shader draws small calibration cues under the object, not a full-screen effect. No global bloom, custom scroll, mandatory animation, or sound. Native links preserve history and direct entry. The canvas never holds route changes. For a visible, loaded Documentary Engine or Wiel artifact, a marked Home or Projects link can carry the same live mesh to the case composition. Home can do the same for the abstract Profile instrument. The source rectangle is captured without intercepting the link; the viewport, camera and key light interpolate after the new destination mounts. A second link, browser history, hidden tab, context loss, or a destination that arrives late cancels/skips the visual. Cross-language, modified clicks, unloaded objects, direct URLs, and excluded experiences keep normal navigation. The effect is limited to same-object links, not a transition overlay on every route.

Every slot includes a rendered WebP from the corresponding model. The static image remains if initialization or a particular load fails, and comes back on context loss. Reduced motion uses the static composition and never needs a context. The footer also offers a reversible static view setting; it persists locally when storage is available and never overrides reduced motion.

## Add an exhibit

1. Model an original object with a clear silhouette, a curated material set, named rigid subassemblies, and no confidential geometry or data.
2. Generate a Y-up GLB centered near the origin, ideally under 600 KB, plus a matched transparent WebP. Source scripts in `scripts/observable/` show reproducible local Blender exports. Keep private likeness material, source photographs, secrets, and bulky working .blend files outside this public tree.
3. Register an ID, caption code, camera and lighting in `src/features/observable/artifacts.ts`. Supply localized HTML and links independently of the art. Use the same ID to reuse the object in multiple compositions.
4. Verify GLB limits/version and poster packaging (`node --test scripts/test-observable.mjs`), then run Next build and typecheck. Inspect both real WebGL and static views, mobile first. Test click/focus, no WebGL, reduced motion and repeated navigation. Do not present procedural explanation as actual execution. The two real MP4s remain separate from GLB files and download only when played.
5. Document the measured renderer, asset bytes, draw calls and triangle count. Software WebGL is useful to prove geometry mounts and to find regressions; it does not certify mobile FPS or field [Core Web Vitals](https://web.dev/articles/defining-core-web-vitals-thresholds).

## Remaining substantiation

A recognizable personal sculpture needs adequately lit multi-angle reference photos and a local likeness workflow; the current non-portrait alternative is intentional. No photo is sent to an external provider. A real user-perceived delay target, field metrics and hardware-specific frame rates require representative devices and longitudinal data; no synthetic run is a guarantee.

The profile ties six skill areas to concrete exhibits and lets visitors select earlier client-work artifacts along the same trajectory without hiding the textual chronology. Archive reads distinguish an empty collection, a missing entry and a failed read; retries reissue the existing query. No write behavior or authorization changes.

For the browser regression matrix, use Playwright from your test environment (no runtime dependency is added), start a local production build, and run `OBS_BASE_URL=http://127.0.0.1:3000 node scripts/observable/check-browser.mjs`. A sandbox with a bundled Chrome can provide `PLAYWRIGHT_MODULE` and `OBS_BROWSER_BINARY` explicitly. Set `OBS_SOFTWARE_WEBGL=1` only for a controlled test host with SwiftShader. The matrix checks editorial routes at ten desktop, tablet, narrow and landscape sizes, and the shared-object handoff with keyboard and touch.

## Interactive orbit and current company marks

Every loaded exhibit supports mouse drag, horizontal finger drag, a tap/Enter
step, and arrow-key control with Home to restore its original pose. Vertical
touch scrolling and zoom remain native. The single scissor renderer applies
an independent transform for each exhibit; same-object route flights carry
its manual orientation. Posters in Static and reduced-motion modes do not
present a fake interactive control. The CITY and PIP-BOY applications are
unmodified; their standalone showcase models are interactive.

The three career marks are geometric reliefs, not raster overlays. See
[asset provenance and regeneration](../../scripts/observable/marks/README.md)
and the [image-to-object skill](../../.agents/skills/image-to-object/SKILL.md).
Run `scripts/observable/check-orbit.mjs` with local Playwright to exercise the
nine models, mobile touch scrolling and the route handoff.

### Identity Prism: procedural collection

The identity keeps a single deforming mesh and shader. Twenty authored profiles
share topology, so geometry and each material response blend in place. Local
coordinates drive the material patterns; there are no downloaded textures or
environment maps specific to this object. Refraction-like coloring is analytic
shading, not a physically traced view through the exhibit. The sequence
holds for 2.35 s and morphs for 0.90 s, including 20 → 01. Manual orbit still
works. Dragging or choosing the prism's pause button pauses the sequence.
Reduced-motion mode and failed WebGL initialization keep the existing poster.

With Node 24, check `node scripts/observable/check-prism-cycle.mjs` and
`node scripts/observable/check-prism-forms.mjs`. The browser smoke
`scripts/observable/check-prism-browser.mjs` runs against the production build
and uses the same `PLAYWRIGHT_MODULE`, `OBS_BASE_URL`, and
`OBS_BROWSER_BINARY` options as the shared exhibit smoke. No package added.

Technical references: [Three.js BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html)
and [Physically Based Shading at Disney](https://www.disneyanimation.com/publications/physically-based-shading-at-disney/).
