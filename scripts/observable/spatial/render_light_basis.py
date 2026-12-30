"""Controlled Cycles renders of the exact public camera. Run Blender headless with
--python scripts/observable/spatial/render_light_basis.py -- public/observable/spatial.glb scratch/output.
Then use pack_light_mix.py to pack linear bases and independent comparisons.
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
samples=int(os.environ.get('SPATIAL_LIGHT_SAMPLES','128')); denoise=False
scene.cycles.samples=samples;scene.cycles.seed=1729;scene.cycles.use_denoising=denoise
scene.render.threads_mode='FIXED';scene.render.threads=4
scene.render.resolution_x=480;scene.render.resolution_y=360;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.exposure=-.22
scene.render.image_settings.file_format='OPEN_EXR';scene.render.image_settings.color_mode='RGB';scene.render.image_settings.color_depth='32';scene.render.image_settings.exr_codec='ZIP'
scene.world=bpy.data.worlds.new('Environment');scene.world.color=(.06,.08,.12)
camD=bpy.data.cameras.new('Witness camera');cam=bpy.data.objects.new('Witness camera',camD);scene.collection.objects.link(cam)
camD.type='ORTHO';camD.ortho_scale=.200
cam.location=c+Vector((.24,-.31,.19));cam.rotation_euler=(c-cam.location).to_track_quat('-Z','Y').to_euler();scene.camera=cam
def lamp(name,offset,power,size,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o)
    place(o,offset);return o
def place(o,offset):
    o.location=c+Vector(offset);o.rotation_euler=(c-o.location).to_track_quat('-Z','Y').to_euler()
key=lamp('Moving key',(0,-.23,.22),10,.095,(.91,.96,1))
rim=lamp('Rim',(.14,.14,.22),7,.13,(1,.82,.62))
fill=lamp('Fill',(.18,-.12,.08),2,.17,(.57,.74,1))
bpy.ops.mesh.primitive_plane_add(size=3,location=(0,0,lo.z-.006))
floor=bpy.context.object
stage=bpy.data.materials.new('Stage');stage.use_nodes=True
p=stage.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.005,.009,.018,1);p.inputs['Roughness'].default_value=.62
floor.data.materials.append(stage)
metal=bpy.data.materials.get(material_name)
rough=metal.node_tree.nodes.get('Principled BSDF').inputs['Roughness']
assert abs(rough.default_value-original)<1e-6

# Disjoint sources: unchanged fixed radiance, left and right key contributions.
# All renders use identical geometry, materials, exposure and camera.
import numpy as np
from time import perf_counter
scene.cycles.use_adaptive_sampling=False
scene.cycles.sample_clamp_direct=0.0; scene.cycles.sample_clamp_indirect=0.0
scene.render.use_persistent_data=True
phi=math.atan2(-.31,.24)
place(key,(.23*math.cos(phi+math.radians(-55)),.23*math.sin(phi+math.radians(-55)),.22))
right=lamp('Right key',(.23*math.cos(phi+math.radians(55)),.23*math.sin(phi+math.radians(55)),.22),10,.095,(.91,.96,1))
times={}
def shot(name,base,L,R,seed):
    scene.world.color=(.06,.08,.12) if base else (0,0,0)
    rim.data.energy=7 if base else 0
    fill.data.energy=2 if base else 0
    key.data.energy=10*L
    right.data.energy=10*R
    scene.cycles.seed=seed
    scene.render.filepath=str(out/(name+'.exr'))
    t=perf_counter();bpy.ops.render.render(write_still=True);times[name]=perf_counter()-t
    img=bpy.data.images.load(scene.render.filepath,check_existing=False)
    pix=np.empty(len(img.pixels),np.float32);img.pixels.foreach_get(pix)
    assert pix.size==480*360*4,(pix.size,img.size[:])
    arr=pix.reshape(360,480,4)[::-1,:,:3].copy()
    np.save(out/(name+'.npy'),arr)
    bpy.data.images.remove(img)
    print('RENDERED',name,times[name],arr.min(),arr.max(),flush=True)
shot('base',True,0,0,1729)
shot('left',False,1,0,1729)
shot('right',False,0,1,1729)
shot('direct25',True,.25,.75,28439)
shot('direct75',True,.75,.25,28439)
assert hashlib.sha256(src.read_bytes()).hexdigest()==digest
(out/'source.json').write_text(json.dumps(dict(sourceSha256=digest,width=480,height=360,samples=samples,denoised=denoise,camera="same fixed orthographic view as material bench",keyAngles=[-55,55],keyEnergyW=10,sceneLinear=True,clampDirect=scene.cycles.sample_clamp_direct,clampIndirect=scene.cycles.sample_clamp_indirect,baseLights="world/rim/fill",timeSeconds=times),indent=2))
