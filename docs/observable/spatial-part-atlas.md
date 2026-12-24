# Spatial Asset Engine: reference atlas
The existing public GLB is unchanged. Seven original mesh assemblies are
isolated in Blender 4.3+ and rendered in locally scaled studio lighting,
96 Cycles CPU samples at 720×562 pixels. The images are individually fit
to each part for inspection, not a shared measurement scale. They show a
synthetic parametric camera, not a photograph of a manufactured device.
No new runtime geometry or WebGL canvases.
When WebGL is disabled, the selector now displays an actual individual
part poster and its validated triangle count. Only the continuous
separation slider is disabled. The seven linked ledger images also work
without JavaScript. In live 3D, the original motion and isolation paths
are unchanged. The record.json includes the source hash and image hashes.
Regenerate native PNGs using:
```sh
blender -b --factory-startup --disable-autoexec -t 4 -P scripts/render-spatial-parts.py -- "$PWD" /tmp/spatial-parts-render
```
Convert each to WebP quality 88, and update the corresponding byte count
and SHA256 in the manifest. The source assets are already public.
