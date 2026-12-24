# Public Matter Engine laboratory

Verified public site: https://lucasdiazcano.github.io/matter-engine/
Source: public work/pages-lab commit 727a7b6806b09d06f0c40b25ccbfa0d0b145284a.
The public prototype supports WebGL volume visualization and CPU fallback of the same 20³ solver.

The portfolio preview uses three numerical snapshots from that exact published solver, not generated artwork. Each shows a central XY slice z-index 10, pigment RGB mixture (fixed mapping and concentration-to-intensity), iso-concentration contours, and in-plane velocity arrows (same scale). Axes are normalized model coordinates. Curled streams and baseline at step 0; continuous sources at step 24, dt=1/30. Integrated pigment mass 0.0172225817, 0.0107011321, 0.00639999998, respectively; continuous sources RMS discrete divergence 3.9820971e-6. These are normalized simulation fields, not physical measurements or a direct GPU benchmark. The images are derived via linear interpolation of the 20-cell slice, with original cell scalars used for contours and sampled velocities used for arrows. Display selection is static reference data; click Launch laboratory to run the actual simulation. No new WebGL context, external script, iframe, data collection or private experiment.

The three reference files total approximately 32 KiB and are lazy loaded. The home and archive have explicit external lab links; the case navigation includes the new focusable anchor.
