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

Cycle: 0–14 cloud, 14–26 condense, 26–38 liquid, 38–50 evaporate,
50–56 cloud hold. Position, illumination warp and field close at the seam.
Camera orbit, pointer light and the pause clock remain independent.
The software browser is a correctness/visual witness, not device FPS.
Existing historical lab contracts are preserved.

Sources: [Schneider and Vos, Nubis](https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine);
[Bridson et al., Curl-Noise](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf);
[Pharr et al., Specular Reflection and Transmission](https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission).
