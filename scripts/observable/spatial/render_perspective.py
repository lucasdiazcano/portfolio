"""Controlled Cycles renders of the exact public camera. Run Blender headless with
--python scripts/observable/spatial/render_perspective.py -- public/observable/spatial.glb scratch/output.
Then rerun PERSPECTIVE_MASK_ONLY=1 and use verify_perspective.py for the native marker-face checks.
"""
import bpy, sys, math, json, hashlib, struct, os
from pathlib import Path
from mathutils import Vector

src, out=map(lambda p:Path(p).resolve(),sys.argv[sys.argv.index('--')+1:])
out.mkdir(parents=True,exist_ok=True)
raw=src.read_bytes(); digest=hashlib.sha256(raw).hexdigest()
assert digest=='6320a555dc3da0b755335d19af9b3d3bf9095f3e52a58afca27d22b2bdef98b1'
doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
material_name='Bead-blasted titanium'
pbr=next(m['pbrMetallicRoughness'] for m in doc['materials'] if m['name']==material_name)
original=float(pbr['roughnessFactor'])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(meshes)==29
v=[o.matrix_world@p.co for o in meshes for p in o.data.vertices]
lo=Vector([min(p[i] for p in v) for i in range(3)])
hi=Vector([max(p[i] for p in v) for i in range(3)])
c=(lo+hi)/2
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.device='CPU'
samples=int(os.environ.get('SPATIAL_LIGHT_SAMPLES','128')); denoise=os.environ.get('SPATIAL_LIGHT_DENOISE','0')=='1'
scene.cycles.samples=samples;scene.cycles.seed=1729;scene.cycles.use_denoising=denoise
if denoise:scene.cycles.denoiser='OPENIMAGEDENOISE'
scene.render.threads_mode='FIXED';scene.render.threads=4
pilot=os.environ.get('PERSPECTIVE_PILOT')=='1'
scene.render.resolution_x=480 if pilot else 960;scene.render.resolution_y=320 if pilot else 640;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.exposure=-.22
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
scene.world=bpy.data.worlds.new('Environment');scene.world.color=(.06,.08,.12)
camD=bpy.data.cameras.new('Witness camera');cam=bpy.data.objects.new('Witness camera',camD);scene.collection.objects.link(cam)
camD.type='PERSP';camD.sensor_fit='HORIZONTAL';camD.sensor_width=36;camD.dof.use_dof=False;camD.clip_start=.001;camD.clip_end=10
n=Vector((.20,-.97,.12)).normalized();q=(-n).to_track_quat('-Z','Y');R=q@Vector((1,0,0));U=q@Vector((0,1,0));cam.rotation_euler=q.to_euler();scene.camera=cam
def lamp(name,offset,power,size,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o)
    place(o,offset);return o
def place(o,offset):
    o.location=c+Vector(offset);o.rotation_euler=(c-o.location).to_track_quat('-Z','Y').to_euler()
key=lamp('Moving key',(0,-.23,.22),10,.095,(.91,.96,1))
lamp('Rim',(.14,.14,.22),7,.13,(1,.82,.62))
lamp('Fill',(.18,-.12,.08),2,.17,(.57,.74,1))
bpy.ops.mesh.primitive_plane_add(size=3,location=(0,0,lo.z-.006))
floor=bpy.context.object
stage=bpy.data.materials.new('Stage');stage.use_nodes=True
p=stage.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.005,.009,.018,1);p.inputs['Roughness'].default_value=.62
floor.data.materials.append(stage)
metal=bpy.data.materials.get(material_name)
rough=metal.node_tree.nodes.get('Principled BSDF').inputs['Roughness']
assert abs(rough.default_value-original)<1e-6
from bpy_extras.object_utils import world_to_camera_view
scene.render.use_motion_blur=False
markers={}
for name,x,y,d,col in [('Near',-.090,-.04,.018,(.55,.22,.045)),('Rear',.136,.05,-.09,(.16,.55,.72)),('Plane',-.103,.045,0.,(.72,.76,.79))]:
 p=c+x*R+y*U+d*n;markers[name]=p
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.006,depth=.001,location=p-.0005*n,rotation=q.to_euler());ob=bpy.context.object;ob.name=name+' 12 mm disc'
 m=bpy.data.materials.new(name+' calibration enamel');m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*col,1);bs.inputs['Metallic'].default_value=.15;bs.inputs['Roughness'].default_value=.30;ob.data.materials.append(m)
 bottom=lo.z-.006;z=p.z-.004
 if z>bottom:
  bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.001,depth=z-bottom,location=(p.x,p.y,(z+bottom)/2));bpy.context.object.data.materials.append(stage)
report=dict(asset_sha256=digest,mesh_count=len(meshes),bounds_m=[list(lo),list(hi)],sensor_mm=36,ref_plane_width_m=.26,
       marker_diameter_m=.012,marker_depth_m={'Near':.018,'Rear':-.09,'Plane':0},width=scene.render.resolution_x,height=scene.render.resolution_y,samples=samples,states={})
W,H=scene.render.resolution_x,scene.render.resolution_y
for f in (24,50,85):
 D=.26*f/36;camD.lens=f;cam.location=c+D*n;bpy.context.view_layer.update()
 def px(v):
  nd=world_to_camera_view(scene,cam,v);return [nd.x*W,(1-nd.y)*H,nd.z]
 ref=[px(c-.13*R),px(c+.13*R)];assert abs(ref[1][0]-ref[0][0]-W)<.002
 marks={name:dict(center=px(p),width=px(p+.006*R)[0]-px(p-.006*R)[0]) for name,p in markers.items()}
 bounds=[px(p) for p in v];report['states'][str(f)]=dict(distanceM=D,mark=marks,subjectBoundsPx=[[min(a[i] for a in bounds),max(a[i] for a in bounds)] for i in range(2)])
 print('PROJECTION',f,report['states'][str(f)],flush=True)
 if os.environ.get('PERSPECTIVE_MASK_ONLY')!='1':
  scene.render.filepath=str(out/f'{f:02d}.png');bpy.ops.render.render(write_still=True)
(out/'projection.json').write_text(json.dumps(report,indent=2))
assert hashlib.sha256(src.read_bytes()).hexdigest()==digest
# Independent visibility ID pass with same geometry/camera, no artistic use.
if not pilot:
 names={'Near 12 mm disc':(1.,0.,0.),'Plane 12 mm disc':(0.,1.,0.),'Rear 12 mm disc':(0.,0.,1.)}
 def flat(name,color):
  m=bpy.data.materials.new(name);m.use_nodes=True;nodes=m.node_tree.nodes;nodes.clear()
  e=nodes.new('ShaderNodeEmission');e.inputs['Color'].default_value=(*color,1);e.inputs['Strength'].default_value=1
  o=nodes.new('ShaderNodeOutputMaterial');m.node_tree.links.new(e.outputs[0],o.inputs['Surface']);return m
 black=flat('ID occluders',(0.,0.,0.))
 colors={k:flat(k+' ID',v) for k,v in names.items()}
 for ob in scene.objects:
  if ob.type=='MESH':
   ob.data.materials.clear();ob.data.materials.append(black)
   if ob.name in colors:
    ob.data.materials.append(colors[ob.name])
    for p in ob.data.polygons:p.material_index=1 if p.normal.z>.99 else 0
 scene.world.color=(0,0,0);scene.view_settings.view_transform='Standard';scene.view_settings.look='None';scene.view_settings.exposure=0.
 scene.cycles.samples=16;scene.cycles.use_denoising=False
 for f in (24,50,85):
  camD.lens=f;cam.location=c+(.26*f/36)*n;bpy.context.view_layer.update()
  scene.render.filepath=str(out/f'{f:02d}-mask.png');bpy.ops.render.render(write_still=True)
