# Company marks as 3D objects

These are portfolio identifiers for past/current client work, not endorsements. The company marks belong to their respective owners. The geometry comes from public site identity artwork or a dated corporate document, not third-party scraper data or a press-kit download.

| Asset | Reference used | Current-version check |
| --- | --- | --- |
| `bbva` | [Corporate BBVA filing, July 2026](https://shareholdersandinvestors.bbva.com/wp-content/uploads/2026/07/20260729_OIR_ENG.pdf), repositioned from page 2's 2048×617 transparent blue wordmark | [BBVA's 2025 visual identity rollout](https://www.bbva.com/en/innovation/bbva-unveils-a-new-more-optimistic-and-empathetic-brand-identity/) |
| `johnson` | [Public J&J site header vector](https://jnj-content-lab2.brightspotcdn.com/ac/25/bd2078f54d5992dd486ed26140ce/johnson-johnson-logo.svg) | [Official current marks](https://www.jnj.com/media-center/library/logos) explicitly retire the cursive mark in September 2023. Current does not mean that this particular logo was launched in 2025 or 2026. |
| `hipotecario` | [Banco Hipotecario site header vector](https://www.hipotecario.com.ar/wp-content/uploads/2019/07/logo-hipotecario.svg) | [September 2026 corporate governance report](https://www.hipotecario.com.ar/media/codigo_gobierno_societario_23_09_2026.pdf) carries the same orange chevron and wordmark. The asset URL's year does not date its latest usage. |

Fetch source files separately and inspect them; never paste the downloaded SVG into HTML. For BBVA, extract the 2048×617 RGBA mark from the 2026 filing including its alpha, then run `python scripts/observable/marks/trace_alpha.py rgba.png INPUT_DIR/bbva.svg` (Pillow; generation only). Place the J&J and Hipotecario paths as `jnj.svg` and `bh.svg` respectively. The builder admits only explicit paths and a small palette of fills. It preserves holes, uses normal-facing extrusion and caps, and generates a separate chamfered mounting face and back:

```sh
blender -b -t 2 --python-exit-code 1 --python scripts/observable/marks/build_marks.py -- INPUT_DIR OUTPUT_DIR
```

Compare each GLB and transparent PNG before replacing the local WebP and GLB. No browser-side SVG parsing, added runtime dependency or additional WebGL context. The preexisting abstract objects remain reproducible through the separate `exhibits/build_models.py` script.
