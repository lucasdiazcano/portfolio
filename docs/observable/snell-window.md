# Snell window: looking from water into air

A distinct original optical witness adjacent to the existing caustic experiment. The same procedural sky is compared in air and below a flat water surface. An equidistant 180° fisheye maps r=2θ/π. Snell determines transmitted direction; for nwater=1.333 and nair=1, the critical zenith angle is 48.606626° and disk radius is 0.540074 of the fisheye radius, invariant with camera depth. The surface footprint is d·tan(θc). Outside the cone the direction is totally internally reflected toward a synthetic floor fixed 3 m below the interface, with horizontal distance (3+d)tanθ. A selected ray shows transmitted air angle or no transmitted ray under TIR. Fresnel Rs/Rp are unpolarized power coefficients; R+T=1 at the lossless interface. The visualization uses arbitrary reduced radiance L/n², common exposure and illustrative homogeneous attenuation, not measured water properties, a photograph, sensor response or calibrated radiance. Color does not directly equal Fresnel power. A local Jacobian approximates the projected box footprint for antialiasing repeating grout; fine tile variation fades beyond resolved scale. No fluid simulation, surface waves, volumetric scattering, caustic receiver reuse or new WebGL.

Reproduce without dependencies beyond Node and local Pillow:
```
node scripts/generate-snell-window.mjs /tmp/snell-poster
python - <<'PY'
from PIL import Image
from pathlib import Path
for p in Path('/tmp/snell-poster').glob('*.ppm'):
    Image.open(p).save(Path('public/observable/snell-window')/(p.stem+'.png'),optimize=True)
PY
node --test scripts/test-snell-window.mjs
```
Four original RGB 480×480 images are lossless PNG. The test independently decodes each PNG, including filters, and checks exact raster bytes, 1001 angular Snell/Fresnel samples, and the projected footprint. Sources: [Monzon et al., 2024](https://doi.org/10.1111/cgf.15009) and [Molkov & Dolin, 2019](https://doi.org/10.3390/jmse7030070). Existing caustic experiment remains unchanged. No outside assets or services.
