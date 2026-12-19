"""Original Documentary Engine cutaway, Blender 4.3+. Run: blender -b -t 4 -P build.py."""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector
OUT=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,col,metal=.32,rough=.43,glow=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*col,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if glow:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=glow
 return m
carbon=mat('Ceramic midnight',(0.022,.043,.072),.42,.44)
dark=mat('Glass metal',(0.009,.027,.048),.65,.19)
case=mat('Slate anodized',(0.078,.137,.21),.53,.37)
edge=mat('Satin aluminum',(0.28,.41,.54),.65,.33)
rivet=mat('Frosted screws',(.48,.64,.71),.50,.41)
ice=mat('Ice signal',(.28,.75,.98),.16,.35,.45)
warm=mat('Copper witness',(.82,.287,.095),.37,.36,.22)
glass=mat('Blue optical surface',(.038,.154,.266),.57,.15)
paper=mat('Research film',(.54,.682,.74),.25,.55)
plate=mat('Oxide screen',(.02,.058,.095),.34,.22)
def group(name,origin=(0,0,0),parent=None):
 e=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(e);e.location=origin;e.parent=parent;return e
root=group('Documentary Engine'); objset={}
def finish(o,m,g,bevel=0):
 o.data.materials.append(m)
 if bevel:
  v=o.modifiers.new('Milled edges','BEVEL');v.width=bevel;v.segments=1
  bpy.ops.object.modifier_apply(modifier=v.name)
  v=o.modifiers.new('Weighted corners','WEIGHTED_NORMAL');v.keep_sharp=True;v.weight=35
  bpy.ops.object.modifier_apply(modifier=v.name)
 o.parent=g;objset.setdefault((g.name,m.name),[]).append(o);return o
def box(g,loc,dim,m,rad=.018,rot=None):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.dimensions=dim
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if rot:o.rotation_euler=rot
 return finish(o,m,g,rad if min(dim) > .085 else 0)
def cyl(g,loc,r,depth,m,ax='Z',v=24,bev=.009):
 bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=depth,location=loc);o=bpy.context.object
 if ax=='Y':o.rotation_euler.x=math.pi/2
 if ax=='X':o.rotation_euler.y=math.pi/2
 return finish(o,m,g,bev)
def ring(g,loc,r,w,m,v=48,s=8,ax='Y'):
 bpy.ops.mesh.primitive_torus_add(major_segments=v,minor_segments=s,major_radius=r,minor_radius=w,location=loc)
 o=bpy.context.object
 if ax=='Y':o.rotation_euler.x=math.pi/2
 return finish(o,m,g)
def rod(g,a,b,width,m):
 v=Vector(b)-Vector(a);o=box(g,(Vector(a)+Vector(b))/2,(width,width,v.length),m,.004)
 o.rotation_mode='QUATERNION';o.rotation_quaternion=v.to_track_quat('Z','Y');return o

shell=group('01 Chassis',parent=root)
box(shell,(0,0,-.43),(3.59,1.94,.24),carbon,.115)
box(shell,(0,0,-.284),(3.54,1.89,.092),edge,.05)
box(shell,(0,0,-.206),(3.51,1.82,.12),case,.045)
box(shell,(0,0,-.126),(3.30,1.69,.045),plate,.015)
# Reference aluminum accessory rails, recessed ventilation and hard copper fasteners.
for sy in (-1,1):
 box(shell,(0,sy*.93,-.232),(3.24,.054,.155),carbon,.021)
 box(shell,(0,sy*.98,-.34),(3.02,.052,.064),dark,.014)
 for i in range(19):
  x=-1.47+i*.16;box(shell,(x,sy*.961,-.225),(.063,.018,.033),edge if i in (0,18) else dark,.006)
 for sx in (-1,1):
  box(shell,(sx*1.54,sy*.73,-.53),(.29,.24,.13),dark,.05)
  cyl(shell,(sx*1.61,sy*.79,-.095),.048,.033,rivet,v=10)
  box(shell,(sx*1.61,sy*.79,-.073),(.052,.014,.009),dark,.002)
for x in (-1.75,1.75):
 for y in (-.7, .64):
  box(shell,(x,y,-.19),(.13,.29,.22),case,.041)
  box(shell,(x,y,-.067),(.099,.21,.025),ice if y>0 else warm,.008)
for i in range(4):
 box(shell,(-.41+i*.08,-1.005,-.34),(.049,.015,.023),warm if i==0 else ice,.005)
# Deliberate tripod of protective bracing around the lower enclosure.
for side in (-1,1):
 rod(shell,(side*1.75,-.69,-.21),(side*1.75,.43,-.22),.046,edge)
 rod(shell,(side*1.73,.45,-.20),(side*1.57,.75,-.034),.042,edge)

trays=group('02 Research media trays',(-1.15,.147,-.023),root)
box(trays,(0,0,-.027),(1.0,1.35,.077),dark,.037)
box(trays,(0,.51,.036),(1.04,.26,.093),case,.045)
# Search folders have angled tabs and meaningful notch marks.
for i in range(4):
 y=-.45+i*.253; lift=i*.034
 box(trays,(-.014,y,lift),(.92,.219,.043),edge,.023)
 box(trays,(-.02,y,lift+.028),(.78,.166,.023),paper if i<2 else glass,.013)
 box(trays,(-.41,y,lift+.035),(.11,.17,.025),warm if i==0 else ice,.010)
 for b in range(5):
  box(trays,(.11+b*.043,y+.03,lift+.043),(.022,.076,.009),dark,.004)
 box(trays,(.365,y,lift+.063),(.19,.157,.03),carbon,.011)
for s in (-1,1):
 box(trays,(s*.492,.03,.024),(.044,1.24,.101),case,.015)
 for y in (-.48,.44):cyl(trays,(s*.49,y,.082),.031,.024,rivet,v=8)

timeline=group('03 Edit timeline',(.19,-.156,-.054),root)
box(timeline,(0,0,.018),(1.38,1.39,.083),carbon,.042)
for i in range(7):
 y=-.56+i*.159
 box(timeline,(0,y,.079),(1.27,.117,.029),case,.009)
 box(timeline,(-.562,y,.103),(.119,.096,.024),edge,.010)
 box(timeline,(-.564,y,.116),(.054,.040,.010),ice if i in (1,4,6) else warm,.004)
 for j,l in enumerate((.15,.267,.397)):
  # Vary the timeline intervals across tracks, keeping air between clips.
  start=(-.43,-.23,.075)[j]+.018*math.sin(i*2+j)
  box(timeline,(start+l/2,y,.110),(l,.079,.025),(ice,glass,edge,warm,plate,glass,case)[i],.009)
  for k in range(2):
   box(timeline,(start+.026+.057*k,y-.017,.127),(.027,.012,.010),dark,.003)
box(timeline,(.47,-.055,.171),(.023,1.219,.024),ice,.004)
box(timeline,(.47,.55,.208),(.101,.13,.056),ice,.019)
for i in range(5):box(timeline,(-.43+i*.22,.598,.089),(.073,.093,.034),edge,.009)
# Fine support hinges, physically modeled with differing pivots.
for x in (-.52,.51):cyl(timeline,(x,.659,.078),.071,.17,edge,'X',12)

optical=group('04 Optical carriage',(.20,.447,.257),root)
box(optical,(0,.096,-.101),(1.32,.47,.286),dark,.072)
box(optical,(0,.16,.08),(1.51,.47,.45),carbon,.072)
box(optical,(0,.16,.316),(1.26,.40,.105),case,.054)
box(optical,(.032,.153,.382),(1.06,.29,.048),edge,.024)
for i in range(14):
 box(optical,(-.43+i*.067,.171,.41),(.036,.21,.019),carbon,.006)
for x in (-.664,.664):
 box(optical,(x,.155,.184),(.137,.54,.31),edge,.057)
 box(optical,(x,-.13,.184),(.073,.055,.197),warm,.025)
# Front barrel ring, twelve ribs, aperture blades and curved glass.
cyl(optical,(0,-.197,.173),.392,.37,dark,'Y',36)
cyl(optical,(0,-.369,.173),.405,.121,case,'Y',40)
cyl(optical,(0,-.431,.173),.353,.056,edge,'Y',40)
cyl(optical,(0,-.469,.173),.315,.061,dark,'Y',40)
ring(optical,(0,-.504,.173),.314,.019,ice)
for i in range(12):
 a=2*math.pi*i/12;box(optical,(.382*math.cos(a),-.414,.173+.382*math.sin(a)),(.045,.136,.080),edge,.010,(0,1.57-a,0))
for i in range(7):
 a=2*math.pi*i/7
 box(optical,(.169*math.cos(a),-.505,.173+.169*math.sin(a)),(.152,.022,.107),case,.014,(0,.3-a,0))
cyl(optical,(0,-.524,.173),.126,.103,glass,'Y',32)
ring(optical,(0,-.572,.173),.105,.007,edge,v=32)
ring(optical,(0,-.573,.173),.071,.006,warm,v=28)
for x in (-.509,.509):
 cyl(optical,(x,-.258,.276),.055,.075,edge,'Y',10)
 box(optical,(x,-.265,.049),(.132,.183,.14),case,.039)

export=group('05 Export platen',(1.215,.13,-.019),root)
box(export,(0,0,-.015),(.79,1.38,.121),dark,.04)
box(export,(0,0,.056),(.72,1.31,.048),case,.024)
for x in (-.336,.336):
 box(export,(x,0,.089),(.043,1.23,.073),edge,.013)
box(export,(0,.364,.113),(.584,.35,.065),plate,.026)
for j in range(5):
 for i in range(4):
  cx=(i-1.5)*.123;cy=.434-j*.05
  box(export,(cx,cy,.15),(.094,.021,.012),ice if (i+j)%3 else warm,.004)
box(export,(0,-.217,.114),(.551,.57,.043),glass,.021)
box(export,(0,-.217,.150),(.405,.404,.031),plate,.022)
for a in [(-.155,-.39),(.155,-.39),(-.155,-.045),(.155,-.045)]:
 x,y=a
 box(export,(x,y,.178),(.096,.018,.011),ice,.004)
 box(export,(x,y,.179),(.018,.071,.011),ice,.004)
for i in range(4):box(export,(-.2+i*.133,-.54,.128),(.098,.091,.040),warm if i==2 else edge,.011)
# Sculpted side handle/frame.
for y in (-.43,.43):
 rod(export,(.35,y,.04),(.46,y,.09),.063,carbon)
rod(export,(.46,-.43,.09),(.46,.43,.09),.075,case)

for (g,m),items in objset.items():
 if not items:continue
 bpy.ops.object.select_all(action='DESELECT')
 first=items[0]
 for ob in items:ob.select_set(True)
 bpy.context.view_layer.objects.active=first
 if len(items)>1:
  bpy.ops.object.join()
 first.name=g+' · '+m
# One draw group per material per articulated module. Select hierarchy only for export.
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'documentary-engine.glb'),export_format='GLB',
 use_selection=True,export_animations=False,export_yup=True,export_texcoords=False)
# Exact machine, photographed against a dark studio cyclorama.
floor=group('Preview floor')
floor_m=mat('Subdued background',(.018,.028,.049),.03,.54)
box(floor,(0,0,-.633),(200,200,.10),floor_m,.012)
world=bpy.context.scene.world;world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.058,.088,.147,1)
world.node_tree.nodes.get('Background').inputs[1].default_value=.48
def light(name,p,watts,col,size,target):
 l=bpy.data.lights.new(name,'AREA');l.energy=watts;l.color=col;l.shape='DISK';l.size=size
 o=bpy.data.objects.new(name,l);bpy.context.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
light('Soft ice key',(-2.9,-4.9,6.5),950,(.76,.88,1),5.0,(.25,0,0))
light('Ice separation',(1.2,3.4,3.4),320,(.48,.68,1),2,(0,0,0))
light('Copper reflection',(4,-1.8,1.6),155,(1,.72,.54),3,(.2,.2,.25))
cam=bpy.data.cameras.new('Three quarter');o=bpy.data.objects.new('Three quarter',cam);bpy.context.collection.objects.link(o)
o.location=(4.10,-6.1,4.8);o.rotation_euler=(Vector((-.02,0,-.019))-o.location).to_track_quat('-Z','Y').to_euler();cam.type='ORTHO';cam.ortho_scale=4.8
scene=bpy.context.scene;scene.camera=o;scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_denoising=False
scene.render.resolution_x=1024;scene.render.resolution_y=864;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'render.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'documentary-engine.blend'))
bpy.ops.render.render(write_still=True)
