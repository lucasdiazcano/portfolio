"""Fixed-lens light-field pilot derived from render-focus-rack.py. Blender 4.3."""
import bpy,sys,math,time,json,hashlib,os
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
repo=Path(__file__).resolve().parents[1]
root=Path(os.environ.get('LIGHTFIELD_OUTPUT','/tmp/lightfield-focus-pilot')).resolve();root.mkdir(parents=True,exist_ok=True)
source=repo/'public/observable/spatial.glb'
preview='--preview' in sys.argv
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(source))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
bpy.context.view_layer.update()
boxes=[o.matrix_world@Vector(c) for o in meshes for c in o.bound_box]
lo=Vector([min(v[k] for v in boxes) for k in range(3)])
hi=Vector([max(v[k] for v in boxes) for k in range(3)])
print('ASSET BOUNDS',tuple(lo),tuple(hi), flush=True)
# GLTF Y-up maps to Blender Z-up, camera front is at negative world Y.
scene=bpy.context.scene
scene.render.engine='CYCLES'; scene.cycles.device='CPU'; scene.cycles.samples=32 if preview else 112
scene.cycles.use_denoising=False; scene.cycles.seed=2026
scene.cycles.use_animated_seed=False; scene.cycles.adaptive_threshold=0.015
scene.render.threads_mode='FIXED';scene.render.threads=4
scene.render.resolution_x=640 if preview else 1280
scene.render.resolution_y=440 if preview else 880
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
scene.render.film_transparent=False
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-0.75
scene.world.color=(0.035,0.035,0.035)
# studio floor acts as reflected soft-gray environment and subtle contact.
bpy.ops.mesh.primitive_plane_add(size=3.0,location=(0,0,lo.z-.0005))
floor=bpy.context.object;floor.name='Studio sweep'
m=bpy.data.materials.new('Neutral charcoal studio');m.diffuse_color=(0.025,0.035,0.051,1);m.use_nodes=True
bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(0.025,0.035,0.051,1);bs.inputs['Roughness'].default_value=.38
floor.data.materials.append(m)
def look(o,p): o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,loc,target,power,size,color,sy=None):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=color
    if sy:
        d.shape='RECTANGLE';d.size=size;d.size_y=sy
    else:d.shape='DISK';d.size=size
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=loc;look(o,target)
area('Key / large warm softbox',(-.20,-.29,.32),(0,-.015,0),9,.30,(1,.91,.82),.19)
area('Cool edge strip',(.20,.13,.22),(0,-.02,.012),8,.12,(.75,.86,1),.30)
area('White side strip',(.25,-.18,.075),(0,-.02,.001),5,.075,(.90,.96,1),.20)
area('Front soft fill',(-.10,-.34,.10),(0,-.025,.01),2,.27,(1,.96,.92))
camdata=bpy.data.cameras.new('72mm macro optical witness');camdata.lens=72;camdata.sensor_width=36
cam=bpy.data.objects.new('Fixed camera',camdata);scene.collection.objects.link(cam)
cam.location=(.175,-.320,.145);target=(.004,-.020,.010);look(cam,target);scene.camera=cam
camdata.clip_start=.005;camdata.clip_end=10
camdata.dof.aperture_fstop=2.8;camdata.dof.aperture_blades=9
camdata.dof.aperture_ratio=1.0
bpy.context.view_layer.update()
axis=cam.rotation_euler.to_matrix()@Vector((0,0,-1))
# Choose fixed visible detail regions on the sharp composition preview; raycast
# each center onto the actual public mesh, then derive exact axial focus planes.
frame=camdata.view_frame(scene=scene)
xmin=min(v.x for v in frame);xmax=max(v.x for v in frame)
ymin=min(v.y for v in frame);ymax=max(v.y for v in frame)
z0=frame[0].z
pts={}; hit_objects={}
for k,(u,v) in {'lens':(214/640,204/440),'grip':(470/640,350/440),'dial':(212/640,56/440)}.items():
    ray_local=Vector((xmin+u*(xmax-xmin),ymax-v*(ymax-ymin),z0)).normalized()
    ray_world=cam.rotation_euler.to_matrix()@ray_local
    hit,loc,normal,index,obj,mat=scene.ray_cast(bpy.context.evaluated_depsgraph_get(),cam.location,ray_world)
    if not hit or obj not in meshes: raise RuntimeError(f"Focus sample {k} misses asset: {obj}")
    pts[k]=loc;hit_objects[k]=obj.name
metadata={'asset_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'asset_mesh_count':len(meshes),'bounds_m':[list(lo),list(hi)],'lens_mm':camdata.lens,'sensor_mm':camdata.sensor_width,'f_stop':camdata.dof.aperture_fstop,'camera':list(cam.location),'target':target,'axis':list(axis),'resolution':[scene.render.resolution_x,scene.render.resolution_y],'samples':scene.cycles.samples,'seed':scene.cycles.seed,'render_threads':4,'focus':{},'renders':{}}
for k,p in pts.items():
    v=world_to_camera_view(scene,cam,p)
    metadata['focus'][k]={'object':hit_objects[k],'point_m':list(p),'distance_m':float((p-cam.location).dot(axis)),'projected_pixel':[v.x*scene.render.resolution_x,(1-v.y)*scene.render.resolution_y]}
print('FOCUS',json.dumps(metadata['focus']),flush=True)

# This pilot uses true scene-linear pupil radiance and a circular (not nine-bladed) reference aperture.
import numpy as np
W=int(os.environ.get('LIGHTFIELD_WIDTH','320')); H=W*11//16
N=int(os.environ.get('LIGHTFIELD_VIEWS','16')); spp=int(os.environ.get('LIGHTFIELD_SPP','24')); ref_spp=int(os.environ.get('LIGHTFIELD_REF_SPP','192'))
if W not in (320,352,384,480) or N not in (8,16,24,32,36) or not (8<=spp<=128 and 32<=ref_spp<=512):raise ValueError('bounded pilot')
# 10% overscan, even extents, preserving exact retained pixel scale
pad_x=W//20;pad_y=H//20; WP=W+2*pad_x;HP=H+2*pad_y
F0=metadata['focus']['grip']['distance_m']; radius=.072/(2*2.8); orig=cam.location.copy(); rot=cam.rotation_euler.to_matrix()
right=rot@Vector((1,0,0));up=rot@Vector((0,1,0));forward=rot@Vector((0,0,-1))
scene.render.image_settings.file_format='OPEN_EXR';scene.render.image_settings.color_mode='RGB';scene.render.image_settings.color_depth='32';scene.render.image_settings.exr_codec='ZIP'
scene.cycles.use_adaptive_sampling=False;scene.cycles.use_denoising=False;scene.cycles.sample_clamp_direct=0;scene.cycles.sample_clamp_indirect=0;scene.render.use_persistent_data=True
scene.render.threads=2;scene.cycles.sampling_pattern='TABULATED_SOBOL';camdata.sensor_fit='HORIZONTAL'
camdata.dof.aperture_blades=0;camdata.dof.aperture_ratio=1;camdata.dof.aperture_rotation=0
camdata.dof.use_dof=False;scene.render.resolution_x=W;scene.render.resolution_y=H
# Verify near-center and off-center reference-plane projection for actual Blender frustum.
probes=[orig+F0*forward+u*right+v*up for u,v in [(0,0),(.018,-.009),(-.023,.017)]]
central=[world_to_camera_view(scene,cam,point) for point in probes]
central_px=[(p.x*W,(1-p.y)*H) for p in central]
probes_other=[(z,orig+z*forward+.012*right-.008*up) for z in (.330,.365,.400)]
central_other=[(z,p,v.x*W,(1-v.y)*H) for z,p in probes_other for v in [world_to_camera_view(scene,cam,p)]]
manifest=dict(asset_sha256=metadata['asset_sha256'],base=metadata,retained=[W,H],overscan=[WP,HP],pad=[pad_x,pad_y],reference_focus_m=F0,pupil_radius_m=radius,source_lens_mm=72,sensor_width_mm=36,rays=[],reference={},samples=spp,reference_samples=ref_spp)
# Stratified radial samples and opposing angular partners, equal-area weights.
offsets=[]
half=N//2;gold=math.pi*(3-math.sqrt(5))
for i in range(half):
    r=radius*math.sqrt((i+.5)/half);a=i*gold
    x=r*math.cos(a);y=r*math.sin(a)
    offsets.extend([(x,y),(-x,-y)])
def shot(name,w,h,seed,samples):
    scene.cycles.seed=seed;scene.cycles.samples=samples;scene.render.filepath=str(root/(name+'.exr'))
    t=time.perf_counter();status=bpy.ops.render.render(write_still=True)
    if status!={'FINISHED'}:raise RuntimeError(status)
    img=bpy.data.images.load(scene.render.filepath,check_existing=False);pix=np.empty(len(img.pixels),np.float32);img.pixels.foreach_get(pix)
    assert pix.size==w*h*4,(pix.size,img.size[:]);a=pix.reshape(h,w,4)[::-1,:,:3].copy();assert np.isfinite(a).all() and a.min()>=0
    np.save(root/(name+'.npy'),a);bpy.data.images.remove(img)
    print('ACTUAL',name,'seconds',time.perf_counter()-t,'range',float(a.min()),float(a.max()),flush=True)
    return {'name':name,'samples':samples,'seed':seed,'sha256':hashlib.sha256((root/(name+'.npy')).read_bytes()).hexdigest()}
for i,(dx,dy) in enumerate(offsets):
    scene.render.resolution_x=WP;scene.render.resolution_y=HP
    camdata.lens=72*W/WP
    cam.location=orig+dx*right+dy*up
    camdata.shift_x=-camdata.lens/36*dx/F0;camdata.shift_y=-camdata.lens/36*dy/F0
    camdata.dof.use_dof=False;bpy.context.view_layer.update()
    actual=[world_to_camera_view(scene,cam,point) for point in probes]
    errors=[math.hypot(p.x*WP-pad_x-u,(1-p.y)*HP-pad_y-v) for p,(u,v) in zip(actual,central_px)]
    print('PUPIL',i,dx,dy,'max projection error px',max(errors),flush=True)
    assert max(errors)<.002,(i,errors)
    K=W*72/36
    other_errors=[]
    for z,p,u,v in central_other:
        q=world_to_camera_view(scene,cam,p);ex=K*dx*(1/F0-1/z);ey=-K*dy*(1/F0-1/z)
        other_errors.append(math.hypot(q.x*WP-pad_x-u-ex,(1-q.y)*HP-pad_y-v-ey))
    assert max(other_errors)<.002,(i,other_errors)
    name=f'pupil-{i:02}'
    record=shot(name,WP,HP,2026+i*101,spp);record.update(dx_m=dx,dy_m=dy,shift=[camdata.shift_x,camdata.shift_y],projection_error_px=max(errors),other_depth_projection_error_px=max(other_errors))
    manifest['rays'].append(record);(root/'lightfield.json').write_text(json.dumps(manifest,indent=2))
# Independent native circular-lens held-outs at actual physical depths, fixed full aperture.
cam.location=orig;camdata.lens=72;camdata.shift_x=camdata.shift_y=0;scene.render.resolution_x=W;scene.render.resolution_y=H
camdata.dof.aperture_fstop=2.8;camdata.dof.use_dof=True
holdouts={k:metadata['focus'][k]['distance_m'] for k in ('lens','grip','dial')} if os.environ.get('LIGHTFIELD_HOLDOUTS','named')=='named' else {'near':.330,'mid':.365,'far':.400}
for k,F in holdouts.items():
    camdata.dof.focus_distance=F;bpy.context.view_layer.update();name='native-'+k
    record=shot(name,W,H,8009+len(manifest['reference'])*137,ref_spp);record['focus_distance_m']=camdata.dof.focus_distance;manifest['reference'][k]=record;(root/'lightfield.json').write_text(json.dumps(manifest,indent=2))
