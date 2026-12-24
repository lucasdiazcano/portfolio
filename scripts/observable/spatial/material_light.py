"""Controlled Cycles renders of the exact public camera. Run Blender headless with
--python scripts/observable/spatial/material_light.py -- public/observable/spatial.glb scratch/output.
Then use pack_material_light.py to calculate shell ROI metrics and publish WebP.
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
scene.render.resolution_x=720;scene.render.resolution_y=540;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.exposure=-.22
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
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
def shot(name):
    scene.render.filepath=str(out/(name+'.png'));bpy.ops.render.render(write_still=True)
# Light positions measured about the viewing azimuth, at fixed distance/elevation.
phi=math.atan2(-.31,.24)
directions=[('left',-55),('center',0),('right',55)]
finishes=[('original',original),('matte',.78)]
if os.environ.get('SPATIAL_LIGHT_PREVIEW')=='1':
    place(key,(.23*math.cos(phi),.23*math.sin(phi),.22));shot('preview');sys.exit(0)
for finish,value in finishes:
    rough.default_value=value
    for direction,angle in directions:
        theta=phi+math.radians(angle);place(key,(.23*math.cos(theta),.23*math.sin(theta),.22))
        shot(f'{finish}-{direction}')
# Visibility mask: white emission only on target material, black emission everywhere else.
# Rendering exact same scene/camera so occlusion and antialiased boundaries are preserved.
for material in bpy.data.materials:
    if not material.use_nodes:continue
    nodes=material.node_tree.nodes;nodes.clear()
    emission=nodes.new('ShaderNodeEmission');emission.inputs[0].default_value=(1,1,1,1) if material==metal else (0,0,0,1)
    emission.inputs[1].default_value=1
    output=nodes.new('ShaderNodeOutputMaterial');material.node_tree.links.new(emission.outputs[0],output.inputs['Surface'])
# Emissive white could indirectly light geometry, but every other material is pure black emission.
scene.world.color=(0,0,0);scene.view_settings.view_transform='Standard';scene.view_settings.look='None';scene.view_settings.exposure=0
scene.cycles.samples=16;scene.cycles.use_denoising=False;shot('mask')
assert hashlib.sha256(src.read_bytes()).hexdigest()==digest
(out/'source.json').write_text(json.dumps(dict(sourceSha256=digest,material=material_name,metallic=float(pbr['metallicFactor']),baseColor=pbr['baseColorFactor'],finishes=dict(finishes),directions=dict(directions),keyPowerW=10,keyDiameterM=.095,keyDistanceM=math.hypot(.23,.22),engine='Blender '+bpy.app.version_string+' / Cycles CPU',samples=samples,denoised=denoise,viewTransform='AgX',exposureEV=-.22,threads=4,width=720,height=540),indent=2))
