"""Pack actual public browser exhibit captures as bounded 320×180 WebP previews.
Run capture-experiment-index-additions.cjs against the built local public case pages first.
"""
from pathlib import Path
import argparse
import hashlib
import json
from PIL import Image, ImageOps

PREVIEWS = {
    "brownian-exposure": ("a", "b"),
    "snell-window-lab": ("a", "b"),
    "photoelastic-disk-lab": ("a",),
    "finite-depth-wave-lab": ("b",),
    "viscous-wave-lab": ("a", "b"),
    "feature-edge-lab": ("a", "b"),
    "two-point-diffraction": ("a", "b"),
    "scene-linear-relight": ("a", "b"),
}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("captures", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    report = {}
    for name, components in PREVIEWS.items():
        canvas = Image.new("RGB", (320, 180), "#07121e")
        inputs = []
        for i, side in enumerate(components):
            source = args.captures / f"{name}-{side}.png"
            img = Image.open(source).convert("RGB")
            inputs.append({"file": source.name, "sha256": hashlib.sha256(source.read_bytes()).hexdigest(), "size": img.size})
            width = 320 // len(components)
            # Preserve native aspect; no hallucinated detail, recoloring or stretching.
            resized = ImageOps.contain(img, (width - 4, 176), Image.Resampling.LANCZOS)
            canvas.paste(resized, (width * i + (width-resized.width)//2, (180-resized.height)//2))
        target = args.output / f"{name}.webp"
        canvas.save(target, format="WEBP", quality=80, method=6)
        report[name] = {"inputs": inputs, "bytes": target.stat().st_size, "sha256": hashlib.sha256(target.read_bytes()).hexdigest()}
    print(json.dumps(report, indent=2))

if __name__ == "__main__":
    main()
