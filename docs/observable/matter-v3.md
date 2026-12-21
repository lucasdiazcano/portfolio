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

## Increment 02: two transported inks

Two dye concentrations live on the same closed 3D cell grid. A discrete
curl of compact edge potentials creates paired face fluxes in x, y, and z.
A bounded minmod reconstruction and SSP-RK2 transport the concentrations
at 24 numerical ticks per second. Face fluxes are equal and opposite;
pulsed injectors are explicit sources. This is a **prescribed** 3D velocity
field, not a pressure projection or a coupled Navier–Stokes solve. A
trilinear velocity witness uses the same scaled face field and vanishes
normally at the domain walls.

The renderer uploads two adjacent RGBA8 3D textures only when simulation
ticks change and interpolates in linear concentration. No float framebuffer,
asset download or new runtime dependency is needed. At 28³/20³, the two
textures account for 175,616/64,000 bytes of pixel storage, excluding drivers
and CPU solver arrays. Tier changes adjust ray samples during a beat without
rebuilding the running field. A closed-domain test disables injection and
requires each tracer’s mass drift below one part per million after 60 ticks.
A second run verifies channel-specific injection and byte-identical replay.

A separate offline rotation benchmark on a 32³ grid rejected the tested
bounded MacCormack variants (they falsely increased dye mass on the coarse
test). Face-paired MUSCL + SSP-RK2 reduced relative L2 error and retained far
more mass accuracy than the first-order semi-Lagrangian witness. That fixture
rotates in x/y on a 3D grid; it is not proof of arbitrary flow accuracy.

Visual iterations:
1. Continuous sources made two uniform-looking colored columns; discarded.
2. Pulsed sources, axial and tilted eddies and separate cyan veils produced
   intersecting curls and a descending pink mass.
3. Strong microdetail gave a grainy result at small scale; moderated.
4. Tested RK2 line trails using the actual solver velocity; they read as
   wires across the pigment and were removed rather than included as decoration.
   The delivered view uses only composited volume, absorption, and internal
   shading. Fine details are optical modulation, not additional simulated dye.

The first source reference has finer clean ribbons and brighter highlights;
the current material still reads soft in parts. No claim of a photo match.
Ink enters after dense grains and overlaps the opening nebula at the handoff;
complex physical transfer between all fields is future work. The sequence
runs 20.6 s and uses no new production controls. In the isolated lab, set
`MATTER_EXHIBIT=ink`; `MATTER_STILLS_ONLY=1` skips the temporal witnesses.

## Portfolio hero: one interactive Matter scene

The home header now groups Prisma with two subordinate procedural forms:
an open blue crescent and a folded copper curtain. Both are 3D object-space
density fields, not poster sprites or tinted copies of the core ink.
Their density geometry and time response differ. The same optical-depth
integration and phase clock make them feel like part of one composition.
This is an analytical art model; only the core ink uses the transported
dye grid. Neither satellite runs another fluid solver.

The two small proxy boxes use 12 or 18 ray segments, share one geometry,
and live under the existing orbit and pause controls. The phone layout
stages them diagonally; the title and project links are unchanged. Legacy
decorative morphs and flat halos are suppressed during this hero scene
but remain outside it. Other exhibits keep their identity and the CITY
and PIP-BOY applications are untouched. Reduced-motion and WebGL failure
use separate alpha posters rendered from the same header composition.
No assets or private code were copied from the independent Matter Engine.

Use `MATTER_EXHIBIT=header` to reproduce desktop and compact captures,
including an alternate orbit angle and the two alpha poster frames.

## Home: ten evolving ink looks, then violet liquid

The home has no decorative starfield, point morphs, old droplets or satellite
objects. It keeps its project exhibits, title, accessible controls and
route handoff. Legacy visuals are only constructed for other exhibits/routes
that use them, not by the home animation. The public homepage portfolio
integration remains separate from the private Matter Engine repository.

Ten ordered warm/cool looks change color in linear RGB and slowly shear,
broaden or lift the very same transported dye. Their 2.45-second spacing
has a 1.03-second smooth interpolation interval; a color transition does
not reset the physical grid or replace the context. The home profile runs
a periodic dye source and an explicit exponential sink; closed-system
mass verification still disables both. The shader's small density-coordinate
deformation is an art-directed optical warp, not a change in transport or
a pressure solve. The photo-like rose/cyan state remains the initial view
and reduced-motion poster. There is no visible counter or picker.

The distinct violet specimen begins at about 24 seconds: fine streaks in
curved three-dimensional sheets, staggered translucent cap forms and a
low glowing magenta pool. This was developed from the supplied reference's
composition, not by placing that image on a plane. Version 1's stippling
read as wires; a continuous semitransparent web, antialiased striations
and softer cap geometry improved the next render. The surface animation
uses explicit analytical stretches/rolls and a dielectric-style Fresnel
rim. It is not a refractive liquid solver, a reconstruction of the
photograph, or a transparent volumes benchmark. This choice follows
[Brochu and Bridson's surface approach](https://www.cs.ubc.ca/~rbridson/docs/brochu-sca09-smoke.pdf)
and the [dielectric optics model](https://pbr-book.org/4ed/Reflection_Models/Rough_Dielectric_BSDF)
at the level described, without claiming the full research algorithms.

Reproduce with `MATTER_EXHIBIT=header`. The lab captures ten ink looks and
several liquid instants and views at both sizes. The home chronology
tests guard the optical handoff and exercise a sustained pigment cycle.

## Cloud quality: light baked into moving dye, with a procedural stage behind it

The previous home raymarch spent up to 12 trilinear reads per occupied high
sample (four dyes plus six shadow and two rim reads; low used ten).
Each RGBA volume now stores red/cyan dye concentrations in R/G and their
respective optical depths in B/A. A directional upwind sweep integrates the
two optical depths for each density snapshot; view samples read them alongside
their dye, then evaluate Beer–Lambert transmittance. Interpolating depths
before exponentiation avoids mixing already exponentiated transmittance.
The coarse sweep uses the numerical grid and rounded/storage-limited depth.
The correction factor is an artistic approximation of missing diffuse
scattering, not a multiple-scattering solution. Time/shape stability still
comes from the prescribed two-phase transport. Closed-system transport
tests are unchanged.

The two differently warped dye coordinates therefore need at most four
reads per occupied view sample, not another nested key-light march. This
leaves room for 40/23 ray samples instead of 34/20 and a 30³ desktop
simulation rather than 28³, without lowering output resolution. The highest
filament octave attenuates when the ray cannot resolve it. In a multi-tick
seek, only the two displayed endpoint snapshots are packed and uploaded.
No extra volume texture was introduced. The laboratory tests that a
homogeneous dye gains optical depth with thickness, the two pigments do
not contaminate each other's channels, and encoding is deterministic.

The large back shape is another **depth-bearing volume**, not the retired
background stars or dot sculpture. It evolves from two different warped
density bands at staggered depths. Shaped density and extinction create a
hollow center, bulges and gentle self-shadow; the muted blue/lavender
lighting is subordinate to the center cloud. The rear object belongs to
the shared camera scene rather than the user's orbit target, so dragging
the foreground does not swing the backdrop in front of it. It uses one
proxy draw and 14/9 ray steps, no transport solver or volume texture. It
fades down for the violet liquid. Other project routes keep their own art.

See [Nubis³: rendering voxel clouds](https://www.guerrilla-games.com/read/nubis-cubed)
for the broader design direction of separating density and lighting
detail, and [PBRT: transmittance](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance)
for the optical relationship. This renderer is a small independent
approximation, not a reproduction of the game renderer. Actual GPU/phone
frame rates are not inferred from headless Chromium.
The first packed-light candidate improved visual detail but was not faster in
a readback-synchronized software check. The revision compiles the home branch
separately and clips rays to the union of the occupied voxels of both frames,
inflated for linear interpolation and the maximum styling/warp offsets. It
distributes samples at the same target spacing over the shorter interval
rather than coarsening the nonempty region; blank rays exit early.

## Violet object: prescribed 3D streak sheets

The new liquid interpretation follows the supplied reference's stable cues:
bright low magenta reservoir, an off-center dominant plume, dark gaps, and
thin violet filaments rolling over into staggered translucent caps. The
photo's depiction is a target for framing and optical character, not a
measured fluid dataset or geometry used as a texture.

- [Gharib, Rambod and Shariff: vortex-ring formation](https://authors.library.caltech.edu/records/xzy5y-mpw80)
  explains why a starting jet can roll up and shed a leading cap.
  [Thermal vortex-ring dynamics](https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/thermal-vortex-ring-vortexdynamics-analysis-of-a-highresolution-simulation/DBB3F01AA6AECE6CC89D3C9CB5ED2CCE)
  gives a separate high-resolution example of buoyant thermal rings.
  [Brochu and Bridson: Animating Smoke as a Surface](https://www.cs.ubc.ca/~rbridson/docs/brochu-sca09-smoke.pdf)
  motivates tracking streak surfaces instead of solving a large voxel grid.
  These sources motivate the geometry and flow; they do not identify the
  material or the experimental setup in the reference image.
- The motion, live surface, and optical materials are separable modules.
  A known base plane and asynchronous sources anchor the jets; age-indexed
  trajectories connect to world-space thin films and rolling umbrella lips.
  Independent movement and changing cap ordering drive the silhouette.
  Rendering uses two modest mesh draws for the liquid and its pool; no
  source image, downloaded animation, generative asset or library added.
- The optics use a directional thin-dielectric approximation, not full
  transmission/refraction or order-independent transparency. The scene is
  an artistic tracer model in a prescribed flow, not a CFD free-surface
  solver, and does not imply capillary breakup or conserved visible volume
  in a fully miscible dye. Keep its source treatment separate from material
  parameter estimation.

With camera fixed (yaw .13) at 26.3, 27.8, 29.2, 30.7 and 32 seconds, we
compared the projected lit silhouette above the reservoir. The median
1−IoU of successive masks rose from .104 to .467 on desktop and .112 to
.442 on compact. The mask thresholds are empirical (linear differences
from the dark clear color, normalized per frame) and changes in optical
coverage can influence them; independently, exact time replay and changing
world-space spacing of the same cap tips verify non-rigid geometry.
The compact/high new mesh has 2,856/8,136 vertices and no bitmap textures.
Node geometry-update throughput is not browser or physical phone FPS.

Use `MATTER_EXHIBIT=pigment-veil` for those five matched desktop and compact
stills, alternate yaw, integrated background and fixed-camera 144-frame
sequence. `OBS_VALIDATE_LIQUID=1` also waits for the live app to enter this
phase in the Playwright regression.

### Closed liquid: revised home showcase

The violet phase replaces the translucent ribbon meshes with a closed procedural
surface. The moving shape starts from a shallow irregular pool. A descending drop
and asymmetric impact crown give way to a recoil lobe, neck, detached droplets
and expanding ripples. The pool is part of the same implicit field instead of
an independent luminous disk. It is deliberately **not** a Navier–Stokes or
volume-conserving solver. The user can rotate it in 3D; beat timing, the
ten ink palettes, background cloud, pause, and reduced-motion poster are unchanged.

The WebGL2 renderer clips rays to an object-space box and detects entry and
first exit using bounded sign brackets and bisection with a secant finish. This
does not assume the composed field is a true signed distance. It still can
miss sheets smaller than the chosen step. Desktop and compact quality use at
most 76 and 54 scan intervals. Surface gradients drive water-index Fresnel
and Snell transmission; RGB extinction approximates the dyed water's optical
thickness. Studio windows are a local procedural environment. Exit normals
come from the straight incident chord, not a bent second ray, and there are
no scene refractions or physically simulated caustics. One bounded proxy, no
textures or new dependencies.

Design references: [Michon, Josserand and Séon, *Jet dynamics post drop impact*
(2017)](https://www.ida.upmc.fr/~seon/paper/JetPostDropImpact.pdf) for the
crown/recoil/ejection sequence, and [Pharr et al., *Specular Reflection and
Transmission*](https://pbr-book.org/3ed-2018/Reflection_Models/Specular_Reflection_and_Transmission)
for dielectric optics. The motion is an artistic model, not a replay of the
experimental conditions.

Alternatives compared at the same fixed camera: the ribbon baseline looked
like hanging veils; the initial recoil left too many empty frames; a continuous
impact crown looked solid and attached to a rigid base; hard reflections alone
made it look like lacquer. The selected recoil combines rounded meniscus,
damped traveling waves, transient crown, and softer studio transmission.
Check both viewports in the browser with `MATTER_EXHIBIT=liquid`; the exact
local phase can also be inspected by orbiting after the ink cycle. Software
Chromium tests show draw and motion, not iPhone/Safari performance.

### Gravity–capillary revision

The pool now uses a finite-depth modal **surface** model instead of three
imposed Gaussian rings. Each impact projects onto five radially symmetric,
windowed Bessel modes. With wave number `k`, water depth `h`, density
`rho` and surface tension `sigma`, the mode frequencies satisfy
`omega^2=(g k + sigma k^3/rho) tanh(k h)`. The amplitudes damp at a rate
proportional to `k^2`; the effective viscosity is an art control above the
molecular viscosity of water. The modes are windowed approximations, not
exact eigenfunctions of the visible pool boundary. The second hit excites
a smaller separate packet. First-order zero displaced area is projected
for each sampled mode and maintained to the byte after quantization.
This does not prove global mass conservation of the 3D splash.

The CPU evaluates each 48²/64² single-channel texture once for a changed
visible time. The lookup replaces repeated wave transcendental evaluations
inside the ray march; no new libraries, GPU compute, or assets. The base is
thinner, with a separately modeled transient capillary crown and recoil
ligament. The neck uses a capillary–inertial 2/3 power-law cue and feeds a
ballistic ellipsoid whose nominal volume stays invariant under stretch.
The handoff and thin-sheet shape are approximations, not a pressure solve.
Tracing reduces sample spacing near the surface with a bounded shader loop
to limit holes in the thinner geometry.

References and scope: [Jeschke and Wojtan, Water Wave Packets, SIGGRAPH
2017](https://visualcomputing.ist.ac.at/publications/2017/WWP/);
[Jeschke et al., Dispersive Surface Waves, SIGGRAPH
2023](https://research.nvidia.com/publication/2023-08_generalizing-shallow-water-simulations-dispersive-surface-waves);
[NIST DLMF §10.22](https://dlmf.nist.gov/10.22.E19) for the Bessel integral;
[viscosity-dependent pinch-off regimes, Phys. Rev. Research
2024](https://doi.org/10.1103/PhysRevResearch.6.043131). The references inform
the reduced model, not an assertion that this replicates the papers' solvers
or laboratory splash conditions.

The existing GPU violet pigment phase stays in front of the splash. At
32.75–33.60 seconds the two hand off; the capillary splash then gets its own
segment in the 42-second home loop. Earlier ink palettes and background are
unchanged. Neither phase creates its GPU resources before first use.
