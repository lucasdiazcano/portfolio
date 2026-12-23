"""Original seven-assembly camera specimen. Millimetres internally, glTF metres on export.
No photographs, trademarks, private assets or external textures."""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(n,c,m=0,r=.4,coat=0):
    o=bpy.data.materials.new(n);o.use_nodes=True;b=o.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Metallic'].default_value=m;b.inputs['Roughness'].default_value=r;b.inputs['Coat Weight'].default_value=coat;return o
silver=mat('Bead-blasted titanium',(.35,.39,.43),.83,.29);black=mat('Black anodised aluminium',(.026,.033,.042),.78,.29);rubber=mat('Elastomer',(.019,.023,.027),0,.67);chrome=mat('Polished machined lip',(.55,.59,.63),.94,.17);amber=mat('Warm witness marker',(.78,.32,.065),.45,.26);white=mat('Ivory engraving',(.75,.78,.72),.15,.54);blue=mat('AR blue coating',(.013,.052,.095),.75,.12,.5);teal=mat('Inner optical coating',(.021,.16,.18),.7,.13,.6);dark=mat('Optical recess',(.004,.006,.01),.3,.25)
groups={}
def group(name):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);groups[name]=[];return o
G={n:group(n) for n in ['Body','TopPlate','LensBarrel','LensGlass','ShutterButton','Dial','Viewfinder']}
def setup(g,name,material,bevel=0,segments=3,smooth=False):
    o=bpy.context.object;o.name=name;o.data.materials.append(material);o.parent=G[g];groups[g].append(o)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        m=o.modifiers.new('Machined edge','BEVEL');m.width=bevel;m.segments=segments
        bpy.ops.object.modifier_apply(modifier=m.name)
        m=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');m.keep_sharp=True;bpy.ops.object.modifier_apply(modifier=m.name)
    if smooth:
        for p in o.data.polygons:p.use_smooth=True
    return o
def box(g,n,loc,dim,m,bevel=.5,segments=3):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);bpy.context.object.dimensions=dim;return setup(g,n,m,bevel,segments)
def cyl(g,n,loc,r,depth,m,front=False,verts=96, bevel=.25):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=depth,location=loc,rotation=(pi/2,0,0) if front else (0,0,0));return setup(g,n,m,bevel,2,True)
def ring(g,n,loc,ro,ri,depth,m):
    # actual annular closed machined solid, 4 rings, outward normals.
    N=96;vs=[];fs=[]
    for y,r in [(-depth/2,ro),(-depth/2,ri),(depth/2,ri),(depth/2,ro)]:
        vs.extend([(loc[0]+r*cos(2*pi*i/N),loc[1]+y,loc[2]+r*sin(2*pi*i/N)) for i in range(N)])
    for k in range(4):
        for i in range(N):a=k*N+i;b=k*N+(i+1)%N;c=((k+1)%4)*N+(i+1)%N;d=((k+1)%4)*N+i;fs.append((a,d,c,b))
    mesh=bpy.data.meshes.new(n);mesh.from_pydata(vs,[],fs);mesh.update()
    o=bpy.data.objects.new(n,mesh);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True);setup(g,n,m,.12,2,True);o.select_set(False)
def knurl(g,n,x,y,z,r,depth,count,front,m):
    # one closed mesh with individual small ridges; lower cost than separate draws
    vs=[];fs=[]
    for j in range(count):
        a=2*pi*j/count;w=.46*pi/count
        for axial in [-depth/2,depth/2]:
            for rr,aa in [(r-.25,a-w),(r+.52,a-w),(r+.52,a+w),(r-.25,a+w)]:
                u,v=rr*cos(aa),rr*sin(aa)
                vs.append((x+u,y+axial,z+v) if front else (x+u,y+v,z+axial))
        b=len(vs)-8
        for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:fs.append(tuple(b+i for i in f))
    mesh=bpy.data.meshes.new(n);mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new(n,mesh);bpy.context.collection.objects.link(o);o.parent=G[g];o.data.materials.append(m);groups[g].append(o)
def label(g,n,body,loc,size,material,front=True):
    cu=bpy.data.curves.new(n,'FONT');cu.body=body;cu.size=size;cu.extrude=.012;cu.resolution_u=2;cu.align_x='CENTER';o=bpy.data.objects.new(n,cu);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(pi/2,0,0) if front else (0,0,0);o.parent=G[g];o.data.materials.append(material);bpy.context.view_layer.objects.active=o
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.convert(target='MESH');groups[g].append(bpy.context.object)
# bottom chassis, upper cover and wrap, front = -Y
box('Body','Main magnesium chassis',(0,0,0),(140,40,76),black,4,5)
box('Body','Bottom metal plate',(0,0,-38),(139,40,4),silver,1.4,4)
box('Body','Front wrap',(0,-20.1,-1),(133,2.4,66),rubber,1.2,4)
box('Body','Grip',(51,-21.3,-4),(28,8,61),rubber,4,5)
for i in range(16):box('Body','Grip rib',(51,-25.4,-30+i*3.45),(24,.65,.8),black,.21,2)
box('Body','Rear panel',(0,20.2,-2),(127,2,65),black,1.2,3)
box('Body','LCD recess',(-9,21.8,-3),(76,1.6,49),chrome,1.2,3)
box('Body','LCD glass',(-9,22.6,-3),(73,.6,46),dark,.6,3)
for i in range(3):cyl('Body','Rear function button',(52,22.5,13-i*12),3.2,2,black,True,32,.4)
box('TopPlate','Titanium upper shell',(0,0,39),(140,40,13),silver,2.2,5)
box('TopPlate','Inset black strip',(0,-20.3,38),(130,.9,4),black,.2,2)
label('TopPlate','Engraved specimen','SPATIAL  /  01',(-40,-20.9,39.2),3.0,white)
label('TopPlate','Model badge','SAE',(-47,-20.9,33.5),3.4,amber)
box('TopPlate','Hotshoe',(0,3,47),(17,18,3),black,.6)
for x in [-7,7]:box('TopPlate','Hotshoe rail',(x,3,49),(2,18,1.5),chrome,.35)
# left-offset lens 68 mm aperture external; extension forward
x,z=-8,-5
cyl('LensBarrel','Bayonet mount',(x,-22,z),36,5,chrome,True)
cyl('LensBarrel','Lens tube',(x,-35,z),34,26,black,True)
for y,r,d in [(-27,35,4),(-39,35.3,18),(-49.2,34.6,2),(-52,33,5)]:ring('LensBarrel','Annular barrel',(x,y,z),r,r-4,d,black)
knurl('LensBarrel','Fine focus grip',x,-38.8,z,35.3,14,112,True,rubber)
ring('LensBarrel','Focus index lip',(x,-29,z),35.4,34.3,1,chrome)
ring('LensBarrel','Front retaining ring',(x,-55,z),33.2,27.3,3,black)
ring('LensBarrel','Brass witness line',(x,-56.55,z),31.4,30.95,.33,amber)
for i in range(12):
    a=2*pi*i/12;xx=x+29.2*cos(a);zz=z+29.2*sin(a)
    box('LensBarrel','Index mark',(xx,-57.03,zz),(.55,.3,1.5),white,.06,1)
label('LensBarrel','Lens spec','1:1.8 / 35',(x,-57.1,z+29.1),2.0,white)
# optical meniscus: convex smooth revolved face with recessed black rear
N,M=96,20;vs=[(x,-57.3,z)];fs=[]
for j in range(1,M+1):
    r=27*j/M;y=-57.3+5.0*(r/27)**2
    vs.extend([(x+r*cos(2*pi*i/N),y,z+r*sin(2*pi*i/N)) for i in range(N)])
for i in range(N):fs.append((0,1+i,1+(i+1)%N))
for j in range(M-1):
    for i in range(N):a=1+j*N+i;b=1+j*N+(i+1)%N;fs.append((a,a+N,b+N,b))
mesh=bpy.data.meshes.new('Convex optical surface');mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new('Convex optical surface',mesh);bpy.context.collection.objects.link(o);o.parent=G['LensGlass'];o.data.materials.append(blue);groups['LensGlass'].append(o)
for p in mesh.polygons:p.use_smooth=True
cyl('LensGlass','Deep optical stop',(x,-51.7,z),26.8,1,dark,True)
ring('LensGlass','Optical coating rim',(x,-53.1,z),27.5,26.7,1,teal)
# controls
cyl('ShutterButton','Shutter collar',(50,0,47),9,4,chrome)
cyl('ShutterButton','Shutter button',(50,0,50),6.5,3,black)
cyl('ShutterButton','Amber inset',(50,0,51.65),2.6,.4,amber,False,48,.05)
cyl('Dial','Exposure dial',(-45,2,49),13,7,black)
knurl('Dial','Exposure knurls',-45,2,49,13,5.5,48,False,silver)
cyl('Dial','Dial top',(-45,2,52.7),12,.7,black)
for j in range(8):
    a=j*pi/4;box('Dial','Dial ticks',(-45+9*cos(a),2+9*sin(a),53.15),(.85,.85,.25),white,.06,1)
# viewfinder and raised prism
box('Viewfinder','Finder hood',(20,1,48),(23,27,12),silver,1.7,4)
box('Viewfinder','Finder inset',(20,-13.3,48),(17,2.5,8),black,.9,3)
box('Viewfinder','Finder optical glass',(20,-14.7,48),(14,1,5),teal,.6,3)
box('Viewfinder','Rear eyecup',(20,15.5,48),(19,5,10),rubber,1.2,4)
box('Viewfinder','Finder rear optic',(20,18.4,48),(12,.6,5),blue,.5,3)
# Each assembly is one glTF node parent with children joined by material.
for name,objects in groups.items():
    by={}
    for o in objects:
        if o.type=='MESH':by.setdefault(o.data.materials[0].name,[]).append(o)
    for i,(key,objs) in enumerate(by.items()):
        bpy.ops.object.select_all(action='DESELECT')
        for ob in objs:ob.select_set(True)
        bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();ob=bpy.context.object;ob.name=f'{name}__{i:02d}';ob.parent=G[name]
# Triangulate and remove collapsed polygons before exporting.
import bmesh
for ob in [o for o in bpy.context.scene.objects if o.type=='MESH']:
    bm=bmesh.new();bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bad=[f for f in bm.faces if f.calc_area()<1e-4]
    if bad: bmesh.ops.delete(bm,geom=bad,context='FACES_ONLY')
    bm.to_mesh(ob.data);bm.free();ob.data.update()
# units: retain parent origins; scale roots uniformly to metres.
for g in G.values():g.scale=(.001,)*3
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_yup=True,export_materials='EXPORT')
