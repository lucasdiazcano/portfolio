# Observable: one evolving cloud, liquid and crystal field

The home has one Three.js box proxy `(4.6, 2.9, 2.7)` and one transparent
draw. The profile and the remaining legacy exhibit still use the previous
renderers; the former home layers are not instantiated on the home route.
Only clock, phase, quality and pointer light offset update on the CPU.
There are no fluid time steps, density grids, simulation arrays, or texture
uploads for the home sculpture.

In the original version, seven smoothly joined ellipsoids established the shared 3D
envelope. An analytic curl warps gradient/cellular (Perlin–Worley
style) FBM around the fringes; bulk evaluation takes a cheaper path.
The view loop integrates extinction and Beer–Powder light, with a double
Henyey–Greenstein phase and three weighted energy terms. Shadow rays
sample a lower-frequency proxy. The 8-neighborhood cellular reconstruction
is a bounded approximation, not an exact global Worley search. This is
a procedural cloud style, not a weather simulation.

Condensation is an **object-space field**: position and coarse density offset
the phase. In the same front-to-back view march, the first visible signed
crossing is bracketed and refined. Only the cloud in front attenuates
the surface contribution before the remaining vapor is integrated.
At the pure liquid endpoint no vapor is sampled, and at the cloud endpoint
no liquid field is evaluated. Local gradients use tetrahedral finite
differences at epsilon .0025. Liquid roughly contracts by 14%, with
periodic folds, capillary displacement and five implicit satellite lobes.
This is not a volume-conserving surface tension or fluid solver.

A single internal liquid path finds the back interface. The entering and
exiting directions use dielectric Fresnel/Snell, path absorption and studio
reflections; the desktop red/green/blue split reuses the geometric exit
rather than tracing three surfaces. If the exit is internally reflective,
the reflected direction samples the studio environment without tracing
a second bounce. That environment is analytic, not refraction of the DOM.
The optional nucleation particles are intentionally absent.

Desktop: at most 40 view steps, 4 low-frequency shadow samples per lit
sample, 3 edge FBM octaves, 4 entry bisections plus a secant estimate.
Compact: 24 / 2 / 2 / 3. Empty cloud regions skip early; the hash jitter
is spatially stable. Both states provide scene-linear color to Three's
`tonemapping_fragment` and `colorspace_fragment`. No additional screen passes.

Previous two-state cycle: 0–1.5 s cloud, 1.5–4 condense, 4–6.1 liquid,
6.1–8.8 evaporate, 8.8–10 cloud hold. The field still takes one periodic
analytic trajectory per loop; the authored timebase maps 10 seconds onto it. Position, illumination warp and field close at the seam.
Camera orbit, pointer light and the pause clock remain independent.
The previous timings below are historical, not measurements of the genome renderer.
The software browser is a correctness/visual witness, not device FPS.
Existing historical lab contracts are preserved.

Sources: [Schneider and Vos, Nubis](https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine);
[Bridson et al., Curl-Noise](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf);
[Pharr et al., Specular Reflection and Transmission](https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission).

## 22-second phase score and direct sublimation

`HeroStates=(cloud,liquid,crystal,granular)` is a partition of one with at most two
non-zero components. `solidness=liquid+crystal` controls the spatial
vapor/surface coupling; the internal material ratio is `crystal/solidness`
when a surface exists. With no liquid weight on the returning leg, the
facet field is directly attenuated and revealed through vapor. It never
runs back through the liquid branch during sublimation.

| Seconds | State |
| --- | --- |
| 0–1.8 | Cloud |
| 1.8–4.6 | Condensing |
| 4.6–7.4 | Liquid |
| 7.4–10.6 | Crystallizing |
| 10.6–13.8 | Crystal |
| 13.8–16.8 | Sublimating |
| 16.8–17.6 | Cloud |
| 17.6–20.8 | Granular (exclusive) |
| 20.8–22 | Cloud (handoff) |

Crystal facets are normalized planar hexagonal prisms with sloping
terminations, smoothly cut at small bevels and joined with the same
bounded implicit operations. Fine ridges reinforce the edge normals
without turning the shape into a cellular grid. The spatial blend biases
crystallization from the upper-right and fades smoothly at each endpoint.
Five satellites use the same periodic trajectories, changing from droplets
to shards. The quartz look uses an effective isotropic IOR, artistic
edge dispersion, interface frost, thickness absorption, an internal-light
accent and cursor-dependent rim flashes. These are a stylized phase
sequence and optical approximation, not a heat-transfer, quartz growth,
birefringence or caustic solver. The `phase` compatibility field remains
`1 - cloud`. The legacy renderer is unchanged.

In mixed rays, the conservative envelope allows empty-space skips outside
the satellite support; the primary field evaluates at most 40/24 view
iterations. Pure surface rays use distance-scaled advances with a small
finite floor (not a mathematical non-penetration guarantee at exact
tangencies), then the existing sign bracket, bisection and secant.
Third-octave erosion runs only in the visible cloud shell above the
transmission cutoff. Four very slow active frames lower the home quality
promptly; recovery still requires the existing 160 fast frames. No extra
scene pass, texture or CPU simulation. Browser software timings do not
certify GPU throughput on a real phone.

Technical references: [Hart, Sphere tracing](https://experts.illinois.edu/en/publications/sphere-tracing-a-geometric-method-for-the-antialiased-ray-tracing/);
[Ghosh, dispersion and birefringence in quartz](https://doi.org/10.1016/S0030-4018(99)00091-7);
[Hale & Querry, optical constants of water](https://doi.org/10.1364/AO.12.000555).
Not a physical prediction of ice or quartz under one temperature and pressure.

Dead paths are specialized at compile time for visible media and hull.
The active material changes between analytic states but all variants share
the same source, uniforms and single box mesh. It still submits exactly
one draw per frame. This avoids paying the compiler cost of the crystal
and vapor branches during pure-liquid or pure-cloud draws. The first
use of a new program can have compilation latency.

A local SwiftShader A/B (eight warmed samples per phase/tier, alternating
A–B–B–A in one browser, same drawing area and camera; WebGL render plus
readback) measured these median milliseconds:

| Tier / phase | Two-state baseline | Specialized version |
| --- | ---: | ---: |
| Desktop cloud | 543 | 163 |
| Desktop liquid | 501 | 171 |
| Desktop condensation | 533 | 598 |
| Compact cloud | 176 | 54 |
| Compact liquid | 172 | 103 |
| Compact condensation | 183 | 225 |

The phase mixes are costlier despite sparse-ray optimizations, and the
crystalline phases have no baseline in the two-state renderer.
Specialization produced byte-identical readbacks vs the unspecialized
three-state candidate at six distinct key times plus both loop endpoints
in both profiles. The timings are not FPS or an end-to-end 2× guarantee.


## Moving genome

Only the **phase score** repeats. The material morph coordinates are sampled
from a 16-dimensional Weyl orbit using the requested base 1.0453567932525329;
the base is a design input, not the root of `x^17=x+1`. A seeded, carry-safe
permutation visits the 125 discrete triples before repeating and changes
each adjacent gas, liquid and crystal family. Integer seeds reproduce a
render. Each real scene instance without a seed uses browser entropy plus
the clock once, never persisted or transmitted. The four wrapped CPU
Float64 angles keep changing across the 22-second state-score seam.
No finite browser or 32-bit seed can guarantee an infinite set of distinct
rendered images or collision-free visits.

The first three `uStates` components conserve their sum whenever the volume is visible; the fourth is a
non-mass sublimation pulse. Morph, crystal, chemistry and orientation stay
fixed until 21.4 s, when those surfaces are invisible. The vapor envelope
interpolates at 20.8–22 s using the same A/B fields and orientations on
either side of that switch. `data-matter-genome` and `data-matter-species`
are diagnostics rather than UI. Neither the profile nor the retired ink
contract uses the new genome.

| Phase | Analytical field families |
| --- | --- |
| Gas | Sheared cumulus lobes, Stuart cat-eye streamfunction, stacked lenticular bands, azimuthal vortex ring, real hydrogenic orbitals |
| Liquid | Hexagonal ferrofluid crests, capillary neck and droplets, ABC split-shear ribbon, gyroid/Schwarz-P nodal sheets, spherical harmonics/torus knots |
| Crystal | Alternating trigonal facets, truncated octahedra, rhombic garnet planes, hopper terraces, oblique penetration twins |

A normalized plane maximum defines the unrounded convex boundary;
its value is not the exact Euclidean distance at edges. The cubic smooth
min has weights in [0,1] summing to one, so it preserves a shared Lipschitz
bound when both inputs have it. Nonlinear warps, finite stride floors,
intercomponent blends and approximated distances are not exact SDFs.
The inexpensive common cage bound skips empty rays in every regime;
vapor extinction and lower-frequency self-shadowing use the active gas
envelope. Only illuminated cloud shell samples can pay for a third
erosion octave. There is still a single box draw with 12 triangles and
no sculpture-derived textures; the existing fast quality fallback still
activates after about four sustained frames above 90 ms.

These are mathematically motivated visual models, not simulations of
weather, heat/mass transfer or chemical kinetics. Orbital density is
shaped from the squared real amplitude; different lobe hues encode sign,
not charge or radiation. The ABC split uses volume-preserving coordinate
shears rather than claiming plain explicit midpoint preserves volume. The
TPMS equations are nodal approximations, not exact H=0 surfaces. Optical
absorption is modulated by BZ-inspired scrolls or a tetrahedral Fourier
field, with bounded Airy tint on studio reflection. The extraordinary
branch reuses the ordinary exit. Rough shape and IOR are not a material
identification (in particular, the hopper is a dielectric artistic
stand-in, not metallic bismuth). The frost pattern is inspired by a
directional instability; it does not solve Mullins–Sekerka.

Primary references: [J.T. Stuart's finite-amplitude periodic vortices](https://doi.org/10.1017/S0022112067000941),
[Lord Rayleigh's capillary instability](https://doi.org/10.1112/plms/s1-10.1.4),
[Dombre et al., ABC flows](https://doi.org/10.1017/S0022112086002859),
[Schoen's NASA report on periodic minimal surfaces](https://ntrs.nasa.gov/citations/19700020472),
[Herring on equilibrium crystal shape](https://doi.org/10.1103/PhysRev.82.87),
and [Hart on sphere tracing](https://doi.org/10.1007/s003710050084).

### Reproduce the visual checks

Bundle the existing `scripts/observable/matter-lab/entry.ts` with esbuild
into the lab HTML directory, then run `capture.mjs` with
`MATTER_EXHIBIT=genome` and `MATTER_LAB_DIR` pointing there. Optional
`MATTER_SEED` changes the deterministic session (default 0). This renders
each of six phases in cycles 0–2 in both profiles, verifies one draw and
12 triangles, and saves frames before/at/after the 17.4 s swap and 18 s
seam. The CPU contracts also check 101 unique genomes, the complete
125-triple traversal, the contrast floor, seed separation, and the
solid lock in all mixed phases. `check-matter-browser.mjs` verifies the
app's telemetry, pause and routes; set `OBS_VALIDATE_LIQUID=1` to wait
for all six phases and the next genome.

The view-ray exclusion is an analytic intersection with the containment
ellipsoid expanded to the farthest possible vapor support. Surface exit
tracking uses the macro field and its normal, without the fine terracing
or frost displacement. Low-frequency optical depth may be reused for
adjacent samples of the same ray; the density and orbital sign are
evaluated per sample. These are application-level optimizations, not
a promise of improved frame rates for every regime. Actual performance
on mobile hardware remains a separate test from software WebGL correctness.

### Liquid motion pass

A phase-local flow map deforms only the liquid hull. It composes three
coordinate shears, each with determinant one, and combines them with
travelling capillary detail and small satellite drops. This preserves the
material-coordinate volume under the shear map itself; the full changing
implicit volume, soft unions and cage are not a volume-conserving solver.
Integer harmonics preserve continuity across the wrapped drift angles.
The coarse refracted chord follows the moving hull without the fine
capillary relief. The flow fades inside the crystallization front, and
the extra liquid reflection is a narrow analytic studio strip. Camera orbit and the single proxy are unchanged.

The cloud envelope now spans a wider fraction of the containment volume.
Its warm/cool pigment split is advected within one volume: rose/cyan,
violet/teal, amber/smoke and copper/green are families, not stacked meshes.
The optical palette blends together with the cloud field during handoff;
orbital hue still distinguishes the sign of the real wavefunction.
A few liquid and crystalline regimes have their own color response. This
is authored lighting/absorption, not a new aerosol or materials solver.

## Atlas, photographic materials and granular phase

The current home renderer supersedes the earlier zero-texture and one-draw
experiment above. One analytic box traversal remains unchanged. During
the independent granular state, the volume proxy is hidden and one draw submits 28,672 desktop or 9,216 compact
instanced quads (two triangles each). Sixteen seeded Fibonacci clusters
contain staggered close-packed jittered grains. A density/vorticity gate
contracts or releases the grains; two midpoint field samples per trajectory
approximate flow, and forward projection gives the direction of exposure
streaks. This is a prescribed GPU field, not a contact/DEM computation.
The depth-dependent circle-of-confusion proxy lowers opacity as footprint
area grows; exposure streak alpha is attenuated by the square root of
aspect. Facets use a hexagonal SDF (diamond on compact), with specular color
sampled from the existing Airy thin-film LUT. No new textures or per-frame
particle buffer uploads. The film table is a spectral approximation, not
a complete microfacet BRDF (see [Belcour & Barla, SIGGRAPH 2017](https://doi.org/10.1145/3072959.3073620)).
Premultiplied alpha uses ordered over-compositing, without per-grain sorting.
Granular matter occupies 17.6–20.8 s by itself. It uses a clean match cut into
and out of its independent exhibit, with no overlap, never a grain overlay
on cloud, liquid, crystal, condensation or sublimation. The original first
16.8 s and cloud shaders are unchanged. When the atlas is absent the phase
falls back to clean analytic cloud with one draw.

Atlas builds tileable linear RGBA volume and curl targets. The production
resolutions are 128³/64³, or 64³/32³ in compact mode. The baker computes
transverse Fourier modes and their curl analytically, and generates 3D
mipmaps on the last volume layer, not every slice. A synchronous batch
restores renderer target, active layer, tone mapping and clear policy before
yielding to the next animation frame. The volume copies use two curl and
two density lookups per lit sample; six mip-filtered cone probes estimate
self-shadowing. The 72/36 view iteration budgets apply only to atlas
volumes; surface-only paths keep their cheaper budget. The phase changes,
color handoff and alpha preserve one 3D silhouette.

The five curated presets travel with the genome. Gold now pairs with
charcoal and broad rounded smoke lobes, not the removed teal combed
pattern. Ferrofluid uses narrow reflective strips, a dark wet body, a
cyan rim and a no-chord conductor path. Soap brackets the conservative
outer hull before sampling both optical walls; spectral Airy reflectance
and the front transmission weight determine rear-wall contribution. The
independent Airy bands approximate broadband light; they do not imply
coherence across the entire macroscopic cavity or a fluid simulation.

On the home page the boot overlay waits for the first actual render,
not an arbitrary success timer. Reduced-motion views stay static. A
650 ms minimum display interval avoids paint flashes; the 2.5 s watchdog
releases the UI without asserting the atlas was ready. The supplied
Kukino asset is a still PNG despite its filename; CSS animates it without
changing the original asset or requiring another request. Context loss
and disposal cancel incomplete initialization and release the GPU targets.

Reproduce atlas checks by running the matter lab capture with
`MATTER_EXHIBIT=atlas`; `MATTER_ATLAS_DESKTOP=1` runs the full atlas
rather than the compact bake. Keep image readback costs and production
GPU frame times separate: the software browser verifies slicing, shaders,
draw counts, phase routing, and image content, not a 60 FPS guarantee.

References: [Transverse curl fields for procedural flow](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf),
[Wrenninge, art-directable multiple volumetric scattering](https://history.siggraph.org/wp-content/uploads/2022/10/2015-Talks-Wrenninge_Art-Directable-Multiple-Volumetric-Scattering.pdf),
[Belcour and Barla on thin-film iridescence](https://doi.org/10.1145/3072959.3073620),
[Three.js layer targets and compileAsync](https://threejs.org/docs/pages/WebGLRenderer.html).

## Opt-in optical experiments

The ordinary home retains its existing material. The same public route
accepts `?materia=plasma`, `?materia=schlieren` and `?materia=ambos`.
For plasma, `&elemento=Ar` (also H, Na, Ne, Hg, He) pins an element;
without it the current and next gas specimens blend through the existing
handoff. This uses selected visible [NIST handbook lines](https://physics.nist.gov/PhysRefData/Handbook/periodictable.htm),
unit-area Gaussian display broadening and one CIE-to-linear-RGB integration
per profile. Authored low/high excitation strengths are **not** universal
line intensities, measured temperatures, or an atom/ion kinetics simulation.
Emissive power varies locally along advected ridges in the existing volume
integrator; it is not a bloom overlay. This is a restrained extra source,
not a replacement for the existing cloud's scattered light.

The Schlieren witness bends rays using the component of `∇n` transverse
to the direction, taking five bounded midpoint steps on an analytically
differentiated coarse density proxy. It observes the bend against a virtual
studio light pattern and composites the signed difference behind surviving
vapor. It never captures or blurs the page, the text, or the DOM. It is
enabled only in high desktop quality and omitted entirely in the compact
or adaptive low tier. Visual
gain is 36×; append `&escala=fisica` for the much subtler 1× dry-air
Gladstone–Dale control at the modeled scale. See
[NASA's background-oriented Schlieren survey](https://ntrs.nasa.gov/citations/20240014988).
Solid and liquid endpoints do not compile either experimental path;
vapor still uses the existing maximum of two draws with dust, not another
postprocess.

The reusable `optics/` modules contain Fresnel, surface crossing, internal
transmission, thin film and anisotropy, spectral data, area lights, emissivity,
volumetric transport and gradient-index tracing. They compile to strings
in the same fragment shader. There are no placeholder systems for
caustics, light trajectories or quality management: extract those only
when there is working behavior to share. The portfolio owns the shader
bindings; the numerical spectra do not depend on Three.js or React.

Use the lab recipe above with `MATTER_EXHIBIT=optics` for real atlas-backed
frames in the two tiers. It checks all six elements, amplified versus
physical deflection and only readback-level differences in liquid/crystal endpoints.
Run `scripts/observable/matter-lab/optics-core-browser.mjs` for
Fresnel, Snell and total-internal-reflection checks on WebGL, and
bundle `atomic-emission-contracts.ts` for numeric spectral checks.

### Billowing cloud look

Gas colors derive from six continuous, seeded OKLCH atmospheric families
(pearl/champagne, emerald/bronze, petroleum/turquoise, Rayleigh blue/silver-violet,
Mie indigo/amber and volcanic mauve/coral). Hue coverage is circular rather
than fixed to the gas mode; mode only biases hues by up to 12°. Chroma is
soft-compressed near yellow-green and magenta with a requested range .06–.165
before display gamut compression. Cumulus shape, shadow and density are
unchanged. These are art-directed pigments, independent of opt-in atomic
emission, not physical spectra of aerosols. A
coarse cellular signal shapes density, crests and shadow contrast using the
existing atlas taps. No extra volume pass or samples were added. Pure clouds
draw only the volume; grains are showcased in a separate material state,
never during sublimation. Existing liquid/crystal optics and the legacy exhibit are unchanged.

The gas labels are permuted so visits open on a cumulus, with a different
seeded shape and palette. The 125-combination traversal and adjacency
constraints are unchanged; the thinner gas studies appear in later cycles.

### Historical granular macro-optics overlay validation (2026-12-22)

This overlay was superseded by the exclusive granular phase at the owner’s request; these measurements describe the earlier implementation.

Compared the original `1cb5a74` with the instanced candidate using the same
seed (0), camera, time and atlas (desktop 128³/64³, compact 64³/32³).
Chromium/SwiftShader, 540×405 desktop and 320×490 compact: at t=1, 3.2, 6
and 12.2 seconds all eight matched readbacks were pixel-identical to the
original. At 14.7 and 15.3 seconds the desktop submitted 57,356 triangles
and compact 18,444 (each includes the original 12-triangle volume proxy),
two total calls and zero Points. No WebGL errors. A separate precompile
smoke exercised the grain material with the other phase variants; it
does not establish absence of driver stalls on hardware. The comparison
rejected the initial large green translucent discs and retained narrower
dust, distinct bright mineral facets and bounded out-of-focus grains.
The field and camera are the same in all pure phases.

Typecheck, production build, both observable scripts and the extended
cloud-liquid contracts passed. ESLint on changed source/scripts passed;
full-repository lint retains the same 25 errors and 11 warnings as the
untouched base (outside these files). Software renderer readback time is
not a hardware FPS benchmark. No new texture, dependency or per-particle
CPU simulation was added.

### Exclusive granular state (2026-12-22)

Owner correction: no grains are composited over other matter. The cycle is
22 s, with the original 0–16.8 s unchanged. Independent granular mode runs
17.6–20.8 s with the volume mesh hidden; clean cloud handoff is 20.8–22 s.
The original cloud, liquid and crystal at t=1, 6 and 12.2 s were pixel
identical in all six matched desktop/compact atlas readbacks versus
`b022062`. Sublimation at t=15.3 s now has one draw/12 triangles (no grains).
Granular at t=19 s has one draw/57,344 desktop or 18,432 compact triangles
and zero Points; compact framing is independently reduced by 18%.
Both views were inspected. No shader error. Typecheck, build, changed-file
lint, observable tests and phase contracts passed; no GPU FPS assertion.

### Continuous spectral palette (2026-12-22)

The same atmospheric seed drives gas, absorption color for liquid/crystal,
grain temperature and studio highlights. Hue interpolation uses wrapped
shortest arcs and cubic endpoint easing; color drifts continuously with
absolute time (13° sine at 0.09 rad/s plus 5° cosine at 0.06 rad/s; chroma
±0.025). Surface target chroma scales by 1.15–1.30 for liquid and
1.25–1.45 for crystal before gamut compression. Source for OKLab:
[Björn Ottosson, A perceptual color space for image processing](https://bottosson.github.io/posts/oklab/).
The three-band Beer–Lambert tint in `heroScatter` preserves the original
linear luminance for rim, crevice and silver-lining vectors. No scalar
density, attenuation envelope, lighting direction, puff factor, shape,
camera or sample count is modified. Studio key and rim interpolate
continuously; the 0.006–0.025 sky is tinted from fill. The pre-existing
directional halo retains its original linear Y (~0.153), with color
from the key rather than arbitrary blue, to preserve glass illumination.
Thin-film studio tint uses the same bounded three-wavelength unpolarized
Airy slab as the soap membrane, parameterized by the existing IOR and
physical thickness, not a true full-spectrum path tracer. Grain vertices
rotate the pigment in OKLab by a seed/vorticity-dependent angle up to
30°; the highlights share the cycle's chromophore and existing Airy LUT.
Granular visibility remains exclusive.

Geometry and cloud fields are unchanged. Contracts snapshot the exact
protected geometry functions and volumetric prefix, assert the original
Beer/powder/multiple scattering/crest/AO scalar expressions, validate
hue coverage in all 12 angular sectors over 125 genomes for each of three
seeds, test positivity and continuous light at the old thresholds. Local
Node 24 CPU microbenchmark of 50,000 ordinary chromophore/light evaluations:
about 0.008 ms per pair (includes genome/time computation, not browser
frame or GPU timing); two palettes are evaluated only during handoff.

Release witness: Chromium/SwiftShader, seed 0, identical atlas quality and
camera before/after; t=1,16.9,23,38.9,45,60.9 for desktop and compact.
All 12 matched transparent readbacks have byte-identical alpha channels,
while color changed. Inspected all four pure states across cycles 0–2 in
both layouts; the three gas regimes were cumulus, orbital and vortex ring.
Separate opening cumulus captures at seeds 101, 202 and 303 verify broad
warm/green/turquoise palettes without a different cloud algorithm. The
instanced granular material still submits only its own draw. No WebGL
errors. Typecheck, build, both observable test scripts and extended phase
contracts passed. Full lint remains at 25 existing errors and 11 warnings
outside the changed files; targeted lint passed. Hardware GPU performance
was not measured.
