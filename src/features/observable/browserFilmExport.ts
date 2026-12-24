/**
 * Browser-only silent film export. Nothing is fetched, recorded in real time,
 * or sent to a server. The caller supplies a deterministic canvas painter.
 * All timestamps are microseconds on the fixed 24fps source clock.
 */
export const BROWSER_FILM_FPS = 24;
export const BROWSER_FILM_SECONDS = 60;
export const BROWSER_FILM_FRAMES = BROWSER_FILM_FPS * BROWSER_FILM_SECONDS;
const MAX_ENCODED_BYTES = 48 * 1024 * 1024;
const KEY_INTERVAL = 48;

export type BrowserFilmCodec = "vp8" | "vp9";
export type BrowserFilmSupport =
  | { supported: true; codec: BrowserFilmCodec }
  | { supported: false; reason: string };
export interface BrowserFilmOptions {
  canvas: HTMLCanvasElement;
  paint: (frame: number, seconds: number) => void | Promise<void>;
  signal?: AbortSignal;
  onProgress?: (encodedFrames: number, totalFrames: number) => void;
}
export interface BrowserFilmResult {
  blob: Blob;
  frameCount: number;
  durationSeconds: 60;
  codec: BrowserFilmCodec;
}
export interface FilmPacket {
  timestamp: number;
  key: boolean;
  data: Uint8Array<ArrayBuffer>;
}

export function filmTimestamp(frame: number): number {
  if (!Number.isInteger(frame) || frame < 0 || frame > BROWSER_FILM_FRAMES)
    throw new RangeError("Frame outside the film clock");
  return Math.round(frame * 1_000_000 / BROWSER_FILM_FPS);
}
function admittedSize(width: number, height: number): boolean {
  return [[960, 540], [540, 960], [640, 360], [360, 640]]
    .some(([w, h]) => width === w && height === h);
}
function configFor(canvas: HTMLCanvasElement, codec: BrowserFilmCodec): VideoEncoderConfig {
  return {
    codec: codec === "vp8" ? "vp8" : "vp09.00.31.08",
    width: canvas.width, height: canvas.height,
    bitrate: canvas.width * canvas.height > 300_000 ? 2_400_000 : 1_400_000,
    framerate: BROWSER_FILM_FPS, latencyMode: "realtime", alpha: "discard",
  };
}
export async function browserFilmSupport(canvas: HTMLCanvasElement): Promise<BrowserFilmSupport> {
  if (!admittedSize(canvas.width, canvas.height))
    return { supported: false, reason: "Choose one of the bounded 16:9 or 9:16 canvas sizes." };
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined")
    return { supported: false, reason: "This browser does not expose WebCodecs video encoding." };
  for (const codec of ["vp8", "vp9"] as const) {
    try {
      if ((await VideoEncoder.isConfigSupported(configFor(canvas, codec))).supported)
        return { supported: true, codec };
    } catch { /* Try the other admitted codec, not a different timing method. */ }
  }
  return { supported: false, reason: "VP8/VP9 WebCodecs encoding is unavailable on this device." };
}

/* EBML helpers: size VINT must not encode the reserved all-one value. */
function integerBytes(value: number, fixed?: number): Uint8Array<ArrayBuffer> {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("Invalid EBML integer");
  let n = fixed ?? 1;
  if (!fixed) while (value >= 256 ** n) n++;
  if (value >= 256 ** n) throw new RangeError("EBML integer overflows reserved width");
  const a = new Uint8Array(n);
  for (let i = n - 1; i >= 0; i--) { a[i] = value % 256; value = Math.floor(value / 256); }
  return a;
}
function vint(size: number): Uint8Array<ArrayBuffer> {
  if (!Number.isSafeInteger(size) || size < 0) throw new RangeError("Invalid EBML size");
  let n = 1;
  while (size >= 2 ** (7 * n) - 1) n++;
  if (n > 6) throw new RangeError("EBML element exceeds bounded representation");
  const a = integerBytes(size, n);
  a[0] |= 1 << (8 - n);
  return a;
}
function concat(parts: readonly Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> {
  const a = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const p of parts) { a.set(p, offset); offset += p.length; }
  return a;
}
function element(id: number, payload: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  return concat([integerBytes(id), vint(payload.length), payload]);
}
function master(id: number, parts: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> {
  return element(id, concat(parts));
}
function uint(id: number, n: number, fixed?: number): Uint8Array<ArrayBuffer> {
  return element(id, integerBytes(n, fixed));
}
function str(id: number, text: string): Uint8Array<ArrayBuffer> {
  return element(id, new TextEncoder().encode(text));
}
function double(id: number, n: number): Uint8Array<ArrayBuffer> {
  const a = new Uint8Array(8);
  new DataView(a.buffer).setFloat64(0, n, false);
  return element(id, a);
}
function seekHead(info: number, tracks: number, cues: number) {
  const seek = (target: number, position: number) => master(0x4dbb, [
    element(0x53ab, integerBytes(target)), uint(0x53ac, position, 4),
  ]);
  return master(0x114d9b74, [seek(0x1549a966, info), seek(0x1654ae6b, tracks), seek(0x1c53bb6b, cues)]);
}

/**
 * A bounded, indexed WebM segment from frame-ordered VPx packets.
 * TimestampScale = 1000ns (one µs): one cluster per frame avoids signed
 * 16bit relative timestamp overflow, even for a 41.667ms frame interval.
 * Duration, DefaultDuration and Cues are declared, with no audio track.
 */
export function muxBrowserFilm(
  width: number, height: number, codec: BrowserFilmCodec, packets: readonly FilmPacket[],
): Blob {
  if (!admittedSize(width, height) || (codec !== "vp8" && codec !== "vp9"))
    throw new Error("Unsupported film dimensions or codec");
  if (packets.length !== BROWSER_FILM_FRAMES) throw new Error("Film frame count is incomplete");
  const header = master(0x1a45dfa3, [
    uint(0x4286, 1), uint(0x42f7, 1), uint(0x42f2, 4), uint(0x42f3, 8),
    str(0x4282, "webm"), uint(0x4287, 4), uint(0x4285, 2),
  ]);
  const info = master(0x1549a966, [
    uint(0x2ad7b1, 1000), double(0x4489, filmTimestamp(BROWSER_FILM_FRAMES)),
    str(0x4d80, "Browser film"), str(0x5741, "Browser film"),
  ]);
  const tracks = master(0x1654ae6b, [master(0xae, [
    uint(0xd7, 1), uint(0x73c5, 1), uint(0x83, 1), uint(0x9c, 0),
    str(0x86, codec === "vp8" ? "V_VP8" : "V_VP9"),
    uint(0x23e383, Math.round(1_000_000_000 / BROWSER_FILM_FPS)),
    master(0xe0, [uint(0xb0, width), uint(0xba, height)]),
  ])]);
  const seekSize = seekHead(0, 0, 0).length;
  let pos = seekSize + info.length + tracks.length;
  let totalBytes = 0;
  const cuePoints: Uint8Array<ArrayBuffer>[] = [];
  const clusters: Uint8Array<ArrayBuffer>[] = [];
  for (let i = 0; i < packets.length; i++) {
    const p = packets[i];
    if (p.timestamp !== filmTimestamp(i) || !p.data.length || (i === 0 && !p.key))
      throw new Error("Missing, reordered or invalid encoded frame");
    totalBytes += p.data.length;
    if (totalBytes > MAX_ENCODED_BYTES) throw new Error("Encoded film exceeds the local size budget");
    const block = element(0xa3, concat([new Uint8Array([0x81, 0, 0, p.key ? 0x80 : 0]), p.data]));
    const cluster = master(0x1f43b675, [uint(0xe7, p.timestamp), block]);
    if (p.key) cuePoints.push(master(0xbb, [
      uint(0xb3, p.timestamp), master(0xb7, [uint(0xf7, 1), uint(0xf1, pos)]),
    ]));
    clusters.push(cluster); pos += cluster.length;
  }
  const cues = master(0x1c53bb6b, cuePoints);
  const seek = seekHead(seekSize, seekSize + info.length, pos);
  if (seek.length !== seekSize) throw new Error("Seek positions changed container size");
  const segmentSize = pos + cues.length;
  // Blob parts avoid a second monolithic allocation of all encoded clusters.
  return new Blob([header, integerBytes(0x18538067), vint(segmentSize), seek, info, tracks, ...clusters, cues],
    { type: "video/webm" });
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException("Film export cancelled", "AbortError");
}
function yieldBrowser() {
  return new Promise<void>(resolve => setTimeout(resolve, 0));
}

export async function exportBrowserFilm(options: BrowserFilmOptions): Promise<BrowserFilmResult> {
  const { canvas, paint, signal, onProgress } = options;
  throwIfAborted(signal);
  const supported = await browserFilmSupport(canvas);
  throwIfAborted(signal);
  if (!supported.supported) throw new Error(supported.reason);
  const { codec } = supported;
  const width = canvas.width, height = canvas.height;
  const packets: FilmPacket[] = [];
  let bytes = 0;
  let failure: Error | undefined;
  const encoder = new VideoEncoder({
    output: chunk => {
      if (failure || signal?.aborted) return;
      try {
        const timestamp = filmTimestamp(packets.length);
        if (packets.length >= BROWSER_FILM_FRAMES || chunk.timestamp !== timestamp || !chunk.byteLength)
          throw new Error("The encoder did not preserve the source clock");
        bytes += chunk.byteLength;
        if (bytes > MAX_ENCODED_BYTES) throw new Error("Encoded film exceeds the local size budget");
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        packets.push({ timestamp, key: chunk.type === "key", data });
        onProgress?.(packets.length, BROWSER_FILM_FRAMES);
      } catch (e) { failure = e instanceof Error ? e : new Error(String(e)); }
    },
    error: error => { failure = error; },
  });
  const abort = () => {
    if (encoder.state !== "closed") encoder.close();
  };
  signal?.addEventListener("abort", abort, { once: true });
  try {
    throwIfAborted(signal);
    encoder.configure(configFor(canvas, codec));
    // Bound the queued surfaces and provide regular browser task turns.
    for (let i = 0; i < BROWSER_FILM_FRAMES; i++) {
      throwIfAborted(signal);
      if (failure) throw failure;
      await paint(i, i / BROWSER_FILM_FPS);
      throwIfAborted(signal);
      if (canvas.width !== width || canvas.height !== height) throw new Error("Canvas size changed during export");
      const frame = new VideoFrame(canvas, { timestamp: filmTimestamp(i), duration: filmTimestamp(i + 1) - filmTimestamp(i) });
      try { encoder.encode(frame, { keyFrame: i % KEY_INTERVAL === 0 }); }
      finally { frame.close(); }
      if ((i + 1) % 12 === 0 || encoder.encodeQueueSize >= 8) {
        await encoder.flush();
        throwIfAborted(signal);
        if (failure) throw failure;
        await yieldBrowser();
      }
    }
    await encoder.flush();
    throwIfAborted(signal);
    if (failure) throw failure;
    if (packets.length !== BROWSER_FILM_FRAMES) throw new Error("The encoder lost one or more source frames");
    const blob = muxBrowserFilm(width, height, codec, packets);
    return { blob, frameCount: packets.length, durationSeconds: BROWSER_FILM_SECONDS, codec };
  } catch (e) {
    throwIfAborted(signal);
    throw failure ?? e;
  } finally {
    signal?.removeEventListener("abort", abort);
    if (encoder.state !== "closed") encoder.close();
  }
}
