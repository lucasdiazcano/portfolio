# Inferior thermal mirage exhibit

Public, self-contained optical model at `/projects/matter-engine#thermal-mirage-lab`
(EN and ES). Independent of Matter Engine's private simulations and the portfolio
hero. The exhibit samples original synthetic landscape, directional sign,
flag and road colors at the actual ray intersection. Nothing is reflected or
vertically flipped in screen space. The 2D source plane and finite ground
are authored illustrations, not footage or a measured asphalt reflection.

## Model
Dry ideal air at P=101325 Pa, R=287.058 J/(kg K), Gladstone–Dale constant
K=2.271e−4 m³/kg (530 nm), ambient T_top=293.15 K, near-ground temperature
T_ground=T_top+ΔT (ΔT 0–50 K). Observer at y_c=1.2 m. The **squared index** is
prescribed linear over the first H=.10 m and constant above:
n²(y)=n_g²+G y, G=(n_t²−n_g²)/H, n_i=1+KP/(RT_i).
The corresponding temperature is T=KP/[R(n−1)] rather than a linear
temperature ramp. This is a deliberately idealized stationary dry atmosphere,
not a heat-transfer/CFD prediction or calibrated road environment.

In a horizontal stratification the tangential invariant is p=n cos θ
(angle from horizontal); within the lower layer y'(x)=±sqrt(n²−p²)/p.
For downward entry at slope −s and local horizontal coordinate u past entry,
y=H−su+au², a=G/(4p²). If its vertex is above ground, it turns at
u_t=s/(2a), y_t=H−s²/(4a), exits at u=s/a and travels straight above.
If the vertex lies at/below ground, the first actual ground intersection is
at u_g=2H/[s+sqrt(s²−4aH)] and the ray terminates. Exact grazing is not
manually reflected. At ΔT=0 use the straight-line control. A finite source
plane reached before the eventual intersection/turn is treated at its
actual finite position.

For a returning ray exiting the layer before its distant source height
Y>H, the central-plane mapping is
Y(s)=2H−y_c+Ds−(4n_t²/G)s²/(1+s²).
It is concave over the supported tiny angular interval (s≤tan θ_c).
The increasing branch in s is the inverted image (dY/dθ<0). Split at the
stationary point (if present) and bisect to solve the exact source height;
exclude grazing/ground-blocked paths. Direct ray to the same point has
θ=atan[(Y−y_c)/D]. UI's “aim near” rounds the exact inverse angle to the
slider's nearest .001°, while the metric and gold trajectory retain the
exact inverse.

Actual render uses central perspective directions proportional to (1,v,u),
with horizontal path d=D sqrt(1+u²), azimuth arctan u, elevation
arctan[v/sqrt(1+u²)]. Horizontal coordinate at intersection is
x_lateral=x_ray sin azimuth, and a ground hit samples authored matte-road
color at that finite distance, not a physical reflector. Fixed vertical
half-FOV .65°, 640×300 raster, same source plane, view and display codes
for control and gradient. No turbulence, spectral dispersion, Earth
curvature, terrain, radiometric calibration or road weather claim. Diagram
vertical height is explicitly exaggerated.

## Verification
* Default 70°C ground, 20°C ambient: n_t=1.0002734476487423,
  n_g=1.0002336038998363, G=.0007970770064647 m⁻¹. Critical downward
  angle .51139891093676°. At D400 m, θ=−.45° turns at x=159.7703966 m,
  y=.02257021864 m and reaches Y=1.831938126 m. θ=−.55° terminates at
  x=129.8174943 m. Independent adaptive eikonal integration agrees at
  ~10⁻⁸ m and preserves the invariant to ~2.4e−13 in its tests.
* Source point Y=1.8 m, D400 m: direct angle +.085943604812°,
  inverted −.444310926469°, negative inverse-image slope. With uniform
  air or the selected shorter source distances this landmark inversion is
  absent. In particular at D200 m, θ=−.45° reaches Y=.26110950 m for
  ΔT50, but is ground-blocked for ΔT0/20/35.
* Four numerical test groups: exact profile and analytic/independent
  oracles, interface continuity and horizontal-index invariant across
  50 temperature settings, inversion orientation and symmetric azimuth,
  byte-for-byte optimized vs full direct render in 12 states. A cache holds
  one exact uniform baseline; only rays reaching the layer can change.
  Separate warmed CPU test 24 temperatures at D400 m, both outputs exact:
  median 25.80 ms cached vs 90.81 ms full direct (3.52× isolated local
  raster compute, p95 51.55/149.67 ms). No mobile GPU or page-speed claim.
* Generate deterministic fallback PNGs with
  `node --experimental-strip-types scripts/generate-thermal-mirage.mjs`.
  Browser test compares default rendered pixels to these exact static
  PNGs and confirms ΔT0 identical to reference. Discovery thumbnail is
  a center crop/resampling of the actual browser gradient canvas, 320×180.
  No new WebGL, no active animation, local 2D canvas only after viewport
  proximity. No-JS and blocked-context paths retain honest static images.

## Research sources
* [Gladstone–Dale dry-air relation](https://doi.org/10.3390/s19010012).
* [Revista Mexicana de Física: mirage model](https://rmf.smf.mx/ojs/index.php/rmf/article/view/6057).
* [Revista Mexicana de Física: refractive-index gradients](https://rmf.smf.mx/ojs/index.php/rmf/article/view/7166).
* [Applied Optics 54(4), B170 (2015)](https://opg.optica.org/ao/abstract.cfm?uri=ao-54-4-b170).
  These motivate geometric ray modeling; the particular 10 cm n²-linear
  profile and source illustration are the exhibit's transparent approximation.
* Production Chromium actual desktop EN/ES1280, ES390 and EN320:
  4/4 native canvas cases passed, no horizontal overflow or uncaught page
  error, all interactive controls at least 44px; no-JS and blocked 2D
  context checked. Existing 45-entry public discovery and 90 bilingual links,
  13 new discoverability additions and 16 journey cases exercised. All
  previous public experiments retained. Route bundle inspection confirms
  new client module/anchor string present only in Matter initial scripts,
  not Spatial. Matter route 13 scripts, 493,512 actual transferred JS bytes
  locally; Spatial 13 scripts, 532,270 bytes (shared index/navigation also
  changes). No cross-route lab import reintroduced.
