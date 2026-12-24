# Thin film laboratory / Matter Engine case

Independent educational optical exhibit. Neither the portfolio's Prisma/home shader nor any repository of the research engines is changed. All parameters, code and procedural imagery originate in this portfolio; no private Matter Engine artifacts or external textures.

## Model and display

Air / lossless water-like film (n=1.333, assumed constant) / air. Snell gives cos(theta_t) = sqrt(1 - (1 - cos²(theta_i))/n²). The s/p Fresnel amplitudes at the first interface give F=r². The symmetric Airy intensity reflectance is

`R = 4 F sin²(2π n d cos(theta_t)/λ) / ((1−F)² + 4 F sin²(2π n d cos(theta_t)/λ))`.

Unpolarized reflectance is the arithmetic mean of s/p, and T=1−R. The model resolves each of 81 wavelengths from 380–780 nm. Equal-energy incident spectrum; CIE 1931 analytic fit from Wyman, Sloan and Shirley (2013), integration through linear RGB matrix plus display-white normalization. This is an approximate display conversion rather than an exact calibrated illuminant or observer.

The orthographic camera samples the front of a unit sphere using analytically computed normals. The user changes thickness or an explicitly **prescribed** geometric thickness profile (not an evolved draining film). Three achromatic directional rectangular lights are evaluated using reflected direction; the optional backlight transmits a monochrome target with T. Locally parallel film only, no rear wall, ray bending of the target, thin-film absorption, or full bubble transport. Exposure and gamut clipping are display transforms; the spectrum, local angle, thickness, reflection and transmission numbers are independent of artistic exposure. Zero thickness gives R=0 exactly; with backlighting, the membrane disappears, leaving the target.

The 241 × 193 spectral LUT is generated lazily once; cosine coordinate is squared for extra grazing-angle resolution. Subsequent changes bilinearly sample this LUT and use cached normal/light and thickness geometry. Canvas2D image writes only when controls change; no ambient animation or added WebGL context. The pointer and keyboard-accessible sample buttons share one physical probe. The static poster is derived from the measured default native canvas, not fabricated. Mobile controls stack and keyboard ranges remain accessible. CSS background poster precedes hydration or appears without JS.

Primary references:
- OpenStax University Physics, Volume 3, §3.4 Thin-film interference (https://openstax.org/books/university-physics-volume-3/pages/3-4-interference-in-thin-films).
- C. Wyman, P.-P. Sloan, P. Shirley, *Simple Analytic Approximations to the CIE XYZ Color Matching Functions*, JCGT 2(2), 2013 (https://www.jcgt.org/published/0002/02/01/).

## Acceptance
`node --experimental-strip-types --test scripts/test-thin-film.mjs`. Test transparent zero/index-matched limit, exact quarter/half waves, Brewster limit, bounded s/p energy balance, independent complex Fresnel quotient, direct-spectrum vs LUT, exact sphere normal and thickness bounds. Fixed seeded 3,000 LUT comparisons (cos≥.08) max display-linear channel error 0.00422, mean 0.000117; extreme grazing limit is not asserted to meet these numbers. Typecheck, scoped lint, portfolio tests and actual desktop/mobile Chromium interaction; this is software rendering, not GPU benchmarks. Preserve all existing HeatWitness, Prisma, Documentary, Spatial, Wiel, City and Pip-Boy paths.
