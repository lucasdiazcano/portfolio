"""Open every GLB in a separate Blender scene and verify finite bounds and declared hierarchy."""
import bpy,math,sys
from mathutils import Vector
import pathlib
for name in sys.argv[sys.argv.index("--")+1:]:
    p=pathlib.Path(name).resolve()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(p))
    meshes=[o for o in bpy.context.scene.objects if o.type=="MESH"]
    roots=[o for o in bpy.context.scene.objects if o.parent is None]
    assert meshes and roots and all(o.type=="EMPTY" for o in roots)
    coords=[o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    assert all(math.isfinite(v) for c in coords for v in c)
    bounds=[(min(v[d] for v in coords),max(v[d] for v in coords)) for d in range(3)]
    assert all(abs(x+y)<1.8 and 0<y-x<5.5 for x,y in bounds)
    assert all(any(o.parent==g for o in meshes) for g in roots)
    print(p.name,f"{len(meshes)} surfaces","width depth height",*[round(y-x,2) for x,y in bounds],flush=True)
