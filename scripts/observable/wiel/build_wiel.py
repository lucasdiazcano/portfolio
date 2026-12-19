"""Reproduce: blender -b -t 3 --factory-startup --python build_wiel.py -- output_directory"""
import bpy, math, sys, pathlib
from mathutils import Vector
from collections import defaultdict
from math import sin,cos
dst=pathlib.Path(sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '.').resolve()
dst.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,c,metal=0,rough=.42,glow=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;n=m.node_tree.nodes.get('Principled BSDF')
 for k,v in {'Base Color':(*c,1),'Metallic':metal,'Roughness':rough,'Emission Color':(*c,1),'Emission Strength':glow}.items():n.inputs[k].default_value=v
 return m
body=mat('Carbon blue',(.045,.070,.102),.65,.31)
trim=mat('Anodized steel',(.099,.159,.216),.63,.33)
corner=mat('Edge anodize',(.17,.24,.31),.69,.32)
dark=mat('Recess black',(.014,.024,.039),.18,.5)
screen=mat('Polarized glass',(.018,.054,.084),.35,.34)
black=mat('Damped feet',(.02,.027,.037))
gold=mat('Champagne titanium',(.63,.44,.24),.65,.35,.13)
ice=mat('Live signal',(.15,.55,.83),.30,.34,.68)
white=mat('Etched ivory',(.70,.78,.83),.17,.52,.26)
quiet=mat('Screen grid',(.037,.124,.179),.25,.55,.12)
root=bpy.data.objects.new('WIEL_SIGNAL_TERMINAL',None);bpy.context.collection.objects.link(root)
groups={}
for name in ('Chassis','Signal','Review','Simulated_Order','Details'):
 p=bpy.data.objects.new(name,None);p.parent=root;bpy.context.collection.objects.link(p);groups[name]=p
def add(o,m,group):
 o.data.materials.append(m);o.parent=groups[group];return o
def wedge(name,x0,x1,y0,y1,zbottom,front,back,m,g='Chassis',bev=.035,clip=.11,c=.0):
 pts=[(x0+clip,y0),(x1-clip,y0),(x1,y0+clip),(x1,y1-clip),(x1-clip,y1),(x0+clip,y1),(x0,y1-clip),(x0,y0+clip)]
 verts=[(x,y,zbottom) for x,y in pts]+[(x+c,y,front+(back-front)*(y-y0)/(y1-y0)) for x,y in pts]
 faces=[tuple(range(7,-1,-1)),tuple(range(8,16))]+[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);add(o,m,g)
 if bev:
  b=o.modifiers.new('Machined edges','BEVEL');b.width=bev;b.segments=2
  w=o.modifiers.new('Face normals','WEIGHTED_NORMAL');w.keep_sharp=True
 return o
def slab(name,x0,x1,y0,y1,m,g,d=.0,h=.045,clip=.075,bev=.018):
 f=z(y0)+d;b=z(y1)+d
 return wedge(name,x0,x1,y0,y1,f-h,f,b,m,g,bev,clip)
def line(name,pts,r,m,g):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=1;cu.bevel_resolution=1;cu.bevel_depth=r
 spl=cu.splines.new('POLY');spl.points.add(len(pts)-1)
 for p,pos in zip(spl.points,pts):p.co=(*pos,1)
 ob=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(ob);add(ob,m,g)
def top_line(name,xy,r,m,g,offset=.06):
 line(name,[(x,y,z(y)+offset) for x,y in xy],r,m,g)
def lettering(txt,x,y,size,m,g,off=.08,angle=None):
 cu=bpy.data.curves.new('Lettering','FONT');cu.body=txt;cu.size=size;cu.resolution_u=3;cu.extrude=.000
 ob=bpy.data.objects.new(txt,cu);bpy.context.collection.objects.link(ob);add(ob,m,g)
 ob.location=(x,y,z(y)+off);ob.rotation_euler.x=math.atan(slope) if angle is None else angle
 return ob
def screw(x,y):
 bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=.038,depth=.029,location=(x,y,z(y)+.028),rotation=(math.atan(slope),0,0))
 add(bpy.context.object,corner,'Details').name='Captured fastener'
 top_line('Fastener slot',[(x-.021,y),(x+.021,y)],.0045,dark,'Details',.047)
slope=.31
def z(y): return .81+slope*y
wedge('Dock isolator',-2.02,2.02,-1.1,1.28,.095,.276,.276,dark,clip=.20)
wedge('Foundation',-2.24,2.24,-1.21,1.34,.215,.385,.385,trim,clip=.205,bev=.053)
wedge('Chamfered instrument body',-2.18,2.18,-1.19,1.29,.348,z(-1.19),z(1.29),body,clip=.19,bev=.05)
wedge('Rear shadow band',-2.06,2.06,1.232,1.37,.302,1.047,1.09,dark,clip=.03,bev=.013)
for sign in (-1,1):
 x0,x1=sorted((sign*1.83,sign*2.02))
 slab('Wing rail',x0,x1,-1.045,1.07,trim,'Chassis',.048,clip=.063)
 for i in range(15):
  y=-.88+i*.123
  top_line('Rail milled slot',[(x0+.025,y),(x1-.025,y)],.009,dark,'Details',.051)
 for y in (-1.02,1.02):screw(sign*2.08,y)
# Screen assemblies with recessed layers and delineated physical signal path.
slab('Display perimeter',-1.76,1.77,-.32,1.11,corner,'Signal',.035,clip=.11)
slab('Polarizer gasket',-1.70,1.71,-.263,1.055,dark,'Signal',.047)
slab('Signal glass',-1.657,1.667,-.209,1.008,screen,'Signal',.06)
lettering('W I E L  /  SIGNAL',-1.535,.855,.128,white,'Signal')
lettering('SYNTHETIC INPUT',.60,.88,.072,ice,'Signal')
top_line('Header divider',[(-1.55,.80),(1.56,.80)],.006,quiet,'Signal',.074)
for i in range(7):
 y=.05+i*.111
 top_line('Grid latitude',[(-1.54,y),(1.56,y)],.004,quiet,'Signal',.074)
for i in range(18):
 x=-1.54+i*.182
 top_line('Grid longitude',[(x,.047),(x,.721)],.0038,quiet,'Signal',.074)
# Non-financial stylized waveform plus translucent-style offset channels.
pts=[]
for i in range(91):
 x=-1.49+i*3.01/90
 env=.57+.43*sin(i*.10+1.7)**2
 y=.38+env*(.16*sin(i*.237)+.048*sin(i*.81)+.018*sin(1.7*i))
 pts.append((x,y))
top_line('Primary waveform',pts,.013,ice,'Signal',.093)
top_line('Reference trace',[(x,.194+(y-.38)*.31) for x,y in pts],.006,white,'Signal',.087)
for i,(x,y) in enumerate(pts[4::12]):
 top_line('Selected signal guides',[(x,.04),(x,y)],.005,gold,'Signal',.089)
 top_line('Sampling ticks',[(x,-.02),(x,-.058)],.009,ice if i%2 else gold,'Signal',.09)
lettering('01  /  INPUT',-1.51,-.138,.073,white,'Signal')
lettering('WINDOW  /  PREVIEW',.49,-.138,.073,ice,'Signal')
# tactile three-stage deck, with native geometric panel and track.
for x0,x1,title,sub,g,accent in [
 (-1.74,-.64,'01  CAPTURE','SIGNAL','Signal',ice),(-.57,.53,'02  REVIEW','CHECK','Review',ice),(.60,1.76,'03  SIMULATE','NO LIVE ORDER','Simulated_Order',gold)]:
 slab('Instrument deck',x0,x1,-1.04,-.40,dark,g,.04,clip=.078)
 slab('Recess well',x0+.045,x1-.046,-.989,-.46,trim,g,.055,clip=.059)
 slab('Key face',x0+.073,x1-.073,-.956,-.497,body,g,.084,clip=.046)
 top_line('Status illumination',[(x0+.106,-.548),(x1-.111,-.548)],.014,accent,g,.097)
 lettering(title,x0+.114,-.741,.091,white,g,.105)
 lettering(sub,x0+.114,-.894,.067,accent,g,.105)
 for i in range(3):
  x=x1-.31+i*.064
  top_line('Key stipple',[(x,-.892),(x+.018,-.892)],.009,accent if i==0 else corner,g,.102)
# Surface with profile slots and a narrow recessed front caption.
wedge('Vertical face black surround',-1.64,1.64,-1.227,-1.185,.293,.392,.410,dark,clip=.043,bev=.009)
top_line('Route connector copper',[(-1.17,-.367),(-.027,-.367),(1.19,-.367)],.011,gold,'Details',.033)
for x in (-1.17,-.027,1.19):
 top_line('Node tick',[(x,-.414),(x,-.315)],.012,gold,'Details',.033)
for sign in (-1,1):
 for idx in range(5):
  x=sign*(1.8+idx*.068)
  line('Front port ventilation',[(x,-1.226,.295),(x,-1.226,.356)],.010,black,'Details')
for idx in range(4):
 x=-.38+idx*.086
 line('Front light status',[(x,-1.231,.354),(x+.04,-1.231,.354)],.009,gold if idx==3 else ice,'Details')
for x in (-1.77,1.77):
 for y in (-.89,.92):
  wedge('Elastomer foot',x-.24,x+.24,y-.19,y+.19,0,.17,.17,black,clip=.07,bev=.036)
# Bake shape modifiers and merge per material within each runtime-selectable group.
for g,parent in groups.items():
 bins=defaultdict(list)
 for ob in list(parent.children):
  if ob.type in ('FONT','CURVE'):
   bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
   bpy.ops.object.convert(target='MESH')
   ob=bpy.context.object
  if not ob.data.vertices:
   bpy.data.objects.remove(ob,do_unlink=True);continue
  bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
  for mod in list(ob.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
  bins[ob.data.materials[0].name].append(ob)
 for material,objects in bins.items():
  bpy.ops.object.select_all(action='DESELECT')
  for ob in objects:ob.select_set(True)
  bpy.context.view_layer.objects.active=objects[0]
  if len(objects)>1:bpy.ops.object.join()
  ob=bpy.context.object;ob.name=f'{g} / {material}'
for ob in bpy.context.scene.objects: ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(dst/'wiel-terminal.glb'),export_format='GLB',use_selection=True,export_animations=False,export_cameras=False,export_lights=False)
counts={k:[len(p.children),sum(len(x.data.polygons) for x in p.children)] for k,p in groups.items()}
print('WIEL GROUP COUNTS',counts,flush=True)
# Same object as in GLB, with studio light and transparent render; no extra geometry.
def look(obj,point):obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(name,loc,power,size,col,target=(0,0,.4)):
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=col
 ob=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(ob);ob.location=loc;look(ob,target)
light('Diffused ceiling',(-2,-4,6),730,5.0,(.72,.86,1))
light('Cold rim',(3,4,4),950,3,(.56,.77,1))
light('Champagne strip',(5,-3,3),400,2.4,(1,.81,.62))
light('Soft side',(-5,1,2),245,3,(.73,.86,1))
cam=bpy.data.cameras.new('Fallback lens');cam.type='ORTHO';cam.ortho_scale=5.95
ob=bpy.data.objects.new('Fallback three-quarter',cam);bpy.context.collection.objects.link(ob);ob.location=(4.4,-6.7,5.9);look(ob,(0,.06,.53))
scene=bpy.context.scene;scene.camera=ob;scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=False
scene.world.color=(.20,.20,.20);scene.render.film_transparent=True;scene.render.resolution_x=1024;scene.render.resolution_y=768;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.filepath=str(dst/'wiel-terminal.png');bpy.ops.render.render(write_still=True)
