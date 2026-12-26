# Wiel home: three witnessed moments

The home originally showed only the rotatable procedural exhibit and editorial copy. Keep that exhibit, existing art-flight link, and all route/renderer contracts. The added panel uses three distinct stills sampled from the already-public product demonstration, not a live terminal, not new synthetic charts, and not external data. The recorded product UI uses Spanish labels; surrounding portfolio copy is localized and the film has English narration with EN/ES captions.

Source: `public/demos/wiel-en.mp4` SHA-256 `fefbe12b49da15646c462a9de814526818888e75d7d2815f09e9d12e4cc88774`, 24 fps, 2920 frames, duration 121.666667 s. Snapshot generation: ffmpeg decode native frame n, Lanczos downscale to 960×540, WebP quality 86. No inferred financial result or private account data; shown values are from the recorded public demo. The historical result is not a prediction.

| Chapter | Native frame | PTS seconds | Snapshot SHA-256 |
|---|---:|---:|---|
| Market | 240 | 10 | fb097491b22060dbec8c4ab3a1ee46cc19f8b95739bd5cb493282e38f1958b9a |
| Voice | 912 | 38 | c6f4d00f0371a391dcb176a65a42fe011375139ce22b037b38fa9f2ee19102a7 |
| Rules | 1776 | 74 | ad864327f3da10c25acdc02c26d44c814615d1a831b8edeec8f2ec81b280f869 |

Only the selected lazy image is rendered; no video source or caption request until explicit playback. No new WebGL scene and no added dependencies. Original 3D exhibit remains available. Links lead to existing public product case or synthetic local demonstration. No live order or account service interaction.

Validation: `npm run typecheck`, scoped ESLint, `npm run build`, six test suites (11 tests) all passed. Browser witness `scripts/test-wiel-home-browser.cjs` exercised 1280, 768, 390 and 320 px in both languages, keyboard selection, source-free initial view, explicit paused chapter loading, native track selection, bounded clip end, offscreen/hidden pause, chapter change release, no-JS navigation and missing-image/video recovery. The native product film remains unmodified. No GPU performance claim.

Chapter bounds are presentation controls, not frame-accurate editorial cuts or access restrictions: native timeupdate events may overshoot briefly. The full source is intentionally public.
