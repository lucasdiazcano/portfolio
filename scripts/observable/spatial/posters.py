"""Render actual published GLB in four inspection modes. Blender CPU, no private inputs."""
import bpy, sys, math
from pathlib import Path
from mathutils import Vector
argv=sys.argv[sys.argv.index('--')+1:]
src,out=map(Path,argv);src=src.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=True)
def material(name,c,metal=.0,rough=.4,em=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*c,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
    b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=em;return m
def line_mesh(name,edges,r,mat):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=0
    for a,b in edges:
        sp=cu.splines.new('POLY');sp.points.add(1);sp.points[0].co=(*a,1);sp.points[1].co=(*b,1)
    obj=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(obj);obj.data.materials.append(mat);return obj
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(src));meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
all_pts=[ob.matrix_world@v.co for ob in meshes for v in ob.data.vertices];lo=Vector([min(v[i] for v in all_pts) for i in range(3)]);hi=Vector([max(v[i] for v in all_pts) for i in range(3)]);center=(lo+hi)/2
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=80;scene.cycles.use_denoising=False
scene.render.resolution_x=640;scene.render.resolution_y=640;scene.render.resolution_percentage=100;scene.view_settings.view_transform='AgX'
scene.world.color=(.08,.10,.14);scene.render.image_settings.file_format='PNG'
camD=bpy.data.cameras.new('camera');cam=bpy.data.objects.new('camera',camD);scene.collection.objects.link(cam);cam.location=center+Vector((.24,-.31,.19));cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();camD.type='ORTHO';camD.ortho_scale=.235;scene.camera=cam
for name,off,power,size,color in [('key',(-.18,-.2,.25),9,.15,(.9,.97,1)),('rim',(.15,.13,.2),9,.12,(1,.8,.56)),('fill',(.15,-.1,.05),3,.11,(.5,.75,1))]:
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.size=size;d.color=color;o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=center+Vector(off);o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=3,location=(0,0,lo.z-.012));floor=bpy.context.object;floor.data.materials.append(material('stage',(.004,.008,.017),.12,.5))
wire=material('cyan wire',(.055,.45,.75),.1,.35,.5);gold=material('bounds',(.8,.48,.12),.1,.35,.6)
groups=[o for o in bpy.context.scene.objects if o.type=='EMPTY' and o.name in ['Body','TopPlate','LensBarrel','LensGlass','ShutterButton','Dial','Viewfinder']]
bases={o.name:o.matrix_world.copy() for o in groups}
def shot(mode):
    scene.render.filepath=str(out/f'{mode}.png');bpy.ops.render.render(write_still=True)
shot('material')
# Render actual triangulated edges as an emissive wire mask over the solid.
wire.use_nodes=True;nodes=wire.node_tree.nodes;nodes.clear();links=wire.node_tree.links
outnode=nodes.new('ShaderNodeOutputMaterial');mix=nodes.new('ShaderNodeMixShader')
base=nodes.new('ShaderNodeBsdfDiffuse');base.inputs[0].default_value=(.007,.016,.028,1)
em=nodes.new('ShaderNodeEmission');em.inputs[0].default_value=(.06,.55,.9,1);em.inputs[1].default_value=.8
wf=nodes.new('ShaderNodeWireframe');wf.use_pixel_size=True;wf.inputs[0].default_value=.7
for src,dst in [(wf.outputs[0],mix.inputs[0]),(base.outputs[0],mix.inputs[1]),(em.outputs[0],mix.inputs[2]),(mix.outputs[0],outnode.inputs[0])]:links.new(src,dst)
scene.view_layers[0].material_override=wire;shot('topology');scene.view_layers[0].material_override=None
offsets={'Body':(0,.018,0),'TopPlate':(0,0,.033),'LensBarrel':(0,-.045,0),'LensGlass':(0,-.088,0),'ShutterButton':(.024,0,.06),'Dial':(-.023,0,.06),'Viewfinder':(.006,.024,.055)}
for ob in groups:
    mw=bases[ob.name].copy();mw.translation+=Vector(offsets[ob.name]);ob.matrix_world=mw
camD.ortho_scale=.32;shot('components')
for ob in groups:ob.matrix_world=bases[ob.name]
camD.ortho_scale=.255
corners=[Vector((x,y,z)) for x in [lo.x,hi.x] for y in [lo.y,hi.y] for z in [lo.z,hi.z]]
edgePairs=[(corners[i],corners[j]) for i in range(8) for j in range(i+1,8) if (i^j) in [1,2,4]]
bounds=line_mesh('exact metric bounds',edgePairs,.00035,gold);shot('bounds')
