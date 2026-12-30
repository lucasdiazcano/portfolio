# Profile Prisma: incidence and detector inspection

The existing native fused-silica spectrometer in the profile gallery now exposes its existing incidence angle (42°–64°), exact minimum deviation for the green 550 nm reference, and 48° reset. The prism, source, detector geometry, colors and ray solver are unchanged. No extra WebGL context, 3D object, texture, or canvas is introduced; the existing shared renderer reads the opted-in dispersion phase and angle.

The analytic detector view reports the intersections of the ten original wavelength bands (420–690 nm, step 30 nm) on the fixed 35 mm downstream plane perpendicular to the exiting 550 nm ray. Each signed transverse coordinate is displayed over the same −0.6…+0.4 mm axis, so spatial changes are not artificially normalized. The dashed green reference at 0 is not one of the ten sampled bands. Marks are illustrative display colors and positions, not calibrated intensity or diffraction/point spread functions. Green deviation is the absolute angular difference between incident and exiting ray, and spread is the signed coordinate difference between the two endpoint wavelengths. The true symmetric incidence at 550 nm is asin(n(550) sin(30°)) ≈46.8826588337°, giving minimal deviation ≈33.76531767°. The slider shows two decimal places; the preset passes its complete computed numeric angle to the existing renderer. The original rounded lab genome is retained, with a new exact native incidence readback used to acknowledge the shared renderer's actual current angle.

| Incidence | Deviation (550nm) | 420–690nm spread at 35mm |
| --- | ---: | ---: |
| 42° | 34.10477619° | 0.73154704 mm |
| 48° | 33.78155526° | 0.67404978 mm |
| 64° | 37.15542438° | 0.63104831 mm |

Source: existing analytical Snell ray tracer and Malitson (1965), [Interspecimen comparison of the refractive index of fused silica](https://doi.org/10.1364/JOSA.55.001205). The screen follows the reference ray orientation with incidence, not a fixed world-plane camera. No measured laboratory data or spectral color matching is claimed.

Reduced-motion and unavailable-WebGL modes retain the original 48° poster, transparently labeled as static, while the analytic detector and controls continue functioning without WebGL. Other gallery phases and original seed/clock/light controls remain unchanged.

Validation: independent calculations of native plane intersections and symmetric optical minimum, all sampled slider states and prior optical/profile tests via `node --experimental-strip-types --test scripts/test-prism.mjs scripts/test-prisma-profile-detector.mjs scripts/test-profile-current.mjs`; actual production browser `scripts/test-prisma-profile-detector-browser.cjs` verifies both real viewport sizes, native incidence synchronization, all ten plotted intersections, reset, prior refraction controls, reduced-motion and injected unavailable WebGL2. Actual browser captures compare native 42°, 48° and 64° ray geometry, not simulated screenshots. Desktop places the magnified detector next to the bench; mobile retains contiguous model, angle controls and detector in DOM order.
