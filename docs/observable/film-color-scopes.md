# Color monitor — public film continuity bench

This adds an opt-in display-code waveform and RGB parade to the existing three paired public stills. It uses only the browser-decoded pixels of the existing 1280×720 WebPs (each 921,600 pixels), including titles and letterbox bars. No file is modified; no color correction, physical luminance, camera exposure, calibrated IRE, legal-range compliance or clipping diagnosis is claimed.

A single pass assigns each pixel to x bin floor(128 x / W), and counts R, G, B and rounded Y' = 0.2126R + 0.7152G + 0.0722B at 256 levels. Per-bin sample population determines a fixed logarithmic occupancy mapping (log(1+1023 n/N)/log(1024)); same mapping for every frame/channel. Source-strip pointer/keyboard and plot cursor show the same x bin; nearest-rank 10/50/90 percentiles are computed from exact counts. Threshold summaries are descriptive display codes, including letterbox bars, not broadcast thresholds.

The browser decodes only after selection of the monitor; one retained 512 KiB count array per public still, maximum six, no retained source pixels or animation loop. Default wipe and its existing static/no-JS view are unchanged. Canvas plots use exact count arrays; switching the cursor only changes DOM position and percentiles, does not rebuild plots.

References: [ITU-R BT.709-6 §3.2](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.709-6-201506-I%21%21PDF-E.pdf#page=6); [Adobe Lumetri Scopes](https://helpx.adobe.com/uk/premiere/desktop/correct-color/add-color-effects/available-lumetri-scopes.html). The latter scopes support broadcast formats; this educational monitor intentionally analyzes full-range browser RGB.

Validation: independent 4-pass counts, all four channels preserve W×H samples. Nine-run paired Node median on the three published after images (Pillow-decoded RGBA inputs): 1.93–2.25× speedup for single-pass accumulation only, counts exactly equal; no page-load/GPU claim. Actual browser all six source stills and two visual modes compared to an independently calculated pixel raster. Browser decode and Pillow decode are intentionally not assumed identical.
