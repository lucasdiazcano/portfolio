"""Measure the existing CRT's raster text from native browser screenshots.

The selected first row is `Lucas Diaz Cano`: 13 distinct non-space glyphs,
with known lowercase characters. No screenshot scaling or interpolation.
These are thresholded raster ink bounds, not font point sizes.
"""
import json
import pathlib
import sys
import numpy as np
from PIL import Image

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/pipboy-compact-browser-v1')
rows = []
for locale, width, roi in [('en', 320, (26, 369, 298, 393)), ('es', 390, (32, 465, 365, 492))]:
    image = np.asarray(Image.open(root / f'{locale}-{width}-stats.png').convert('RGB')).astype(int)
    x0, y0, x1, y1 = roi
    region = image[y0:y1, x0:x1]
    mask = (region[:, :, 1] > 120) & (region[:, :, 1] - region[:, :, 0] > 35) & (region[:, :, 1] - region[:, :, 2] > 10)
    columns = np.flatnonzero(mask.any(axis=0))
    spans = np.split(columns, np.where(np.diff(columns) > 1)[0] + 1)
    glyphs = []
    for glyph, span in zip('LucasDiazCano', spans, strict=True):
        occupied = np.where(mask[:, span])[0]
        height = int(np.ptp(occupied) + 1)
        glyphs.append({'glyph': glyph, 'height': height, 'x': int(x0 + span[0]), 'y': int(y0 + occupied.min())})
    lowercase = [g['height'] for g in glyphs if g['glyph'].islower() and g['glyph'] != 'i']
    assert min(lowercase) >= 12, glyphs
    rows.append({'locale': locale, 'width': width, 'roi': roi, 'glyphs': glyphs, 'minLowercaseInkHeight': min(lowercase)})
print(json.dumps(rows, indent=2))
