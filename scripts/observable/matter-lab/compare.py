"""Compare screenshots without storing or publishing any reference photographs.

Example: python compare.py --shot reference /tmp/ref.jpg 383,169,656,437 \
                    --shot candidate /tmp/render.png full
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps


def metrics(path, box):
    with Image.open(path) as source:
        pic = ImageOps.exif_transpose(source).convert("RGB")
        if box != "full":
            bounds = tuple(map(int, box.split(",")))
            if len(bounds) != 4:
                raise ValueError("Use left,top,right,bottom or full")
            left, top, right, bottom = bounds
            if not (0 <= left < right <= pic.width and 0 <= top < bottom <= pic.height):
                raise ValueError("Crop must stay inside the image")
            pic = pic.crop(bounds)
        if min(pic.size) < 16:
            raise ValueError("Image/ROI too small for multiscale comparison")
        pic = ImageOps.fit(pic, (256, 256), Image.Resampling.LANCZOS)
    rgb = np.asarray(pic, dtype=np.float64) / 255
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    lms = np.cbrt(linear @ np.array([
        [.4122214708, .5363325363, .0514459929],
        [.2119034982, .6806995451, .1073969566],
        [.0883024619, .2817188376, .6299787005]
    ]).T)
    L, a, b = (lms @ np.array([
        [.2104542553, .7936177850, -.0040720468],
        [1.9779984951, -2.4285922050, .4505937099],
        [.0259040371, .7827717662, -.8086757660]
    ]).T).transpose(2, 0, 1)
    chroma = np.hypot(a, b)
    hue = (np.degrees(np.arctan2(b, a)) + 360) % 360
    mask = (chroma > .045) & (L > .25)
    bins = np.bincount((hue[mask] / 30).astype(int), weights=chroma[mask], minlength=12)
    d = {}
    for step in (1, 4, 16):
        block = L[:-step, :-step]
        grad = np.hypot(L[step:, :-step] - block, L[:-step, step:] - block)
        d[str(step)] = float(np.median(grad))
    hist, _ = np.histogram(L, bins=64, range=(0, 1))
    probs = hist[hist > 0] / hist.sum()
    return {
        "oklab_l_p10_p50_p90": np.quantile(L, [.1, .5, .9]).tolist(),
        "dark_area_l_lt_018": float(np.mean(L < .18)),
        "any_channel_above_0993": float(np.mean(rgb.max(axis=2) > .993)),
        "luma_entropy_bits": float(-np.sum(probs * np.log2(probs))),
        "edge_median_by_stride_px": d,
        "dominant_hue_sectors_midpoints": [15 + 30 * int(i) for i in np.argsort(-bins)[:3] if bins[i] > 0],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--shot", action="append", required=True, nargs=3, metavar=("LABEL", "PATH", "ROI"))
    args = parser.parse_args()
    labels = [label for label, _, _ in args.shot]
    if len(set(labels)) != len(labels):
        parser.error("Each shot needs a unique label")
    print(json.dumps({label: metrics(Path(path), roi) for label, path, roi in args.shot}, indent=2))


if __name__ == "__main__":
    main()
