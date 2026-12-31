#!/usr/bin/env python3
"""CPU fixture for the actual offline roughness map and scalar reduction."""
from pathlib import Path
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
r=np.asarray(Image.open(ROOT/'public/city/textures/plaster/roughness.webp').convert('L'),dtype=float)/255
m=r.mean()
assert r.shape==(512,512)
assert abs(m-.9188259199553845)<1e-12
assert r.std()<.0044
assert np.quantile(r,.01)>=.9098 and np.quantile(r,.99)<=.9295
for nh in (0,.25,.5,.75,.9,1):
 def nd(x):return x**4/(np.pi*(nh*nh*(x**4-1)+1)**2)
 e=np.abs(nd(r)-nd(m))/nd(m)
 assert e.mean()<.015 and np.quantile(e,.95)<.041
 print(f'N.H={nh:.2f}: mean={e.mean():.6f}, p95={np.quantile(e,.95):.6f}, max={e.max():.6f}')
print('Actual scan scalar reduction NDF fixture PASS; not full BRDF or raster proof.')
