# One surface, two optical states

The home has one Three.js box proxy `(4.6, 2.9, 2.7)` and one transparent
draw. The profile and the remaining legacy exhibit still use the previous
renderers; the former home layers are not instantiated on the home route.
Only clock, phase, quality and pointer light offset update on the CPU.
There are no fluid time steps, density grids, simulation arrays, or texture
uploads for the home sculpture.

Seven smoothly joined ellipsoids establish the asymmetrical shared 3D
envelope. A periodic analytic curl warps gradient/cellular (Perlin–Worley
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
The software browser is a correctness/visual witness, not device FPS.
Existing historical lab contracts are preserved.

Sources: [Schneider and Vos, Nubis](https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine);
[Bridson et al., Curl-Noise](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf);
[Pharr et al., Specular Reflection and Transmission](https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission).

## Crystal and direct sublimation (18 seconds)

`uStates=(cloud,liquid,crystal)` is a partition of one with at most two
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
| 16.8–18 | Cloud |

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
