# Retarded-time acoustic Doppler exhibit

Public-only, original mathematical educational exhibit. No private Documentary/Matter data. Source moves in uniform +x at 0, 30, 60 or 100 m/s in homogeneous space, c=343 m/s, f=400 Hz. Fixed observer (0,2) m, plane cut x±10 m and y±5.625 m, time −60…+60 ms, visual-only playback 80× slower. Source is eternal (no onset); no audio, boundaries, viscosity, calibrated SPL, or source directivity.

With current displacement d=x−vt, A=c²−v², B=1−(v/c)n_x, delay Δ=[vd+sqrt((vd)²+A(d²+y²))]/A, τ=t−Δ, R=cΔ. The signed scalar proxy sin(2πfτ)/(R B) uses 1 m reference and is not calibrated acoustic pressure. The alternate phase mode is sin(2πfτ). Finite source neighborhood R<0.2 m excluded. Observer frequency f/B, not a manually shifted tone. Retarded emission closest to receiver (τ=0) arrives at t=2/c, later than current geometric closest at t=0.

References: [retarded solution](https://stacks.cdc.gov/view/cdc/227333/cdc_227333_DS1.pdf), [Doppler background](https://openstax.org/books/university-physics-volume-1/pages/17-7-the-doppler-effect). Source positions and emission path marked independently. Normalized amplitude, fixed signed palette and fixed spatial/time axes; no auto-exposure.

Independent observer oracle at v=100 m/s: f=552.135147 Hz at −40 ms, 437.157800 Hz at t=0, 400 Hz at t=2/c, 322.180453 Hz at +40 ms. Causal travel residual and derivative dτ/dt tested over 121 times ×4 speeds. Along-axis front spacing (c−v)/f and rear spacing (c+v)/f tested.

Raster uses exact y→−y symmetry and fixed color lookup. At 560×315, direct full-frame comparisons in three states have max1 code of RGB difference (palette interpolation quantization), no per-frame normalization. Local warmed isolated CPU raster benchmark at −40ms, 100m/s: 17.537 ms direct vs 5.373ms optimized (3.26×), 15,886 of 705,600 RGBA channels differ by at most1; not browser or GPU timing. Stationary field is exactly horizontally symmetric in the native raster.

Index preview: actual native canvas captured in local production browser at −40 ms, 100m/s, amplitude mode, then aspect-preserving 560×315→320×180 Lanczos resize and WebP q80. Reproduce by running scripts/test-doppler-acoustic-browser.cjs against built site; file approach-1280-en-native.png. Preview visually shows the compressed wavefronts ahead and expanded wavefronts behind.
