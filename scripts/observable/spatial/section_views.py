"""Orthographic locators rendered from the exact public GLB."""
import bpy,sys,json
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
src,out=map(Path,sys.argv[sys.argv.index('--')+1:]);out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False);bpy.ops.import_scene.gltf(filepath=str(src.resolve()))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
pts=[o.matrix_world@v.co for o in meshes for v in o.data.vertices];lo=Vector([min(v[i] for v in pts) for i in range(3)]);hi=Vector([max(v[i] for v in pts) for i in range(3)]);center=(lo+hi)/2
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=60;s.cycles.use_denoising=False;s.cycles.seed=21;s.render.resolution_x=720;s.render.resolution_y=480;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.world.color=(.08,.10,.14);s.view_settings.view_transform='AgX'
camD=bpy.data.cameras.new('camera');cam=bpy.data.objects.new('camera',camD);s.collection.objects.link(cam);camD.type='ORTHO';camD.ortho_scale=.182;s.camera=cam
for name,off,power,size,color in [('key',(-.18,-.2,.25),9,.15,(.9,.97,1)),('rim',(.15,.13,.2),9,.12,(1,.8,.56)),('fill',(.15,-.1,.05),3,.11,(.5,.75,1))]:
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.size=size;d.color=color;o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=center+Vector(off);o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
floor=bpy.data.materials.new('Stage');floor.use_nodes=True;bs=floor.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.008,.015,.028,1);bs.inputs['Roughness'].default_value=.34
bpy.ops.mesh.primitive_plane_add(size=3,location=(0,0,lo.z-.015));bpy.context.object.data.materials.append(floor)
def project(v):
 pt=world_to_camera_view(s,cam,v);return [float(pt.x),float(1-pt.y)]
locators={}
for name,offset,axes in [('front',(0,-.35,0),[('x',0,1),('y',2,1)]),('side',(.35,0,0),[('z',1,-1)])]:
 cam.location=center+Vector(offset);cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();bpy.context.view_layer.update()
 for label,i,sign in axes:
  a=center.copy();b=center.copy();a[i]=lo[i] if sign==1 else hi[i];b[i]=hi[i] if sign==1 else lo[i]
  locators[label]={'view':name,'min':project(a),'max':project(b),'worldMm':[float(a[i]*1000*sign),float(b[i]*1000*sign)]}
 s.render.filepath=str((out/(name+'.png')).resolve());bpy.ops.render.render(write_still=True)
(out/'locators.json').write_text(json.dumps(locators,indent=2))
