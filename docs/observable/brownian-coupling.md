# Hydrodynamically coupled trapped Brownian beads

The public exhibit uses the Rotne–Prager–Yamakawa mobility frozen at the two trap centers. With equal radii a=0.5 µm, d≥1.75 µm, water at 25°C and harmonic stiffness 0.5 pN/µm, the normalized longitudinal mobility is c=3a/(2d)−(a/d)^3; transverse is 3a/(4d)+(a/d)^3/2. The single-bead diffusivity and variance are D≈0.4907462 µm²/s and σ²=kBT/κ. The independent normal coordinates (x₁±x₂)/√2 have stationary variance σ² and relaxation rates λ±=(D/σ²)(1±c). Each exact OU step in milliseconds uses exp(−λΔt)q+σ√(−expm1(−2λΔt))Z. Coupled/control paths share initial stationary modes and Gaussian inputs. The control has c=0.

The ideal longitudinal cross-correlation is C₁₂(τ)=[exp(−λ+τ)−exp(−λ−τ)]/2. Thus the instantaneous equilibrium correlation is zero, but at d=1.75 µm the lag correlation reaches about −0.1534439 at 17.797 ms. The graph also estimates E[x₁(0)x₂(τ)]/σ² from 4,096 independent initialized paths with a fixed, separate seed. This finite-sample estimator fluctuates; it is not a fit, the displayed individual trajectory, or a confidence interval.

Controlled release sets displacement x₁(0)=−0.2 µm and x₂(0)=0; the analytic mean evolves without thermal noise. At 18 ms the coupled bead 2 moves +31 nm while control bead 2 stays fixed. This is not a random-path statistic.

The 360×200 canvases sample the existing computed first in-focus tile of the public 1792×256 PSF atlas at the actual bead centers (60 px/µm), add two optical intensities before fixed display mapping, and draw explicitly annotated positional tracks and 1 µm scale. The synthetic rendering is not measured microscopy; Gaussian fallback is labeled. A fixed seed regenerates all 121 frames exactly; playback is 40× slower than physical time, and stops on leaving the section or hiding the document. The directory preview is an actual captured browser view, not another generated model.

Limits: fixed center mobility; no lubrication, walls, hydrodynamic memory, collisions, flow field, or nonlinear displacement-dependent drag. It is an ideal educational comparison, not a simulation of a particular measured setup.

Sources: [Meiners and Quake, Phys. Rev. Lett. 82, 2211 (1999)](https://doi.org/10.1103/PhysRevLett.82.2211); [Wajnryb et al., J. Fluid Mech. 731, R3 (2013)](https://doi.org/10.1017/jfm.2013.402).

Validation: `node --test scripts/test-brownian-coupling.mjs` using Node's TS strip support; `NODE_PATH=... node scripts/test-brownian-coupling-browser.cjs` against the production build server on 3428. Existing Brownian models are unmodified.
