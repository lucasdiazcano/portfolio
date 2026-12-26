# Brownian microscope focus / enfoque óptico
26 December 2026. This is an ideal synthetic fluorescence image, not a measured microscope PSF, not a model of optical trapping forces, and not a change to the Brownian dynamics.

## Model
Uniform scalar circular pupil, lambda (vacuum) 0.530 µm, NA 0.65, uniform water n=1.333, uniformly fluorescent solid sphere R=0.5 µm. Using dimensionless pupil radius u, amplitude A(r,z)=2 integral_0^1 u J0(2π NA r u / lambda) exp[i (2π n/lambda) z (sqrt(1−(NA u/n)^2)−1)] du. Intensity density π(NA/lambda)^2 |A|² has infinite-plane integral 1 by Parseval. In-focus point-source Airy control first zero 0.4972500326 µm, numerical amplitude-intensity comparison max error 3e-15.

Integrate incoherent intensities over sphere depth, not amplitudes. At depth z' use uniform disk radius sqrt(R²−z'²) and volume weight π(R²−z'²) dz'/V; convolve disk and defocused point PSF, then sum. Gaussian baseline uses projected sphere integrated in one plane and scalar Gaussian PSF. The 24 depth quadrature samples, 144 pupil nodes, 0.025 µm grid and antialiased disks converge against 32/192, 0.020 µm; measured actual maximum absolute sprite difference 0.00017623 µm⁻² and integrated absolute difference 0.00015754 of unit power. Independent center integration confirms peak retention near 56.64% at 1.5 µm. Display computed peak retention 56.6568%; crop captures 96.46% at focus and 95.91% at ±1.5 µm, no peak-normalization per focus. Equal-power Gaussian approximate peak is 15.4% higher. Full ±8 µm finite numerical domain captures ~99.06%; Airy tails extend beyond finite crops. Scalar uniform pupil omits vector polarization, dipole orientation, aberration, coverglass/index mismatch, measured detector noise and pixel transfer. White RGBA on dark background is presentation opacity, not calibrated linear camera radiance.

## Runtime and UX
One 35,995-byte PNG atlas of seven 256×256 focus slices (± symmetry, step 0.25 µm); 60px/µm physical scale identical to original Brownian view. The GPU is not required. A near-viewport image load with error fallback (previous in-focus Gaussian) keeps the two existing canvases, no new render loop or per-frame optics, and no extra paid services. At 2× digital magnification, the crop is 200px wide and measurement scale 0.5 µm =60px. Slider adjusts focus only, no new model seed, trajectory, trap stiffness or simulated time. Focus changes during play and pause, symmetric ±z, restore bit-identical existing pixels. The separate exposure lab retains its own Gaussian approximation. NoJS static fallback preserved.

## Reproduce
Python NumPy/SciPy/Pillow:
- OPENBLAS_NUM_THREADS=1 python scripts/brownian-focus/generate.py --out public/observable/brownian-trap --evidence /tmp/brownian-focus-raw
- OPENBLAS_NUM_THREADS=1 python scripts/brownian-focus/validate.py --out /tmp/brownian-focus-validation.json
- node scripts/test-brownian-focus.mjs
- node scripts/test-brownian-trap.mjs
- scripts/test-brownian-focus-browser.cjs and existing trap lifecycle browser regression against Next production server.

## Primary references
- Gibson & Lanni, JOSA A (1992), corrected formulation of imaging under aberrations: https://doi.org/10.1364/JOSAA.9.000154. The simplified ideal homogeneous-pupil model here is not the full layered Gibson-Lanni PSF.
- Richards & Wolf (1959), vector diffraction limits: https://doi.org/10.1098/rspa.1959.0200.
- Li, Xue & Blu (2017), fast Bessel expansion microscope PSF: https://www.aimicroscopy.org/microsc_psf/.
- Schneider et al. (2024), model of finite fluorescent bead and microscope PSF: https://repositum.tuwien.at/bitstream/20.500.12708/205706/1/Schneider-2024-Optics%20Communications-vor.pdf.
