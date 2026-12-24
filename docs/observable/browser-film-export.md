# Local browser-only silent film export

The helper `src/features/observable/browserFilmExport.ts` is a new standalone
browser implementation, not a copy or remote invocation of Documentary Engine.
It accepts a trusted caller-owned canvas and deterministic `paint(frame,
seconds)` callback. It does not perform prompt interpretation, narration,
audio synthesis, access private code/assets, or send anything over the network.
No new packages or backend service.

```ts
const capability = await browserFilmSupport(canvas);
if (capability.supported) {
  const result = await exportBrowserFilm({
    canvas,
    paint: (frame, seconds) => drawScientificFrame(canvas, frame, seconds),
    signal: controller.signal,
    onProgress: (encoded, total) => setProgress(encoded, total),
  });
  // Caller owns the resulting object URL and must revoke it after use.
  const url = URL.createObjectURL(result.blob);
}
```

The caller should supply a separate non-visible render canvas or avoid
concurrent painting/resize. Use one export at a time and disable duplicate
submissions. Do not share object URLs across unrelated jobs. The abort signal
stops encoding and discards the partial result; the caller's asynchronous
paint function is responsible for its own cancellation if it can block.

Exactly 1,440 independently painted frames on a 24 fps source clock,
`timestamp(i) = round(i × 1e6 / 24)` microseconds. The WebM container uses a
single video track (VP8, then VP9 if supported). TimestampScale is 1000 ns,
one cluster per frame so no signed relative-offset overflow. Duration is
60,000,000 ticks, the nominal default frame duration 41,666,667 ns, SeekHead
and Cues index actual keyframes. Packet timestamp admission rejects missing,
duplicate or reordered outputs rather than interpolating or silently using a
wall-clock MediaRecorder fallback. FFprobe reports the default packet duration
rounded to 41,666 µs; exact rounded source presentation timestamps and segment
duration are the timing authority. No audio track.

Bounded dimensions: 960×540 / 540×960, or 640×360 / 360×640. 48 MiB cap on
actual compressed payload; flush after at most twelve submitted frames or
eight queued surfaces. Every native VideoFrame is closed promptly, encoder
closes on all outcomes. Browser tasks yielded regularly to allow cancellation.
Progress notifications count actual encoder output callbacks, not elapsed
time or a prefilled count. UI can throttle its display update while keeping
the reported count truthful. A codec not admitted by WebCodecs is unsupported,
not grounds to generate an inaccurate download.

Primary specifications: [W3C WebCodecs](https://w3c.github.io/webcodecs/)
and [Matroska RFC 9559](https://www.rfc-editor.org/rfc/rfc9559.html),
especially timing/segment positions and Cues. This is a minimal bounded
single-video-track WebM muxer, not a general Matroska implementation or
a guarantee of compatibility with every player.

## Tests

```sh
node scripts/test-browser-film-export.mjs
# Existing optional local Chrome/Playwright toolchain, no new installation:
NODE_PATH=/path/to/local/node_modules node scripts/test-browser-film-export.mjs /tmp/browser-film-proof 640x360
```

Container test parses EBML, verifies 1440 clusters, exact microsecond timestamp
grid, segment duration, indexed seek positions and 30 keyframe cue positions,
and rejects malformed frame counts, order and dimensions. Actual Chromium
acceptance renders a new moving marker + timed frame label, aborts another
export at the 17th actual encoded output, then creates a complete film.
Browser metadata must report 60s, seeking to 42.125s works, and all 1440
progress events must match. Independently FFprobe packet timing and FFmpeg
decoded hashes checked. No claim Safari, mobile GPU performance, true
documentary scientific content, or a universal export duration.

### Measured local witness (software Chromium, CPU-limited VM)

| Raster | Codec | Encoder wall time | Actual output | Browser seek |
|---|---|---:|---:|---|
| 640×360 | VP8 | 15.925 s | 2,051,247 bytes | 42.125s exact |
| 540×960 | VP8 | 39.556 s | 2.1 MB | 42.125s exact |

Both runs: exactly 1,440 video packets at the source microsecond timestamps,
24/1 frame rate, 1/1,000,000 timebase, 60.000000s container duration, 30
keyframes and 1,440 distinct decoded frames; no audio, no page errors.
Every actual progress callback recorded and verified. Abort at 17 outputs
returned AbortError; subsequent fresh export succeeded. Decoded first,
middle and last frames visibly retain their generated labels and marker
positions. These are technical test frames, not a production scientific
film; wall time varies with canvas complexity, hardware and contention.

Fallback was also exercised by suppressing only VP8 capability admission
in the test harness (not replacing the encoder): actual VP9 WebCodecs output
640×360 in 21.216 s, 1,440 exact-timestamp packets and distinct decoded
frames, 60.000000s, browser seek 42.125s, abort at output 17. Test command
adds a final `vp9` after the raster. No production fallback was faked.
