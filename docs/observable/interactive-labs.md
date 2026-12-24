# Interactive exhibit upgrade

The four project exhibits are independent browser experiences. The portfolio does not run the private Documentary Engine, a trading backend, or a private Spatial Asset Engine job.

- **Documentary:** eight cut references from the already-published Perception film. The viewer can trim and reorder a frame-addressed EDL, preview actual picture/audio, inspect measured RMS waveforms and verify the SHA-256 of the assembled public film on demand. Playback preview follows the browser media clock; exported cut points use integer frames. No MP4 export or private engine execution.
- **Wiel:** deterministic synthetic OHLC and volume series, bilingual structured order parsing, policy gates, explicit simulated confirmation, close-only market replay, and an auditable simulated outcome. No connection to an exchange, portfolio or money. The separate liquidity study uses seven fabricated bid and ask levels around the displayed manufactured close; an orthographic, rotatable depth sculpture presents actual per-level sizes and highlights a hypothetical best-price-first consumption in gold. Cent-integer arithmetic conserves quantity and notional, optionally respects the evaluated limit, and never alters the close-only replay. The data are generated locally, not retrieved prices or actionable estimates. Reference for level-2 price/size semantics: [Coinbase Exchange documentation](https://docs.cdp.coinbase.com/exchange/websocket-feed/channels) (accessed 2026-12-23); no API is called.
- **Prisma:** a separate instance of the real portfolio phase shader in the existing shared scissor renderer. Phase, seed, time, orbit and lighting controls are independent of the home. Uses a compact lazily baked atlas off-home; the home atlas may be reused without replacing it. Posters are actual reference renders. The optical bench is a separate analytical capillary-inspired tube; its cross-section volume integral is normalized, satellite motions are prescribed, and the renderer uses dielectric transmission at nominal water IOR. It is not CFD or full spectral ray tracing. The existing home phase shader and clouds are unchanged.
- **Matter Engine:** independent full 3D constant-tensor Gaussian diffusion witness. An orthographic camera integrates the Gaussian analytically along the view axis, with projected quantile contours and a Cholesky-mapped 3D isodensity surface. Time and orbit affect the same underlying covariance. Colors are an illustrative log mapping, not measured temperature. Prior XY numerics remain available; the in-browser field is an infinite-domain reference, not a measured crystal.
- **Spatial Asset Engine:** original synthetic camera with actual material-batched GLB, 7 logical assemblies, detailed mechanical geometry, validation ledger and interactive material, topology, exploded and bounds inspection. See [spatial-lab.md](spatial-lab.md).

Quality gates: scope-limited browser tests, desktop/mobile inspection, reduced-motion poster paths, build and typecheck; no paid external service. Software WebGL timing is not evidence of physical GPU performance. Rejected capillary sphere and opaque quartz cluster prototypes were not integrated.

## Heat flux extension
The viewer can toggle the 3D isodensity shell and instantaneous heat-flux integral curves. With constant SPD diffusivity, \(J=-D\nabla T=T D\Sigma^{-1}x\). In the eigenbasis, each integral curve is proportional to \(x_i(s)=x_i(0)\exp(d_i s/(\sigma_0^2+2td_i))\). The parameter is a spatial curve parameter, not time or a heat-particle trajectory. Line brightness uses a common log-scaled flux magnitude referenced to the initial isotropic peak. The default camera now shows the anisotropy more clearly; the XY view remains available. Independent centered finite differences check the flux sign and components.

### Spectral prism / dispersion (Prisma optical laboratory)

The optional Dispersion mode is a three-dimensional precision optical bench,
not a new GPU context or a modification of the home sculpture. The screen
position is the exact intersection of the emergent wavelength ray and the
plane normal to the 550 nm exit direction, 3.5 cm from that exit. The
cross-section is an equilateral 60° prism of **amorphous fused silica**, not
quartz crystal. Malitson's 1965 Sellmeier coefficients are used at 20°C
([DOI](https://doi.org/10.1364/JOSA.55.001205)); Snell's law and unpolarized
Fresnel energy loss are computed at each interface, with total internal
reflection handled explicitly. At 48° incidence the calculated 420–690 nm
spread is 0.67405 mm, not an art-amplified angular fan. The visible beam
lines are cross-section guides; their radii and display hues are illustrative,
not wave optics or a calibrated spectrum. The magnified detector has a fixed
±0.65 mm scale. The 2D fallback is a static 48° image of the same apparatus;
its computed detector remains interactive.

The independently selected mode constructs its beveled prism and brushed
metal apparatus only on first selection, batches rigid deck details by
material, instances fasteners and beam guides, and updates geometry only
when incidence changes. It does not bake/require the shared volume atlas.
Its dedicated stage keys and backdrop are visible only in this mode. The
original refraction, cloud, liquid, crystal, and cycle modes remain available.

Proof: numerical tests sample all supported angles (42–64° in 0.5° steps),
independent minimum-deviation and refractive-index checks, Snell tangential
invariance and energy bounds, and exact plane-intersection scale. In native
SwiftShader WebGL the 960×620 standalone seat used 51 draw calls and
20,320 submitted triangles at 42°, 48°, and 64°; the earlier unbatched
version used 70 calls at nearly identical triangle count. Software render
plus PNG readback wall times do not establish GPU frame rate.
The incidence control lives directly beside the magnified detector so a visitor
can operate it on a narrow screen without scrolling to the unrelated light
controls. The dispersion curve displays the same evaluated Sellmeier index.

### Spatial · spherical lens optical cutaway
The existing public camera specimen, verified mesh/assembly counts and all four views remain unchanged. The independent optical bench is an illustrative machined fixture, not a claim about the camera GLB's optical internals. A symmetric spherical singlet with radius 45 mm, thickness 10 mm and index 1.5168 bends collimated monochromatic rays by vector Snell refraction at both surfaces. Adjust the actual pupil diameter (6–30 mm) and sensor plane (30–58 mm behind the last vertex); the three-dimensional ray segments and sensor move with the controls. 48 equal-area disk samples give an RMS geometric spot radius. The best plane is the exact least-squares minimizer of ray intercept distances in this geometric model. The displayed equivalent paraxial focus is separately checked against a thick-lens transfer matrix. The detector is in mm and the scale is always marked; the optional magnifier reports how many intersections are inside its field. Diffraction, wavelength-dependent absorption and commercial lens construction are not modeled.

Primary sources: OpenStax, [Thin Lenses](https://openstax.org/books/university-physics-volume-3/pages/2-4-thin-lenses) (Snell's law and lens geometry); Edmund Optics, [Lens Geometry Performance Comparison](https://www.edmundoptics.com/knowledge-center/application-notes/optics/lens-geometry-performance-comparison/) (aperture-dependent longitudinal spherical aberration). With 24 mm aperture diameter and sensor distance 48 mm, geometric RMS=1.944108 mm; best refocus to 38.5 mm gives 0.244164 mm, and closing to 6 mm diameter and refocusing to 41.6 mm gives 0.003533 mm. That last number is **geometric only** and is not a physical diffraction-limited spot. 5 numerical tests check finite inputs, exact spherical surfaces, tangential Snell invariant at both boundaries, independent paraxial back focal distance, focus minimization and spot projection.

The separate exhibit reuses the portfolio renderer and scissor lifecycle; instanced ray segments, sensor intercepts, fasteners and machining details. No extra WebGL context or dependency, no change to the home hero/legacy clouds, no change to camera GLB, CITY or PIP-BOY. Full-transmission material candidate was rejected because it approximately doubled page draw calls (66 vs 35 observed in software) for little visible gain; use transparent glass styling while the actual rays remain the scientific witness. Actual captured default view is the 2D reference poster, explicitly labeled; live SVG profile and detector continue responding in reduced motion. Native browser software checks are not GPU FPS claims.
