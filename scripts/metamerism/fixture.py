"""Original portfolio-only studio fixture, RGB approximation of spectral color integration."""
import bpy,sys,math,json,time
from mathutils import Vector
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
colors=json.load(open(args[0] if args else 'render-colors.json'))
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=128;s.cycles.use_denoising=False;s.cycles.max_bounces=6;s.render.threads_mode='FIXED';s.render.threads=4
s.render.resolution_x=900;s.render.resolution_y=540;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-1.05
def mat(name,color,rough=.35,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['IOR'].default_value=1.5;return m
def cube(name,loc,dims,material,bevel=.2):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dims;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material)
 if bevel:
  mod=o.modifiers.new('Beveled rim','BEVEL');mod.width=bevel;mod.segments=5;mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
base=mat('Graphite worktop',(.035,.043,.055),.68,.08);stand=mat('Slate ceramic backing',(.028,.034,.047),.52,.10)
mA=mat('Synthetic spectrum A RGB',(.45,.45,.45),.31);mB=mat('Synthetic spectrum B RGB',(.45,.45,.45),.31)
# Same microstructure parameters and material roughness on both tiles, not measured glaze.
for m in (mA,mB):
 n=m.node_tree.nodes;links=m.node_tree.links;p=n.get('Principled BSDF')
 tex=n.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=65.;tex.inputs['Detail'].default_value=3.;tex.inputs['Roughness'].default_value=.68
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.15;bump.inputs['Distance'].default_value=.032;links.new(tex.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs['Normal'],p.inputs['Normal'])
 rough=n.new('ShaderNodeMapRange');rough.inputs['From Min'].default_value=0;rough.inputs['From Max'].default_value=1;rough.inputs['To Min'].default_value=.27;rough.inputs['To Max'].default_value=.36;links.new(tex.outputs['Fac'],rough.inputs['Value']);links.new(rough.outputs['Result'],p.inputs['Roughness'])
 # generated coords same resolution/shape for both sample objects.
# scene cm, tile dimensions70×60×7mm.
cube('Worktop',(0,0,-.3),(40,32,.5),base,.15)
for x,m,name in [(-4.2,mA,'A'),(4.2,mB,'B')]:
 cube('Ceramic lower substrate '+name,(x,0,.26),(7.45,6.45,.54),stand,.20)
 cube('Glazed test plaque '+name,(x,0,.56),(7.0,6.0,.58),m,.28)
 # tiny edge slot in mounting stand, not on color measurement face.
 tag=mat('Engraved dark tag '+name,(.07,.09,.11),.47,.5);cube('Sample label mount '+name,(x,-3.65,.09),(1.70,.64,.18),tag,.05)
 # physical brass marking (A/B), embossed not overlay. 
 bpy.ops.object.text_add(location=(x,-3.65,.20),rotation=(0,0,0));o=bpy.context.object;o.name='Identifier '+name;o.data.body=name;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=.35;o.data.extrude=.008;o.data.materials.append(mat('Light metallic letter '+name,(.62,.51,.31),.34,.55))
s.world.use_nodes=True;s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.20,.23,.27,1);s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.34
def area(name,l,target,pow,size,col=(1.,1.,1.)):
 d=bpy.data.lights.new(name,'AREA');d.energy=pow;d.shape='RECTANGLE';d.size=size[0];d.size_y=size[1];d.color=col;o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=l;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
# Camera symmetric across A/B; same neutral lights in both renders (adapted color preview).
area('Main rectangular softbox',(0,-8,14),(0,0,0),6800,(17,11));area('Symmetric rim strip',(0,8,9),(0,0,.3),2500,(17,3))
area('Left fill',(-12,0,8),(0,0,0),900,(5,7));area('Right fill',(12,0,8),(0,0,0),900,(5,7))
cam=bpy.data.cameras.new('Studio orthographic');o=bpy.data.objects.new('Studio camera',cam);s.collection.objects.link(o);s.camera=o;o.location=(0,-15.5,17.5);o.rotation_euler=(Vector((0,0,.3))-o.location).to_track_quat('-Z','Y').to_euler();cam.type='ORTHO';cam.ortho_scale=19.9
out=Path.cwd(); b=mA.node_tree.nodes.get('Principled BSDF');c=mB.node_tree.nodes.get('Principled BSDF')
for mode in ['daylight','tungsten']:
 a,z=colors[mode]
 b.inputs['Base Color'].default_value=(*a,1);c.inputs['Base Color'].default_value=(*z,1)
 s.render.filepath=str(out/f'{mode}.png');t=time.perf_counter();bpy.ops.render.render(write_still=True);print('WALL',mode,time.perf_counter()-t,flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'metamer-fixture.blend'))
