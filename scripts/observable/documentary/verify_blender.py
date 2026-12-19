import bpy
from pathlib import Path
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
file=Path(__file__).with_name('documentary-engine.glb')
bpy.ops.import_scene.gltf(filepath=str(file))
root=bpy.data.objects['Documentary Engine']
names=['01 Chassis','02 Research media trays','03 Edit timeline','04 Optical carriage','05 Export platen']
nodes=[bpy.data.objects[n] for n in names]
assert all(n.parent==root and n.children for n in nodes)
for n in nodes:
 initial=[[ob.matrix_world.translation.copy(),ob] for ob in bpy.context.scene.objects if ob.type=='MESH']
 assert initial
 n.location+=Vector((0,0,.2))
 bpy.context.view_layer.update()
 for prev,ob in initial:
  moved=(ob.matrix_world.translation-prev).length
  assert abs(moved-(.2 if ob.parent==n else 0))<1e-5,(n.name,ob.name,moved)
 n.location-=Vector((0,0,.2))
 bpy.context.view_layer.update()
pts=[ob.matrix_world@Vector(v) for ob in bpy.context.scene.objects if ob.type=='MESH' for v in ob.bound_box]
print('Blender axes extent:',*[round(max(p[i] for p in pts)-min(p[i] for p in pts),4) for i in range(3)],'; independent part transforms and glTF import pass.')
