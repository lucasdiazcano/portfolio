"""Fixed-lens depth-of-field study using the existing public camera GLB. Blender 4.3."""
import bpy,sys,math,time,json,hashlib,os
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
repo=Path(__file__).resolve().parents[1]
root=Path(os.environ.get('FOCUS_RACK_OUTPUT','/tmp/focus-rack-render')).resolve();root.mkdir(parents=True,exist_ok=True)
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
variants=['no-dof'] if preview else ['no-dof','lens','grip','dial']
for k in variants:
    camdata.dof.use_dof=(k!='no-dof')
    camdata.dof.focus_distance=metadata['focus'].get(k,{'distance_m':.34})['distance_m']
    scene.render.filepath=str(root/(('preview-' if preview else '')+k+'.png'))
    start=time.perf_counter();bpy.ops.render.render(write_still=True)
    metadata['renders'][k]={'seconds':time.perf_counter()-start,'focus_distance_m':camdata.dof.focus_distance,'use_dof':camdata.dof.use_dof}
    (root/('preview-metadata.json' if preview else 'metadata.json')).write_text(json.dumps(metadata,indent=2))
