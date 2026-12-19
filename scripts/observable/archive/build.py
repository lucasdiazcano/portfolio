"""Original archive folio artifact; Blender 4.3+: blender -b -t 5 -P build.py."""
import bpy, math
from mathutils import Vector
from pathlib import Path
out=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def m(name,c,metal,r):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF']
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=r
 return m
iron=m('Graphite frame',(.043,.058,.069),.42,.59)
pale=m('Silver etching',(.46,.58,.65),.64,.39)
stone=m('Glass-black slate',(.077,.104,.125),.36,.48)
parchment=m('Blue-grey vellum',(.42,.46,.47),.07,.78)
gold=m('Restrained brass',(.44,.290,.15),.56,.44)
inlay=m('Dark engraved grooves',(.027,.045,.051),.36,.53)
root=bpy.data.objects.new('Archive folio',None);bpy.context.collection.objects.link(root)
def group(name,origin):
 e=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(e);e.parent=root;e.location=origin;return e
bottom=group('01 Binding',(0,0,-.20));slide=group('02 Fold-out plate',(.20,-.23,-.035));top=group('03 Orbital folio',(-.24,.19,.04))
meshes={}
def put(parent,material,v,faces):
 meshes.setdefault((parent.name,material.name),([],[]));vs,fs=meshes[parent.name,material.name];i=len(vs)
 vs.extend(v);fs.extend(tuple(i+a for a in f) for f in faces)
def box(g,m,at,dim,b=.04,yaw=0):
 x,y,z=at;a,c,h=dim[0]/2,dim[1]/2,dim[2]/2
 q=[(-a+b,-c),(a-b,-c),(a,-c+b),(a,c-b),(a-b,c),(-a+b,c),(-a,c-b),(-a,-c+b)]
 if b<=0:q=[(-a,-c),(a,-c),(a,c),(-a,c)]
 v=[(x+p*math.cos(yaw)-r*math.sin(yaw), y+p*math.sin(yaw)+r*math.cos(yaw), z+k*h) for k in (-1,1) for p,r in q]
 n=len(q);fs=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
 put(g,m,v,fs)
def line(g,m,points,w,z=.155):
 v=[];f=[]
 for i,(x,y) in enumerate(points):
  p=Vector(points[max(i-1,0)]);n=Vector(points[min(i+1,len(points)-1)])
  d=(n-p).normalized();side=Vector((-d.y,d.x))*w*.5
  v.extend(((x+side.x,y+side.y,z),(x-side.x,y-side.y,z)))
 for i in range(len(points)-1):f.append((2*i,2*i+1,2*i+3,2*i+2))
 put(g,m,v,f)
def circle(g,m,x,y,r,w,z=.155,n=54,start=0,end=math.tau,ratio=1,rot=0):
 points=[]
 for i in range(n+1):
  a=start+(end-start)*i/n;u=r*math.cos(a);v=r*ratio*math.sin(a)
  points.append((x+u*math.cos(rot)-v*math.sin(rot),y+u*math.sin(rot)+v*math.cos(rot)))
 line(g,m,points,w,z)
# A bound field notebook with captured sheet edges and articulated metal plates.
box(bottom,iron,(0,0,0),(3.36,2.25,.27),.095)
box(bottom,pale,(0,.004,.092),(3.27,2.18,.045),.085)
box(bottom,stone,(0,0,.134),(3.19,2.09,.070),.061)
for j in range(5):box(bottom,parchment,(0,-1.055,.077-j*.022),(3.03,.042,.009),.006)
for y in (-.8,-.31,.31,.8):
 box(bottom,gold,(-1.609,y,.08),(.169,.14,.28),.025)
 box(bottom,iron,(-1.719,y,.08),(.069,.084,.22),.018)
 for x in (-1.4,1.41):
  box(bottom,pale,(x,y,.19),(.067,.066,.026),.009)
box(slide,iron,(0,0,-.001),(3.26,2.09,.093),.070)
box(slide,pale,(0,0,.048),(3.16,1.98,.038),.064)
box(slide,stone,(0,0,.072),(3.09,1.93,.034),.044)
for x in (-1.36,1.36):
 box(slide,gold,(x,0,.105),(.04,1.72,.030),.009)
for i in range(13):
 y=-.85+i*.136
 box(slide,pale,(1.465,y,.11),(.145,.022,.01),.006)
for i in range(6):
 x=-1.19+i*.44
 box(slide,gold,(x,-.878,.110),(.062,.10,.019),.010)
box(top,iron,(0,0,.020),(2.97,1.84,.096),.055)
box(top,pale,(0,0,.077),(2.89,1.77,.035),.054)
box(top,parchment,(0,0,.108),(2.78,1.64,.035),.044)
for x in (-1.46,1.46):
 for y in (-.86,.86):
  box(top,gold,(x,y,.115),(.12,.12,.095),.022)
# Orbital ferrotype engraving: two different reference centers and partial scales.
for y in (-.714,.714):
 line(top,inlay,[(-1.274,y),(1.274,y)],.012)
for x in (-1.274,1.274):
 line(top,inlay,[(x,-.714),(x,.714)],.012)
ox,oy=-.34,0.01
for i,radius in enumerate((.19,.34,.53,.665)):
 circle(top,inlay,ox,oy,radius,.013 if i==2 else .008,z=.1285,ratio=.73,rot=-.27)
for i in range(5):
 circle(top,gold,ox,oy,.674,.017,z=.135,start=.12+i*math.tau/5,end=.47+i*math.tau/5,n=8,ratio=.73,rot=-.27)
for i in range(48):
 a=i*math.tau/48
 x=.68*math.cos(a);y=.68*.79*math.sin(a)
 v=1.08 if i%4==0 else 1.041
 line(top,inlay,[(ox+x,oy+y),(ox+v*x,oy+v*y)],.014 if i%4==0 else .007,z=.13)
line(top,inlay,[(ox-.80,oy),(ox+.8,oy)],.006,z=.131)
line(top,inlay,[(ox,oy-.59),(ox,oy+.59)],.006,z=.132)
circle(top,gold,ox,oy,.09,.039,z=.136,n=28)
for (x,y) in [(-.73,-.23),(-.37,.39),(.11,.104),(.85,.04)]:
 circle(top,inlay,x,y,.044,.026,z=.143,n=16)
 circle(top,gold,x,y,.024,.022,z=.147,n=16)
circle(top,inlay,.85,.04,.29,.019,z=.135,n=44)
for i in range(16):
 a=i*math.tau/16;u,v=math.cos(a),math.sin(a)
 line(top,inlay,[(.85+.31*u,.04+.31*v),(.85+.36*u,.04+.36*v)],.012,z=.13)
for i in range(5):
 box(top,gold,(.68+i*.087,-.435,.132),(.059,.051+(.022*i),.014),.009)
for (g,material),(v,f) in meshes.items():
 me=bpy.data.meshes.new(g+' / '+material);me.from_pydata(v,[],f);me.update()
 ob=bpy.data.objects.new(g+' / '+material,me);bpy.context.collection.objects.link(ob)
 ob.parent=bpy.data.objects[g];me.materials.append(bpy.data.materials[material])
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(out/'archive.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_texcoords=False)
# Final image is a photograph of the same mesh, not a separately generated substitute.
scene=bpy.context.scene
mesh=bpy.data.meshes.new('Background');mesh.from_pydata([(-100,-100,-.337),(100,-100,-.337),(100,100,-.337),(-100,100,-.337)],[],[(0,1,2,3)])
ob=bpy.data.objects.new('Quiet background',mesh);bpy.context.collection.objects.link(ob);mesh.materials.append(m('Studio midnight',(.025,.033,.051),.04,.57))
def area(name,loc,power,color,size):
 data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=size
 ob=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(ob);ob.location=loc;ob.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area('Warm paper key',(-2.2,-3.2,5),500,(1,.89,.75),4.5)
area('Cool rim',(3.2,2.4,4.7),375,(.69,.82,1),4.3)
cam=bpy.data.cameras.new('Folio 3/4');ob=bpy.data.objects.new('Folio 3/4',cam);bpy.context.collection.objects.link(ob)
ob.location=(3.0,-4.5,5.5);ob.rotation_euler=(-ob.location).to_track_quat('-Z','Y').to_euler();cam.type='ORTHO';cam.ortho_scale=4.72;scene.camera=ob
scene.render.engine='CYCLES';scene.cycles.samples=30;scene.cycles.use_denoising=False
scene.render.resolution_percentage=100;scene.render.resolution_x=936;scene.render.resolution_y=760;scene.render.image_settings.file_format='PNG';scene.render.filepath=str(out/'archive.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'archive.blend'));bpy.ops.render.render(write_still=True)
