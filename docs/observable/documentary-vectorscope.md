# Chroma vectorscope for the public film

Open `/en/projects/documentary-engine#continuity-lab`, choose **Color monitor → Vectorscope**; Spanish equivalent `/es/projects/documentary-engine#continuity-lab`. The original waveform and RGB parade remain available. The vectorscope collapses spatial position to show the whole frame's joint chroma distribution; it deliberately has no source-strip selector.

## Definition and limitations

On decoded non-linear RGB display codes scaled to [0,1], use the BT.709-derived matrix Y′=.2126R′+.7152G′+.0722B′, Cb=(B′−Y′)/1.8556, Cr=(R′−Y′)/1.5748. Avoid rounded Y′ in the chroma calculation. Integer rational numerators give exact neutral center and nearest-center ties for 8-bit inputs, with 129 centers per axis over [−.5,.5]. Cb is rightwards and Cr upwards. The six markers and hexagon depict the projection of the RGB coding cube; they are not calibrated color-bar targets or an optical gamut boundary. Mean cross is the signed raw mean, not perceptual average color. Chroma radius is Euclidean in this code space, not perceptually uniform saturation. Near-neutral means radius ≤.025. The fixed density display uses log(1+65535n/N)/log(65536), so brightness represents a bin's share of all pixels, never frame-normalized peak. The encoded WebP public frame includes letterbox/title pixels; this is not original camera exposure, calibrated white balance, legal video range, source YCbCr or grading advice.

Primary references: [ITU-R BT.709-6](https://www.itu.int/rec/R-REC-BT.709), [ITU-R BT.2380-1](https://www.itu.int/dms_pubrec/itu-r/opb/rep/R-REP-BT.2380-1-2017-PDF-E.pdf), [Tektronix measurement primer](https://download.tek.com/document/25W_7247_1_rfs.pdf#page=18).

## Witness

All six public 1280×720 WebPs, 921,600 pixels each. Independent rational/normalized formula count arrays agree exactly; actual browser decoded RGBA was independently transformed and all 129² canvas pixels matched the density raster. The scene cut changes mean Cb from +.00933 to −.05527 and RMS chroma .06404→.09335. Adjacent same-shot and held frames are nearly unchanged. This demonstrates the instrument, not artistic quality.

`node --test scripts/test-film-scopes.mjs scripts/test-vectorscope.mjs` verifies existing and new math. `node scripts/benchmark-vectorscope.mjs` compares equivalent calculations on all six decoded images; 3.72× in one measured CPU run, not browser FPS. UI cache has six paired count bundles, excluding raw image pixels. `VECTOR_TEST_URL=http://127.0.0.1:3227 node scripts/test-vectorscope-browser.cjs` verifies 1280/768/390/320 widths, actual before/after/case button actions, canvas bytes, existing waveform/RGB/keyboard behavior, no page overflow/errors, 44px hit targets and no-JS base frame. No new media or WebGL scene.
