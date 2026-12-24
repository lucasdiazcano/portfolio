# Spatial material and lighting bench

The existing public camera specimen is used byte-for-byte. No input from private projects, neural reconstruction, textures or additional browser WebGL contexts. Six actual Cycles CPU renders, fixed orthographic view, fixed scene and area light energy/size/distance/elevation; the key angle is changed by ±55° about the view direction. Each angle has original .29 and variant .78 roughness for the imported "Bead-blasted titanium" material alone. No original GLB mutation or export. The matte variant is a parameter exercise, not a calibrated sample.

Generate in an outside scratch directory:
```sh
blender -b -t 4 --python scripts/observable/spatial/material_light.py -- public/observable/spatial.glb /tmp/material-light
python scripts/observable/spatial/pack_material_light.py /tmp/material-light .
```
A same-camera mask render with white emission on that material and black emission elsewhere identifies its visible pixels (threshold 250/255 to avoid most antialiased edges). On these pixels, the mean, median and 95th percentile of 8-bit output RGB codes weighted 0.2126, 0.7152, 0.0722 are calculated, plus fraction >=192. The output codes are measured after the AgX view transform; they cannot be interpreted as physical luminance, calibrated reflectance or lux. PNGs are measured before WebP encoding. The public data records all six states. The browser switches precomputed evidence on demand; the controls do not imply continuously simulated light. A mask button shows the actual region used for measurements.

Reference: public glTF 2.0 metallic-roughness schema, https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#metallic-roughness-material ; Blender Cycles physically based renderer and color management. Only the named PBR parameter is changed.

Final camera uses orthographic scale 0.200 m and exposure −0.22 EV. The denoiser was not available in Blender 4.3.2 CPU (enum unavailable); 128 samples per display shot, four CPU threads, no denoising. Visible-shell mask uses standard transform with exposure reset, threshold RGB red ≥250. Mean/median/p95 code and ≥192 fraction are computed before WebP compression. The 64-sample prototype is retained as negative visual evidence.

The magnification control crops the same source image around the upper shell; it does not imply extra spatial resolution or change the measurement region. A paired bright-code fraction for the other finish at the same light position remains visible. Six stills are fetched near the lab viewport only, without a new renderer or continuous loop.
