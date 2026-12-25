# Local optical detector footprint

A new opt-in scientific demonstration in the existing Matter optics lab.
The scene is an **illustrative affine thickness wedge**, not a measured film,
fluid simulation, or photographic image. The fine view samples 256×160 points
from a 5nm table; the other panels deliberately use coarse detector pixels.
Changing the sensor offset moves both samplers through the same physical
thickness function. The monochromatic 550nm mode plots grayscale intensity;
white light integrates the existing 81-sample observer. Fixed exposure.

For a symmetric nonabsorbing air/film/air slab with one-interface power
reflectance rho, phase delta=4π n h cos(theta_t)/lambda:

T=(1-rho)/(1+rho) [1 + 2 Σ_(m>=1) rho^m cos(m delta)]

Over a pixel where thickness varies affinely from h-dx/2-dy/2 to
h+dx/2+dy/2, each harmonic's mean is multiplied by
sinc(m K dx/2) sinc(m K dy/2), K=4π n cos(theta_t)/lambda.
The remaining series tail in T is bounded by 2 rho^(M+1)/(1+rho).
Both local polarizations are averaged, R=1-T. The incident cosine and
illumination must be constant inside the local rectangle. Reject negative
thickness anywhere and near-singular grazing inputs requiring >2048 terms.
Clamp only numerical roundoff; no palette averaging or artistic blur.

Primary optical context: Belcour & Barla,
[Practical Extension to Microfacet Theory for the Modeling of Varying Iridescence](https://doi.org/10.1145/3072959.3073620)
(SIGGRAPH 2017); Kneiphof & Grosch
[Real-Time Image-Based Lighting of Microfacet BRDFs with Varying Iridescence](https://doi.org/10.1111/cgf.13772).
This particular series is the direct lossless-slab Fourier expansion and
rectangular footprint integral, not an implementation of their full shaders.

Validation: 120 randomized held-out spectral cases vs independent 128² Gauss
quadrature, max error 2.28e-10; 48² quadrature initially under-resolved a
grazing case (5.56e-6), so increased independent reference resolution.
Zero-size footprint exactly preserves previous point sampling. Existing
ThinFilmLab canvas/polarization controls and home materials are unchanged.
Actual local Chromium desktop1280/mobiles390,320, both light modes, keyboard
pixel count and sensor shift, all matched native detector dimensions, no
overflow or exceptions. Isolated Node 512 monochromatic queries:
64×64 midpoint approx 88.02ms vs analytic 0.61ms, midpoint residual max2.77e-5;
not browser FPS or full-render speed. The independent Gauss reference is
used for correctness, the midpoint benchmark for illustrative compute scaling.
