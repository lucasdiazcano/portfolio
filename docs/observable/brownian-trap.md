# Brownian trap lab
A fresh standalone educational experiment built for the public portfolio. It does not
depend on private Matter Engine/Documentary Engine code, experimental trajectories,
assets or output. Two independently seeded ensembles use the same Stokes–Einstein
diffusivity, with or without an ideal local isotropic harmonic potential. There is no
physical wall at the viewport, no refractive-index or electromagnetic beam calculation,
no measured optical calibration, and no near-wall drag, coupled hydrodynamics,
inertia, detector noise or laser heating.

## Model
Units are µm, seconds, pN and kelvin. At 25°C, radius 0.5 µm, nominal bulk-water
viscosity 0.890 mPa·s, D = 0.490746219 µm²/s. The trap stiffness is a user-selected
illustrative weak range 0.05–1 pN/µm. For κ>0, equilibrium coordinate variance
σ²=kBT/κ, relaxation τ=σ²/D; the exact OU transition is
x'=exp(-dt/τ)x + σsqrt(1-exp(-2dt/τ)) Z. Free walkers start at the origin and
receive independent zero-mean Gaussian increments with variance 2Ddt.
The trap ensemble is initialized from its stationary Gaussian distribution. The
browser's plot shows expected radial RMS about the origin (free sqrt(4Dt);
trapped sqrt(2σ²)) with actual current independent-ensemble markers. This is not
the stationary lag MSD formula 4σ²(1−exp(-lag/τ)). The dotted 2σ-per-axis circle
contains about 86.5% of the stationary isotropic 2D distribution, not a barrier.

Temperature interpolation uses rounded near-atmospheric-pressure viscosity table
values over 15–35°C; no measurement or calibration claim. Each parameter edit
resets the seeded ensemble and trace. A manual frame advances 4 exact 1/120 s steps;
animation fixed increments capped at bounded wall-clock catch-up with pause
on tab hiding, intersection exit, motion-preference changes and cleanup. Both
views use a 6 µm-wide field at the same scale and an illustrative projected
sphere blurred with a Gaussian approximating the scalar Airy PSF FWHM at
530 nm and NA .65. No private reference images included. The visible path is
one tracer, not an ensemble mean. No JS: actual static preview and default
analytic text; no inert controls visible. This is scientific visualization,
not a photorealistic or calibrated microscope image.

## Primary references
- Einstein 1905: https://www.damtp.cam.ac.uk/user/gold/pdfs/teaching/old_literature/Einstein1905.pdf
- Ashkin et al 1986: https://doi.org/10.1364/OL.11.000288 (original optical trap)
- Berg-Sørensen & Flyvbjerg 2004: https://doi.org/10.1063/1.1645654
  (power-spectrum calibration and limitations of simple model)
- IAPWS water viscosity formulation: https://iapws.org/technical-guidance/release/viscosity
- Recent experimental control of trapping stiffness: https://pmc.ncbi.nlm.nih.gov/articles/PMC11225778/
- SmartTrap (2026) https://doi.org/10.1038/s41592-026-03129-3 (modern tracking;
  not used as a simulated data source).

## Verification
- Independent 12 cases temperature 15/25/35°C × κ=.05/.08/.25/1 with 8,192
  independent ensemble members after 240 exact steps: max observed RMS error
  0.972% free, 1.240% trapped, 0.267% equilibrium-initialized trap. These are
  Monte Carlo checks, not measurement uncertainty or an exact sample equality.
- Default 8,192 independent paths after 2 seconds, simulated radial RMS 1.99318
  vs expected 1.981406 µm free; trapped .323430 vs .320796 µm expected.
- Pure tests: node scripts/test-brownian-trap.mjs.
- Browser check covers live interaction, reset, unit parameters, offscreen pause,
  UI reduced motion and real responsive views; script also checks static fallback.
- No network/model inference or extra WebGL. Budget bounded at 128 trajectories
  per panel at exact fixed 1/120 s increments; browser drawing at most 60 Hz.
  No real-GPU performance claim.
