# Matter V3: research and visual checkpoints

Base audited: production `875ecb7`. V2 has a single folded film, seeded
droplets, three ellipsoidal density lobes, and branching plasma. Keep its
working WebGL2 orbit, scrolling, pause, poster, renderer lifecycle and shared
viewport. This roadmap does not treat V2 as a match for the eight new targets.

| Target | Must read on screen | Path | Baseline visual gap |
|---|---|---|---|
| Ink | Pink rolled opaque folds among finer cool sheets, three-dimensional occlusion | Independent dye tracers, analytic curl velocity, fixed-step RK2; assess bounded transport correction and projection separately | No dye transport |
| Nebula | Lopsided, shifting dark cavity with bright cream and amber walls against cool ragged material | Object-space 3D field and extinction; avoid a symmetric torus and unshadowed additive coloring | No cavity and largely ramp-based lighting |
| Advected tracers | Tall blue whorls with underlying warm material; ribbons and stray grains | RK2 along seeded 3D curl field, stratified sources, distinct trajectory histories | Droplets do not form tracer bands |
| Thin films | Connected irregular translucent cells and sharp seams, angle-dependent interference | Plateau-inspired junctions; integrate polarized Airy spectrum into a thickness/angle LUT | One sheet with illustrative RGB phase offsets |
| Ferrofluid | Coherent reflective ridges and spikes that respond and relax around the pointer | Regularized dipole driving one damped free surface; not full ferrohydrodynamics | No connected magnetic surface |
| Dust | Occluding rolling clay and pale gray lobes; buoyant fines vs settling coarse grains | Hierarchical density, Beer–Lambert self-shadowing and particle drag | V2 cloud is colored and less stratified |
| Granular | Asymmetric turquoise/pink clusters and a diagonal skirt of grains | Substep position constraints on primary grains with bounded neighbor lists; separate fine spray | No independent grain contacts |
| Diffusion | Fine translucent violet ribbons lifting from a low magenta pool and dissolving | Streaklines in anisotropic advection and a separate soft density field | No sustained wisps |
| Extended | Twelve genuinely distinct later systems | Add only after these eight pass; no recolors to fill slots | Pending |

Both supplied screenshots contain four references. Their toolbar obscures
small parts of ink and nebula; the share overlay obscures the upper region
of ferrofluid and dust. Use unobstructed insets for metrics and note the
limitation rather than reconstructing missing pixels. Never commit the
reference files or use them in production materials.

## References and implementation gates

- [Stam: Stable Fluids](https://doi.org/10.1145/311535.311548),
  [Selle et al.: MacCormack](https://andyselle.com/papers/7/),
  [Crane et al.: 3D GPU simulation](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-30-real-time-simulation-and-rendering-3d-fluids).
  Prescribed curl velocity is not a Navier–Stokes solve. If later solving
  pressure, use compatible gradient/divergence operators and compare measured
  divergence, dye bounds, seeded replay and numerical diffusion.
- [PBRT: transmittance](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance),
  [phase functions](https://www.pbr-book.org/4ed/Volume_Scattering/Phase_Functions),
  [Guerrilla: Nubis](https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine).
  Integrate along real object-space rays. Skip only where a conservative
  envelope bounds the density. Use separate emission and scattering terms.
- [Belcour and Barla: thin-film BRDF](https://belcour.github.io/blog/research/publication/2017/05/01/brdf-thin-film.html),
  [Brakke: minimal surfaces](https://kenbrakke.com/papers/downloads/SurfaceEvolver_ExpMath.pdf).
  Match the analytic zero-thickness and quarter-wave reflectance limits.
- [Bridson et al.: curl noise](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf),
  [Macklin et al.: position-based contacts](https://mmacklin.com/uppfrta_preprint.pdf),
  [Cowley and Rosensweig: ferromagnetic instability](https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/abs/interfacial-stability-of-a-ferromagnetic-fluid/B40DFB1706780F071CDC7B0DFBFF7FCD).
  Fixed steps with deterministic seeds. Bound contact work even when a bin
  is crowded; measure overflow and do not claim fine spray has contacts.
- [Three.js Data3DTexture](https://threejs.org/docs/pages/Data3DTexture.html),
  [Khronos float framebuffers](https://registry.khronos.org/webgl/extensions/EXT_color_buffer_float/),
  [timer queries](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/).
  Stay float-free initially. A float backend needs an actual complete FBO;
  GPU timer queries must reject disjoint samples. Browser CPU submission times
  are neither GPU timings nor measurements on a physical iPhone.

One costly solver at a time; overlap using weighted extinction and
radiance where possible, or transfer seeds/velocity between representations.
No assumption of a common silhouette or a shared palette. Record baseline
and candidate with the same time and framing, then test another yaw and a
fixed-camera time sequence. Review shape, coherence, motion and parallax
visually before publishing. The offline `compare.py` script measures OKLab
quantiles/hues, space, clipping, entropy and multiscale edges from local ROIs;
these metrics complement rather than gate artistic judgment alone.

## Increment 01: nebula

- Replaced the soft ellipsoid cloud with an eroded, depth-dependent shell and
  a displaced opening. The outer envelope disperses predominantly blue light;
  dense interior veins add warm emission to the front-to-back integration.
  The opening changes with yaw; fixed-camera frames show density moving
  without scaling the proxy. The transport is analytical domain warping,
  and the three high-tier light taps integrate the coarse envelope only.
- Three captured candidates: initial hollow shell, wider saturated halo,
  then a broken rim with separated warm core and cool outer gas. The initial
  art review identified a solid cream lip, insufficient fine detail, and a
  small footprint; the third pass improved those points. The reference
  still shows finer texture and greater contrast. Median fine-edge strength
  on the listed clean ROIs was 0.0035 (V2), 0.0092 (candidate), 0.0228
  (reference). These are independent crops, not registered imagery or a
  fidelity percentage.
- Chromium/SwiftShader: isolated 120-frame fixed-camera sequence (24fps),
  three real yaw angles per tier, depth, transmittance and density views, and
  the four-stage integration. No frozen adjacent frames in that witness.
  One draw, 12 proxy triangles. Warm CPU submission p50/p95 0.2/0.6 ms at
  420×336 in the capture harness (not GPU frame time, playback FPS, or
  real-device measurement). No offscreen target or external art.
- Remaining: test physical iOS; improve fine-scale lighting if warranted;
  implement two-channel ink transport next. The other seven targets and the
  20-phenomenon sequence are open. Existing transitions are preserved and
  do not yet implement field transfer on all handoffs.

Reproduce with the existing lab bundle command from
[`prisma-matter.md`](prisma-matter.md), then set `MATTER_EXHIBIT=nebula`
when running `capture.mjs`. Set `MATTER_STILLS_ONLY=1` for diagnostics
without the fixed-camera motion witness.
