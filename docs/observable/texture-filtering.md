# Perspective texture filtering exhibit

Independent portfolio-only computation, no imported private engine artifacts or new runtime GPU context. The source is Poly Haven Floor Tiles 02 by Rob Tuytel, CC0, original 1024² diffuse JPEG: https://polyhaven.com/a/floor_tiles_02 and license https://polyhaven.com/en/license . API https://api.polyhaven.com/info/floor_tiles_02 gives 4m × 4m source coverage (4000 × 4000 mm; verified against the asset page); the numerical exhibit intentionally uses a rescaled 2m repeat, not the original physical scale; actual original official CDN file SHA256 05988d474ecb1f9cd48e65d978db88212252ef8b5af8ed3833395c1f86b2b469.
Source download URL: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/floor_tiles_02/floor_tiles_02_diff_1k.jpg.

## Actual geometry and sampling
A pinhole camera height 1.25m with vertical FOV 26°, pitch 17°, 30°, 55°, projects a flat horizontal plane (all rays hit forward, not a horizon singularity). Texture repeats every 2 metres in the numerical model (a deliberate half-scale relative to the 4m source asset; no output or metric was changed). Each method samples the exact same unlit diffuse image; there are no fabricated material normal maps, lighting or PBR assumptions. sRGB is decoded to linear RGB before filtering and mip averaging. Analytic projective Jacobian singular widths derive footprint orientation and scale. Nearest and base bilinear are point reconstruction; isotropic chooses trilinear mip LOD based on the major singular width; an approximate anisotropic line of adaptive samples along the major axis, each with linear mip reconstruction at the minor-axis width, capped at 16. This is not exact elliptical weighted average (EWA) nor a real GPU sampler implementation. The bounded pitch range's maximum anisotropy 15.59 does not exercise the cap beyond 16. 
Independent exact ray-plane subpixel evaluation uses 256 regular midpoint samples per pixel. Independent scrambled Sobol 1024 samples on 12,000 fixed selected pixels and shifted camera (7 mm and -4 mm translation) quantify reference convergence and held-out reconstruction/temporal delta. Native 640×400 lossless WebPs, no post-image upscaling in the evidence; UI magnification zooms a synchronized crop (not extra detail). Absolute linear RGB channel error is normalized [0,1]. Mean probe count counts filter evaluations, not hardware texture fetches; mip trilinear probes can access up to eight texels. Measured CPU generation times in evidence JSON do not establish FPS or GPU speedup.

## Reproduce
Fetch original CC0 JPEG above, then use Python 3 with NumPy, Pillow and SciPy:
    python scripts/generate-texture-filtering.py --texture floor_tiles_02_diff_1k.jpg --output texture-filtering-output
Raw final evidence in texture-filtering-evidence.json. Generated WebPs correspond to the native results; isotropic asset named mip in UI. No network libraries or image generation at runtime; browser loads only site-local static images per active view.

Primary references: Heckbert, Fundamentals of Texture Mapping and Image Warping, 1989 https://www2.eecs.berkeley.edu/Pubs/TechRpts/1989/5504.html ; McCormack et al., Feline, SIGGRAPH 1999 DOI10.1145/311535.311562; Analytical Texture Mapping, IEEE TVCG 2026 DOI10.1109/TVCG.2025.3611315. Dense sampled reference is convergence-checked, not analytically exact integration of the full projective quadrilateral.

The 17° top 80 rows were independently sampled on 1,600 selected pixels with 1024 vs 4096 scrambled Sobol samples. Reference self-MAE 0.00005378; isotropic MAE 0.00975344 versus dense 4096-sample target; anisotropic MAE 0.00126253. This is a separate stratified check, not a claimed exact analytic integral.

Production build, typecheck, scoped ESLint, evidence hash/size/metric tests, case anchors and experiment search tests passed. Actual Chromium desktop 1280 and mobile 390/320: all angle/method controls, synchronized wipe keyboard, crop, intentional failed image then retry, 44px targets, no overflow, page errors or API requests within interaction, no canvas in section; no-JS default still visible. Experiment finder ran four viewports and all 46 native EN/ES destination anchors.

## Linked footprint microscope

The existing active synchronized comparison now has a sampling microscope;
no new texture assets, shader, canvas, GPU sampler, reference image, route
or experiment are added. Both 25×25 native-pixel crops are SVG viewBoxes of
the same currently active lossless 640×400 files, with pixelated display and
the same marked pixel. They are not re-rendered or artificially sharpened
and use no amplified error image. A marker on the previous full/far wipe
tracks the selected native pixel. Choose a near/mid/far preset, exact
zero-based X/Y integer coordinates, or tap the comparison itself. In far
mode, the inverse pointer projection exactly uses the existing CSS scale
2.2 about (50%,20%). Selection outside the visible magnification is explicitly
identified. The microscope uses the **decoded/active** view and method
rather than the pending selection; a failed image load retains the prior
geometry and crops as well as the prior wipe.

The new `textureFootprint.ts` mirrors the public Python generator's 640×400
camera and sampler. For pitch p, s=2tan(13°)/400, screen center coordinates
X=s(px−320), Y=s(200−py), d=sin(p)−Y cos(p), t=1.25/d. Unwrapped base texture
coordinates in texels are U=512(.13+tX), V=512(−.07+t[cos(p)+Y sin(p)]).
Project the four integer pixel corners directly and compute their shoelace
area relative to the sample center. This is the exact projective quadrilateral
image of the square screen pixel, not an ellipse or a wrapped texture UV
difference. At the center (x+.5,y+.5), the analytic Jacobian is
`[[t s512, −1.25 cos(p) X s512/d²], [0, −1.25 s512/d²]]`. Its singular
dimensions and direction give the local image of a one-pixel-diameter
circle, visualized as a derivative ellipse. Plot uses equal U/V scale,
integer base-texel grid phase, adaptable magnification with labeled scale
bar, and actual filter probe locations. Nominal mip scale is 2^LOD shown
as a dashed guide square only, **not** the actual reconstruction support.
Nearest and bilinear show one filter query plus the one/four discrete
level-zero texel centers. Isotropic mip has one probe, LOD=log₂(max(1,major));
the existing anisotropic approximation uses n=clamp(ceil(major/max(1,minor)),
1,16) equally weighted probes along its major singular axis with LOD
log₂(max(1,minor,major/n)). Optional reference points are the 16×16 actual
regular subpixel ray positions mapped through exact geometry, not an
elliptical sampling claim. Trilinear probes may combine several texels,
and fractional mip weights are displayed as such. Neither exact EWA nor
hardware sampler equivalence is claimed.

Default pitch17, native (320,20): major83.2176754×minor7.84087859 base
texels, ratio10.61331, exact area652.5444747 texel², isotropic LOD6.37881808,
11 aniso probes at LOD2.97101532. Independent geometry oracle uses
3D ray-plane intersection, finite-difference SVD and shoelace, agrees at
the default, grazing corners, near bottom and steeper pitches. Four new
test groups exercise exact known numerical cases, finite differences and
corner area independently over all pitches/representative pixels,
actual reference rays inside the polygon, bounds and full/far inverse
pointer positioning. Existing two asset tests verify all 15 unchanged
lossless file hashes and original filter/reference metrics. Actual Chrome
crop screenshots compared with original WebP decoded RGB: every sampled
native cell center outside the central outlined 3×3 neighborhood
(616 per crop × mip, anisotropic, reference = 1,848) matched exactly,
maximum channel difference zero. The diagram and crops are explanatory
diagnostics of the previous published renders, not newly generated images.

Reproduce actual crop evidence with the production build and
`scripts/test-texture-footprint-browser.cjs` (desktop native crop PNGs are
written to its output directory), followed by
`python scripts/verify-texture-footprint-crops.py <output-directory>`.
The Python verifier checks cell centers in all three actual captured
crops against original lossless WebP RGB, excluding only the 3×3 area
around the marked pixel. Both candidate and reference use exactly the same
crop bounds, including edge clamping.

Final production build 24/24, typecheck and scoped ESLint passed. Four native
microscope viewport cases (EN/ES desktop1280, ES390, EN320) and no-JS static
crop passed: exact active method/angle, failure/retry preservation, both
edge crop positions and pointer mapping including far zoom, 256 reference
points, keyboard coordinates, zero horizontal overflow/errors, ≥44px
targets. Original texture browser regression three cases plus no-JS passed
without changing existing image count (two), adding canvas or API requests.
All eight route bundle cases passed: actual microscope marker only in the
Spatial route scripts, Matter scripts unchanged at 499,272 transferred bytes
locally, Spatial 13 scripts 540,482 bytes (8,212 bytes more than the prior
532,270 in the same local measurement). No claim of overall performance gain.
