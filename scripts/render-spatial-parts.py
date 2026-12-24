import bpy,sys,math,json,time
from pathlib import Path
from mathutils import Vector
argv=sys.argv[sys.argv.index('--')+1:]
root=Path(argv[0]);out=Path(argv[1]);out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'public/observable/spatial.glb'))
parts=['Body','TopPlate','LensBarrel','LensGlass','ShutterButton','Dial','Viewfinder']
groups={}
for name in parts:
    parent=bpy.data.objects.get(name)
    if parent is None: raise RuntimeError(name)
    groups[name]=[x for x in [parent,*parent.children_recursive] if x.type=='MESH']
print([(k,len(v)) for k,v in groups.items()])
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=96;sc.cycles.use_denoising=False;sc.cycles.adaptive_threshold=.065
sc.cycles.max_bounces=8;sc.cycles.transmission_bounces=6;sc.render.threads_mode='FIXED';sc.render.threads=4
sc.render.resolution_x=720;sc.render.resolution_y=562;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB'
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=-.15
world=bpy.data.worlds.new('Studio');sc.world=world;world.use_nodes=True;bg=world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.10,.15,.22,1);bg.inputs['Strength'].default_value=.35
def area(name,energy,loc,size):
  d=bpy.data.lights.new(name,'AREA');o=bpy.data.objects.new(name,d);sc.collection.objects.link(o);d.energy=energy;d.shape='DISK';d.size=size;o.location=loc;return o
def point(o,t):o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler()
key=area('Large key',8,(0,0,0),.1);fill=area('Cool fill',3,(0,0,0),.1);rim=area('Warm rim',5,(0,0,0),.1);fill.data.color=(.66,.84,1);rim.data.color=(1,.83,.62)
bpy.ops.object.camera_add();cam=bpy.context.object;sc.camera=cam;cam.data.type='ORTHO';cam.data.clip_start=.0001;cam.data.clip_end=10
allmesh=[x for xs in groups.values() for x in xs]
def corners(xs):return [o.matrix_world@Vector(c) for o in xs for c in o.bound_box]
t=time.monotonic();rows=[]
for name,xs in groups.items():
    for x in allmesh:x.hide_render=x not in xs
    pts=corners(xs);lo=Vector(tuple(min(p[i] for p in pts) for i in range(3)));hi=Vector(tuple(max(p[i] for p in pts) for i in range(3)));center=(lo+hi)*.5;diam=(hi-lo).length
    forward=Vector((1.2,-1.8,.88)).normalized()
    cam.location=center+forward*max(diam*3,.07);point(cam,center)
    inv=cam.matrix_world.to_quaternion().inverted();# camera world transform may be stale immediately; update
    bpy.context.view_layer.update();inv=cam.matrix_world.to_quaternion().inverted()
    projected=[inv@(p-center) for p in pts];wide=2*max(abs(p.x) for p in projected);tall=2*max(abs(p.y) for p in projected)
    cam.data.ortho_scale=max(wide,tall*720/562)*1.28
    # Rescale studio geometry and power with object size to preserve lighting.
    scale=max(diam,.008)
    for light,off,power,size in [(key,(-1.4,-1.6,2.1),8.,1.4),(fill,(1.5,-.5,.6),3.,1.5),(rim,(.3,1.5,1.7),6.,1.05)]:
      light.location=center+Vector(off)*scale;point(light,center);light.data.energy=power*(scale/.16)**2;light.data.size=size*scale
    sc.render.filepath=str(out/(name+'.png'));bpy.ops.render.render(write_still=True)
    rows.append({'component':name,'boundsMeters':list(hi-lo),'meshes':len(xs),'orthoScale':cam.data.ortho_scale,'seconds':time.monotonic()-t})
    print('RESULT',rows[-1],flush=True)
(out/'render.json').write_text(json.dumps(rows,indent=2))
