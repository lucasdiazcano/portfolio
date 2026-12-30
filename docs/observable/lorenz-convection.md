# Lorenz three-mode convection onset

Public independent Matter-case exhibit at
`/projects/matter-engine#lorenz-convection-lab`, EN/ES. It compares a stable
conductive mode and two stable supercritical convection regimes using the
same reference conductive profile, same initial modal seed, same normalized
geometry and clock. No private Matter Engine code or simulation artifacts,
no hero changes, no additional WebGL. This is not complete CFD, a real
laboratory measurement, calibrated heat transfer, or turbulent flow.

## Governing model and reconstruction

[Edward N. Lorenz, Deterministic Nonperiodic Flow (1963), Eq. 17–27,
32–34](https://wind.mit.edu/~emanuel/Lorenz/EdLorenz/Deterministic_63.pdf)
derives the three-mode truncation of two-dimensional Boussinesq convection.
Use Prandtl σ=10, horizontal aspect parameter a=1/√2, b=4/(1+a²)=8/3,
r=Ra/Ra_c and Ra_c=27π⁴/4≈657.51136 for stress-free isothermal plates
(not the rigid no-slip threshold). With depth H and thermal diffusivity κ,
τ=π²(1+a²)κt/H²; x and z are depth-normalized, horizontally periodic on
0≤x<2/a and bounded 0≤z≤1. The ODE in τ is
```
X'=σ(Y-X), Y'=X(r-Z)-Y, Z'=XY-bZ.
```
Same initial modal seed (X,Y,Z)=(.01,.01,0) at r=.5,1.5,3. These are
illustrative relative Rayleigh settings, not a calibrated material or
temperature difference. Reconstructed normalized temperature is
T*=1−z+[√2 Y cos(πax) sin(πz)−Z sin(2πz)]/(πr).
Dimensional streamfunction ψ=κ√2(1+a²)X sin(πax)sin(πz)/a.
With normalized position per τ the resulting velocity is
u=−√2 X sin(πax)cos(πz)/(πa),
w=√2 X cos(πax)sin(πz)/π. Thus ∂xu+∂zw=0 exactly,
w=0 at both plates and ∂zu=0 there (free slip).
No separate arbitrary particle velocity or artificial visual motion.

The dominant eigenvalue at the conductive fixed point is
[−(σ+1)+sqrt((σ−1)²+4σr)]/2: negative for r<1, positive for r>1.
This is the linearized eigenvalue, not the instantaneous growth rate
of our particular initial seed. Convection equilibria are
X=Y=±sqrt[b(r−1)], Z=r−1 for r>1. The supported r=1.5 and r=3
remain well below the Lorenz fixed-point instability; no claim of chaos.
The wall heat-flux ratio to conduction is Nu_wall=1+2Z/r, and the
volume-mean ratio is Nu_volume=1+(1+a²)XY/(2r); they can differ transiently
and agree in equilibrium. These are diagnostics of the truncated model,
not a calibrated physical apparatus.

## Native numerical and visual implementation

Fixed RK4 Δτ=.005 with retained frames every .05 through τ=20 (401).
36 initial passive tracers per pane are integrated using the **same four
stage X values** as the modal ODE. No position clamping, vertical escape
is rejected, only horizontal periodic wrapping. The geometric streamline
invariant sin(πax)sin(πz) is preserved by this separable-in-time velocity.
Temperature and paths are reconstructed from actual modal/tracer states.
The fixed 0..1 temperature palette and 0.1-spaced isolines are false color;
white paths span the previous unit of τ. Cached separable spatial basis
matches the direct sampled field, with unchanged tracer rendering. The
640×226 raster preserves domain aspect to within one pixel, scale fixed
across both panes. No continuous animation at rest; explicit play advances
one τ per screen second, pauses when offscreen or document hidden. Reduced
motion defaults to paused; the user may choose play. Static PNG fallback is
generated from the exact default τ=20 state, r=.5/3. No-JS or failed 2D context
shows that static evidence; failure copy explicitly says the image is initial.
Modal numeric readings and trajectory graph remain meaningful.

## Verification

* Independent joint SciPy DOP853 integration (rtol 1e−12, atol 1e−14)
  checked 27 modal values and 72 selected tracer coordinates at τ=5/10/20,
  three r values: maximum errors 4.0154e−10 (mode) and 5.9922e−9 (tracer).
* RK4 Δτ=.005→.0025 across every retained sample, maximum coordinate
  change 7.2973e−9, maximum mode change 7.1368e−10. Max streamline invariant
  error across every completed integration step
  2.11465e−10. All 43,308 retained tracer states within domain.
* Boundary temperatures and impermeability, periodic temperature, divergence,
  phase symmetry, conductive equilibrium and convective heat-flux
  equilibria exercised. Sampled temperature stays in [0,1] to
  numerical roundoff for all supported states. No simulated smoke or
  unrepresented turbulent flow.
* At τ20, r=.5 X≈7.8289472e−7, Nu_wall≈1.0000000; r1.5
  X≈1.1546974, Nu_wall≈1.66665978; r3 X≈2.30940108, Nu_wall≈2.33333334.
  R=3 has organized roll growth and saturation, not an externally forced
  motion effect. Below-threshold conductive control approaches zero velocity.
* 15 representative full direct vs cached thermal raster states byte-identical,
  independent warmed CPU benchmark 30 states: medians 6.687ms cached and
  11.937ms direct (1.785× isolated compute, no browser/whole-site speed claim);
  p95 8.870/17.996 ms. Tracer rendering held constant and included.
* `node --experimental-strip-types --test scripts/test-lorenz-convection.mjs`
  runs four numerical groups and one scoped lifecycle fallback test. `node --experimental-strip-types scripts/generate-lorenz-convection.mjs`
  generates exact static PNGs. Discovery preview 320×180 retains both full
  roll cells from actual browser canvas capture in a padded 16:9 image.
* Actual production Chromium EN/ES1280/390/320 checks lazy visible canvas,
  pixel-identical default static fallback, selected ratio and time readout,
  scrub/play/pause/end/restart/offscreen/hidden handling, no-JS and failed
  context. All four native viewport cases pass with targets ≥44px,
  zero overflow and no uncaught errors.
* Separate independent QA integrated all 401 frames in three regimes,
  all 36 tracers jointly with DOP853: maximum mode error 7.61e−10,
  tracer error 7.825e−9, finite-difference divergence 4.441e−10 and
  boundary/flux error 8.842e−10. Actual Chromium pixel oracle sampled
  44,544 pixels; 43,548 matched direct temperature colors within one
  RGB code, remaining 996 were the deliberately visible pale tracer
  overlays. This is numerical and qualitative verification, not
  agreement with real-fluid photographs.
* Existing finder 46 entries/92 EN/ES destinations, 14 added exhibit
  previews, 16 journey cases, 8 route bundle cases, previous mirage and
  home shelf actual regressions passed. Home initial JS unchanged in
  the local cold measurement (15 scripts, 349,940 bytes, 23 client
  modules), Spatial route client lab exclusion unchanged. No other
  project assets edited.
* An independent QA finding about hidden tabs in browsers without
  IntersectionObserver was addressed: fallback attaches visibility,
  passive scroll and resize handlers to stop playback. The component-only fallback is independently tested with a simulated observer-less host. An end-to-end browser with the observer API removed triggers a preexisting unrelated Matter route error; site-wide legacy support is outside this change and no such claim is made.
* Final helper-only rebuild: typecheck, lint and 24/24 production pages pass;
  exact standard Chromium retest four viewport cases + no-JS and blocked
  context passes; scoped legacy lifecycle test passes independently.
  Final route isolation8/8: Matter 13 initial scripts, 499,272 transferred
  JS bytes locally; Spatial 13 scripts, 532,270 bytes, unchanged by the
  final scoped helper. No new cross-route lab imports.
