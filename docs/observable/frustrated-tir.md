# Frustrated total internal reflection

The independent public Matter exhibit at
`/projects/matter-engine#frustrated-tir-lab` compares a symmetric lossless
glass–air–glass system. Two semi-infinite nonmagnetic dielectric regions
have refractive index 1.5 and a parallel air layer of index 1, thickness
0–800 nm. Vacuum wavelengths are 450,550,650 nm; incidence spans
42–75°, all above the single interface critical angle 41.810315°.
The indices are constant idealized values, not a fitted glass dispersion.

For tangential electric field phasors with exp(i k_parallel x−iωt),
write q=1.5 cosθ, κ=sqrt((1.5 sinθ)²−1), k0=2π/λ, K=k0 κ.
The glass normalized admittance is Y=q for s (TE) or 1.5²/q for p (TM).
The gap admittance is iκ or −i/κ, respectively. Let Y/Y_gap=i b,
h=Kd, C=cosh(h), S=sinh(h). Exact boundary matching gives

    t = 1/[C + (i/2)(b−1/b) S]
    r = t (i/2)(b+1/b) S
    T = |t|², R = |r|², T+R=1

The two outer media are identical, so tangential power transmission is
the squared amplitude without an additional admittance factor.
The gap contains a combination of decaying and growing evanescent
phasors, not a single decaying mode:

    E(z) = t[cosh(K(d−z)) + i b sinh(K(d−z))]
    H(z) = t Y[cosh(K(d−z)) − i sinh(K(d−z))/b].

The incident+reflected fields occupy z<0; the transmitted wave occupies
z>d. The exact complex tangential E and H are continuous across both
interfaces, including when d=0, and Re(E H*)/Y=T at every z. The
single-interface amplitude penetration depth δ=1/K is separately
labeled, not treated as the gap's full field or energy flux. TM displays
only E tangential, not its normal component. No claim about quantum
tunneling time, superluminality or trajectories is made.

The actual fixed field view covers z=−600..1400 nm, x=±562.5 nm,
same physical scale on both axes. It samples Re(E(z) exp[i(k_parallel x−φ)])
at 560×315 pixel centers, with manually selected frozen phase and a
fixed ±2 signed display range normalized to incident tangential E.
Blue/gold encode negative/positive sign, not spectral color. Interface
annotations, continuous magnitude profile |E| and T(d) for both
polarizations use the identical state. Neither a thermal or optical
camera image nor a time-resolved measurement is claimed. No audio,
animation loop, extra WebGL context or private engine artifact.
The canvas computes only after intersection; controls are ordinary
keyboard-accessible range inputs and buttons. SSR/no JavaScript retains
the analytic SVG profiles and metric values, plus the actual default raster preview, with inert controls hidden.

Default λ550nm, θ45°, gap200nm: T_s=.308374490491, T_p=.533021251140.
Gap100nm: .676437340118/.842567142735; gap500nm:
.0256107999327/.063044827427. At gap0 both transmit exactly 100%. Finite but tiny transmission is shown in scientific notation rather than rounded to zero.
At default wavelength/angle, the single-interface amplitude depth is
247.586986943 nm.

## Verification

`node scripts/test-frustrated-tir.mjs`: exact known complex amplitudes,
all supported wavelengths, 67 angles ×41 gaps ×2 polarizations, power
and continuity, monotonic T(d), phase reversal and full native raster
comparisons at four held-out states. Optimized field samples E(z) once
per column, tangential phasor once per row, then combines both and uses
a fixed 8193-entry sRGB palette; all checked channels differ by ≤1 display
code from independently direct raster evaluation. Benchmark
`node scripts/bench-frustrated-tir.mjs` (30 alternating warmed local
software CPU mixes at default geometry, phase .3 rad): direct per-pixel
19.378ms median, separable/LUT 1.674ms median (11.58× isolated kernel);
3,865/705,600 channels differ by one code, max1. This is not a GPU or
device-wide speed claim.

Actual native browser witnesses at 1280 EN/ES,390 ES,320 EN:
`node scripts/test-frustrated-tir-browser.cjs` against local production
server (set FTIR_TEST_URL, CHROMIUM_PATH, NODE_PATH as appropriate).
The browser checks both polarizations, closed and wide gap, wavelength,
angle, frozen phase, keyboard, 44px controls, no overflow and noJS.
Actual observed paint 2.5–3.1ms on one software browser run; no
hardware throughput claim.

The search registry adds a 42nd independent exhibit, with its own
actual browser-captured default 560×315 raster (PNG SHA256
bdbaa423b2f8bfc93d2fc0b67137822b0a5b0ddabd77f9d35f65763a2d4851f4).
Lanczos-resized 320×180 WebP quality76 (Pillow method6), 3764 bytes,
all 42 thumbnails together 189284 bytes. Existing 41 previews unchanged.

Primary references: [JOSA A, FTIR](https://doi.org/10.1364/JOSAA.28.001256);
[measured demonstrator](https://www.photoniques.com/articles/photon/pdf/2022/05/photon2022116p32.pdf);
[Harvard frustrated total internal reflection demonstration](https://sciencedemonstrations.fas.harvard.edu/presentations/frustrated-total-internal-reflection).
