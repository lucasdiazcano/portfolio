"""Original procedural optical instrument. Blender 4.3: blender -b -t 3 --python build_observatory.py -- OUTPUT."""
import bpy
import math as m
from mathutils import Vector
from pathlib import Path
import sys

out=Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
TAU=2*m.pi
def group(name):
 o=bpy.data.objects.new(name,None);sc.collection.objects.link(o);return o
root=group("Observatory");solid=group("Solid");solid.parent=root
trace=group("Computational");trace.parent=root
layout=group("Mount");layout.parent=solid

def mat(name,rgb,metal=0,rough=.4,emit=0,coat=0):
 o=bpy.data.materials.new(name);o.diffuse_color=(*rgb,1);o.use_nodes=True
 p=o.node_tree.nodes.get("Principled BSDF")
 p.inputs["Base Color"].default_value=(*rgb,1)
 p.inputs["Metallic"].default_value=metal;p.inputs["Roughness"].default_value=rough
 p.inputs["Coat Weight"].default_value=coat
 p.inputs["Emission Color"].default_value=(*rgb,1);p.inputs["Emission Strength"].default_value=emit
 return o
black=mat("Obsidian ceramic",(.027,.037,.059),.45,.29,coat=.22)
navy=mat("Blue steel",(.065,.083,.123),.67,.3)
sil=mat("Pale ceramic",(.72,.74,.77),.21,.26,coat=.12)
silver=mat("Brushed aerospace aluminum",(.36,.44,.54),.69,.27)
bronze=mat("Worn champagne",(.39,.232,.095),.61,.29)
glass=mat("Dense midnight optic",(.012,.023,.061),.38,.092,coat=.41)
iris=mat("Sapphire lamella",(.047,.076,.15),.63,.25)
ice=mat("Cold emission",(.145,.54,.98),.06,.27,emit=1.45)
faint=mat("Orbit filament",(.12,.33,.78),.22,.46,emit=.80)
white=mat("Tracing white",(.57,.72,.98),.11,.32,emit=.75)
gold=mat("Warm measurement pin",(.83,.45,.137),.4,.24,emit=.26)
def mesh(name,verts,faces,material,parent=solid,sm=False):
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
 o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);o.parent=parent
 o.data.materials.append(material)
 if sm:
  for p in o.data.polygons:p.use_smooth=True
 return o
def bevel(o,width=.035,seg=2):
 b=o.modifiers.new("Manufactured edge", "BEVEL");b.width=width;b.segments=seg
 n=o.modifiers.new("Weighted part normals","WEIGHTED_NORMAL");n.keep_sharp=True
 return o
def radial(name, profile, material, segments=72, p=(0,0,0), a=0, span=TAU, parent=solid):
 # Cross-section listed (radius, axis), front of aperture is negative local Y.
 complete=abs(span-TAU)<1e-8
 K=len(profile); N=segments if complete else segments+1
 v=[]
 for j in range(N):
  th=a+span*j/segments
  for r,y in profile:v.append((p[0]+r*m.cos(th),p[1]+y,p[2]+r*m.sin(th)))
 f=[]
 for j in range(segments):
  q=((j+1)%N)*K; k=j*K
  for i in range(K):
   n=(i+1)%K;f.append((k+i,k+n,q+n,q+i))
 if not complete:
  f+=[tuple(reversed(tuple(range(K)))),tuple((N-1)*K+i for i in range(K))]
 return mesh(name,v,f,material,parent,True)
def ring(name,r,w,y,h,material,segments=72,edge=.016,parent=solid):
 ri,ro=r-w/2,r+w/2;y1,y2=y-h/2,y+h/2;e=min(edge,w/3,h/3)
 return radial(name,[(ri+e,y1),(ro-e,y1),(ro,y1+e),(ro,y2-e),(ro-e,y2),
                     (ri+e,y2),(ri,y2-e),(ri,y1+e)],material,segments=segments,parent=parent)
def tube(name,pts,w,material,parent=solid):
 c=bpy.data.curves.new(name,"CURVE");c.dimensions="3D";c.resolution_u=1;c.bevel_depth=w;c.bevel_resolution=1
 q=c.splines.new("POLY");q.points.add(len(pts)-1)
 for dst,v in zip(q.points,pts):dst.co=(*v,1)
 o=bpy.data.objects.new(name,c);sc.collection.objects.link(o);o.parent=parent;o.data.materials.append(material)
 return o
def arc(name,r,y,a,b,w,material,parent=solid,n=46,center=(0,0,0)):
 return tube(name,[(center[0]+r*m.cos(a+(b-a)*i/n),y+center[1],center[2]+r*m.sin(a+(b-a)*i/n))
                   for i in range(n+1)],w,material,parent)
def box(name,loc,size,material,parent=solid,edge=.018):
 bpy.ops.mesh.primitive_cube_add(size=1)
 o=bpy.context.object;o.name=name;o.parent=parent;o.location=loc;o.scale=size;o.data.materials.append(material)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return bevel(o,edge,2) if edge else o
def ball(name,loc,r,material,parent=trace):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r)
 o=bpy.context.object;o.name=name;o.parent=parent;o.location=loc;o.data.materials.append(material)
 return o
def radial_oval(name,th,r,y,w,material,parent=solid):
 o=box(name,(r*m.cos(th),y,r*m.sin(th)),(w,.022,.022),material,parent,0)
 o.rotation_euler.y=-th
 return o

# Offset pedestal and a tapered asymmetric support, as if removable on a lab rail.
base=box("Granite instrument shoe",(.03,.06,-1.44),(1.69,.95,.18),black,layout,.088)
base.rotation_euler.z=-.10
insert=box("Ceramic interface",(.19,.06,-1.333),(1.28,.74,.075),silver,layout,.032)
insert.rotation_euler.z=-.10
tube("Pedestal luminous groove",[(-.61,-.355,-1.424),(-.48,-.443,-1.424),(.41,-.443,-1.424),(.53,-.39,-1.424)],.010,ice,layout)
for x in (-.45,.44):
 for y in (-.23,.28):ball("Deck fastener",(x,y,-1.281),.033,bronze,layout)
for side in (-1,1):
 v=[]
 profile=[((side*.43,.12,-1.34),(.17,.235)),((side*.72,.12,-.97),(.16,.22)),((side*1.04,.13,-.47),(.16,.21)),((side*1.37,.06,-.15),(.18,.19))]
 for ((x,y,z),(w,d)) in profile:
  for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)]:v.append((x+w*dx,y+d*dy,z))
 f=[(3,2,1,0)];
 for i in range(3):
  for j in range(4):
   k=(j+1)%4;f.append((4*i+j,4*i+k,4*(i+1)+k,4*(i+1)+j))
 f.append((12,13,14,15))
 bevel(mesh("Articulated ceramic yoke",v,f,sil,layout),.050,3)
 tube("Yoke inlaid slit",[(side*.57,-.119,-1.20),(side*.76,-.105,-.91),
                           (side*1.03,-.081,-.48)],.010,navy,layout)

# Main optical housing encloses successive interrupted band and high-precision rings.
radial("Main machined optical shell",[(.93,-.344),(1.19,-.344),(1.265,-.249),(1.285,-.163),
                                       (1.278,.17),(1.21,.28),(1.12,.325),(.93,.325)],black,72)
ring("Pearl accent face",1.187,.156,-.353,.082,sil,72,.021)
ring("Hard inner aluminum",1.088,.052,-.408,.053,silver,72)
ring("Recessed graphite ring",1.014,.125,-.365,.091,navy,72)
ring("Front lens clamp",.947,.074,-.325,.067,bronze,72)
ring("Back silver indexing band",1.234,.047,.161,.072,silver,72,.01)
ring("Core sides band",1.28,.025,-.023,.101,navy,80,.01)
# Broad outer ceramic partial shell creates a non-uniform silhouette.
for a,b in [(.36,2.24),(2.43,4.09),(4.52,5.58),(5.76,6.43)]:
 radial("Ceramic edge armor",[(1.235,-.237),(1.288,-.237),(1.345,-.174),(1.345,.092),
  (1.317,.145),(1.258,.145),(1.238,.101)],sil,25,a=a,span=b-a)
for a,b in [(.53,1.11),(1.32,1.67),(4.47,5.18),(5.45,5.75)]:
 arc("Inset optical status ring",1.179,-.401,a,b,.012,ice,n=28)
arc("Precision trim",1.263,-.2,-.56,1.72,.012,bronze)
for j in range(40):
 th=j*TAU/40
 radial_oval("Engraved calibration tick",th,1.111,-.393,.027 if j%5 else .040,black if j%5 else bronze)
# Four iris asymmetry panels and stylized physically sampled curvature lens.
for r,y,c in [(.899,-.292,navy),(.855,-.235,silver),(.806,-.207,glass)]:
 ring("Stepped aperture",r,.042,y,.053,c,80,.01)
profile=[(.008,-.216),(.1,-.213),(.21,-.206),(.32,-.197),(.43,-.184),(.515,-.159),(.60,-.129),
         (.632,-.11),(.642,-.083),(.642,-.045),(.61,-.038),(.008,-.036)]
radial("Convex sapphire lens",profile,glass,72)
for j in range(10):
 a=TAU*j/10
 v=[]
 for r,offset,y in [(.645,-.08,-.104),(.812,-.055,-.166),(.879,.05,-.211),
                      (.85,.50,-.211),(.747,.54,-.158),(.654,.35,-.107)]:
  th=a+offset;v.append((r*m.cos(th),y,r*m.sin(th)))
 v+= [(x,y+.023,z) for x,y,z in v]
 bevel(mesh("Lamella shutter",v,[(0,1,2,3,4,5),(11,10,9,8,7,6)]+[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)],
            iris),.011,2)
for a,b in [(-.25,.34),(1.43,1.96),(3.68,4.36)]:
 arc("Layered surface glint",.535,-.167,a,b,.008,faint,n=22)
# Small restrained core and calibration nodes.
for r,y,material in [(.20,-.222,iris),(.102,-.235,silver),(.064,-.249,black)]:
 ring("Core iris ring",r,.023,y,.036,material,48,.007)
ball("Live optical center",(.0,-.268,.0),.020,ice,solid)

# External axial accessory housings, notes and torx-like bolts, readable in side silhouette.
for sign in (-1,1):
 o=box("Side gimbal node",(sign*1.276,.112,-.11),(.30,.62,.47),navy,solid,.084)
 o.rotation_euler.y=sign*-.20
 for y in (-.113,.035,.213):
  tube("Gimbal light seam",[(sign*1.42,y,-.236),(sign*1.45,y,-.09),(sign*1.406,y,.061)],.012,silver)
 tube("Optic data exit",[(sign*1.24,.285,-.405),(sign*1.36,.372,-.56),(sign*1.03,.37,-.83),
    (sign*.68,.31,-1.17),(sign*.45,.181,-1.316)],.035,black)
for j in range(8):
 th=j*TAU/8+.18
 ball("Bushed face fastener",(1.237*m.cos(th),-.363,1.237*m.sin(th)),.028,bronze,solid)

# Intentionally optional rendered information layer, an original local perception diagram.
# Ring survey marks sit far enough apart to read without obscuring the actual optics.
for a,b,r,y,w in [(-.06,1.39,1.60,-.28,.009),(1.65,3.20,1.60,-.28,.010),(3.53,5.0,1.60,-.28,.009),
                  (2.17,3.50,1.43,-.47,.009),(-.68,.45,1.45,-.64,.008),(4.73,5.57,1.66,-.23,.008)]:
 arc("Arc of sampled evidence",r,y,a,b,w,ice if a in (1.65,-.68) else faint,trace,n=27)
for j in range(19):
 t=j/18
 th=2.01*t-.4
 r=1.602+.20*t
 radial_oval("Trace meter mark",th,r,-.294,.032 if j%4==0 else .017,white if j%4==0 else faint,trace)
# Off-center scatter model: graph pinned points on observed curves, without fictitious facial geometry.
pts=[(-1.82,-.64,.87),(-1.53,-.79,1.08),(-1.27,-.85,1.23),(-.89,-.88,1.37),(-.54,-.75,1.60),
     (-1.72,-.82,.43),(-1.33,-1.04,.47),(-1.10,-1.36,.17),(-.80,-1.51,.03),(-.40,-1.67,-.01),
     (-1.43,-.74,-.57),(-1.18,-.81,-.72)]
for j,p in enumerate(pts):
 ball("Graph node",p,.025 if j in (0,4,6,8,10) else .016,white if j%3 else ice,trace)
for a,b in [(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(8,9),(5,10),(10,11),(2,6),(3,7)]:
 tube("Signal linkage",[pts[a],pts[b]],.006,faint,trace)
for j in range(3):
 x=.50+.21*j; z=-1.35-.05*j
 tube("Signal endpoint",[(x,-1.28,z),(x+.18,-1.28,z),(x+.265,-1.24,z+.074)],.007,faint,trace)

# Camera framing is documented in renderer/browser spaces. No lighting or camera is in exported model.
# Export selecting only root hierarchy; glTF is Y-up: (x,y,z) Blender -> (x,z,-y).
# Join static meshes by material and visible layer to minimize draw calls.
# Retained nodes for toggles: Solid and Computational.
batches={}
for o in list(sc.objects):
 if o.type not in {"MESH", "CURVE"}:continue
 batch=trace if o.parent==trace else solid
 batches.setdefault((batch,o.data.materials[0].name),[]).append(o)
for (batch,name),objects in batches.items():
 bpy.ops.object.select_all(action="DESELECT")
 for o in objects:o.select_set(True)
 bpy.context.view_layer.objects.active=objects[0]
 bpy.ops.object.convert(target="MESH")
 if len(bpy.context.selected_objects)>1:bpy.ops.object.join()
 o=bpy.context.object;o.name=f"{batch.name} · {name}"
 # Join retains active world transform; reparent while preserving that transform.
 old=o.matrix_world.copy();o.parent=batch;o.matrix_world=old
bpy.data.objects.remove(layout,do_unlink=True)
for o in sc.objects:o.select_set(True)
bpy.context.view_layer.objects.active=root
export_path=out/"perception-observatory.glb"
bpy.ops.export_scene.gltf(filepath=str(export_path),export_format="GLB",use_selection=True,
   export_apply=True,export_yup=True,export_texcoords=False,export_normals=True)
for o in sc.objects:o.select_set(False)

def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat("-Z","Y").to_euler()
def area(name,p,target,power,size,size_y,color):
 d=bpy.data.lights.new(name,"AREA");d.energy=power;d.shape="RECTANGLE";d.size=size;d.size_y=size_y;d.color=color
 o=bpy.data.objects.new(name,d);sc.collection.objects.link(o);o.location=p;aim(o,target)
area("Softbox from above",(-3.0,-4.5,4.6),(0,0,0),340,5.0,3.8,(.90,.94,1))
area("Silver side", (5.4,-1.7,2.2), (0,0,0),380,6.0,1.7,(.67,.81,1))
area("Rim from behind",(.5,2.7,3.4),(0,0,0),470,3.5,1.2,(.80,.86,1))
area("Small warm fill",(-2.4,-2.8,-2.4), (0,0,0),58,2.0,1.1,(1,.68,.43))
area("Bounced under-fill",(2.3,-.4,-3.2),(0,0,0),67,4.5,2.0,(.52,.67,1))
world=bpy.data.worlds.new("Ambient studio");sc.world=world;world.use_nodes=True
world.node_tree.nodes["Background"].inputs[0].default_value=(.23,.29,.39,1)
world.node_tree.nodes["Background"].inputs[1].default_value=.38
camera=bpy.data.cameras.new("Hero camera");cam=bpy.data.objects.new("Hero camera",camera)
sc.collection.objects.link(cam);sc.camera=cam
cam.location=(3.10,-7.30,2.75);target=(0,-.035,-.00);aim(cam,target)
camera.lens=59
sc.render.engine="CYCLES";sc.cycles.device="CPU";sc.cycles.samples=55;sc.cycles.use_adaptive_sampling=True
sc.cycles.use_denoising=False;sc.cycles.adaptive_min_samples=8;sc.cycles.adaptive_threshold=.04
sc.cycles.max_bounces=4;sc.cycles.diffuse_bounces=1;sc.cycles.glossy_bounces=3
sc.render.threads_mode="FIXED";sc.render.threads=3
sc.render.film_transparent=True
sc.view_settings.view_transform="AgX";sc.view_settings.look="AgX - Medium High Contrast";sc.view_settings.exposure=.22
sc.render.resolution_x=sc.render.resolution_y=1120
sc.render.image_settings.file_format="PNG";sc.render.image_settings.color_mode="RGBA";sc.render.image_settings.compression=20
sc.render.filepath=str(out/"perception-observatory.png")
bpy.ops.render.render(write_still=True)
