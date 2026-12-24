"""Generate public film QC evidence from the exact local assembled film."""
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public/demos/documentary-engine-en.mp4"
OUT = ROOT / "public/observable/continuity"
META = ROOT / "src/app/[locale]/components/demos/continuityEvidence.json"
W, H = 640, 360
PAIRS = (("cut", 527), ("motion", 530), ("hold", 88))


def extract(seconds, native=False):
    width, height = (1280, 720) if native else (W, H)
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-threads", "1", "-ss", str(seconds),
        "-i", str(SOURCE), "-frames:v", "2", "-vf", f"scale={width}:{height}:flags=area,format=rgb24",
        "-f", "rawvideo", "-"
    ])
    if len(raw) != 2 * height * width * 3:
        raise ValueError("Expected two native adjacent frames")
    return np.frombuffer(raw, dtype=np.uint8).reshape(2, height, width, 3)


def main():
    sha = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    manifest = json.loads((ROOT / "media/perception/manifest.json").read_text())
    if sha != manifest["sha256"]:
        raise ValueError("Public film bundle hash mismatch")
    info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams",
        "v:0", "-show_entries", "stream=r_frame_rate,avg_frame_rate", "-of", "json", str(SOURCE)]))
    stream, = info["streams"]
    if stream["r_frame_rate"] != "24/1" or stream["avg_frame_rate"] != "24/1":
        raise ValueError("Expected fixed film profile of 24 fps")
    OUT.mkdir(parents=True, exist_ok=True)
    pairs = []
    for key, seconds in PAIRS:
        frame = extract(seconds)
        display = extract(seconds, native=True)
        # Nonlinear code-space luma difference, not calibrated optical luminance.
        y = frame.astype(np.float64) @ np.array([.2126, .7152, .0722])
        delta = abs(y[1] - y[0])
        # Fixed scale 0..64 code values; no per-shot normalization.
        level = np.clip(delta / 64, 0, 1)
        ramp0 = np.array([8., 16., 29.])
        ramp1 = np.array([30., 147., 215.])
        ramp2 = np.array([245., 216., 145.])
        low = ramp0 + (ramp1 - ramp0) * np.minimum(level[...,None]*2, 1)
        heat = low + (ramp2-ramp1)*np.maximum(level[...,None]*2-1, 0)
        for tag, pixels in (("before", display[0]), ("after", display[1]), ("difference", heat.astype(np.uint8))):
            Image.fromarray(pixels).save(OUT / f"{key}-{tag}.webp", lossless=tag=="difference", quality=82, method=6)
        pairs.append({"id":key, "frame":seconds*24, "seconds":seconds,
                      "mean":round(float(delta.mean()),3), "changed":round(float((delta>16).mean()*100),3)})
    META.write_text(json.dumps({"filmSha256":sha,"fps":24,"width":W,"height":H,"displayWidth":1280,"displayHeight":720,
                               "pairs":pairs},indent=2)+"\n")
    print(json.dumps(pairs))


if __name__ == "__main__":
    main()
