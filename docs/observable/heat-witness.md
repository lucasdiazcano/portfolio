# Matter Engine: heat diffusion comparison

Source: public Matter Engine [anisotropic-heat experiment, immutable revision](https://github.com/lucasdiazcano/matter-engine/tree/560ccaa528e90b90cf6559703c9edd01610609cc/experiments/anisotropic-heat). This is an independent educational exhibit, not a new production GPU integration or a change to Prisma. No private experiments or external provider data.

The original experiment solves the three-dimensional constant-tensor diffusion equation with periodic boundaries. Here the exact infinite-space reference is used: normalized Gaussian covariance C(t)=σ₀²I+2tD. Integration along z produces a normalized marginal in the XY plane (the upper-left 2x2 submatrix). Eigenvalues give principal variances and the cross term determines orientation. The rings enclose 50% and 90% of **projected** heat, using r=sqrt(-2log(1-mass)); these are not 3D material boundaries. The field is rendered as an SVG, with one common intensity normalization and display-only power-law opacity (exponent 0.42). The synthetic parameters, time units and limitations are described on the exhibit.

Re-executed the original public Python source locally: 7 tests passed; the 73³ spectral vs periodic image sum max relative L2 was 1.0205e-15; max mass drift 4.4409e-16. End-time relative covariance error of the 3D diagonal approximation 0.5453, angular error 40.2568°. These are numerical comparisons, not physical measurements of a real material.

`node --test scripts/test-heat-witness.mjs` checks the projected peak, mass normalization, exact covariance at final time, principal-axis representation, contour mass and input bounds. User can scrub and explicitly play/pause; no ambient animation or extra WebGL context is introduced.
