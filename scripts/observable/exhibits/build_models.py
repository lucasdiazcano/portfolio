"""Original Observable exhibition pieces. Run: blender -b -t 2 --python build_models.py -- OUTPUT_DIR"""
import bpy, math, sys
from mathutils import Vector
from pathlib import Path

OUT=Path(sys.argv[sys.argv.index("--")+1]).resolve()
OUT.mkdir(exist_ok=True, parents=True)
W,H=760,570
LINKED_BOXES=False
BOX_MESHES={}

def mat(name, color, metal=0, rough=.36, emission=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Metallic"].default_value=metal
    p.inputs["Roughness"].default_value=rough
    if emission:
        p.inputs["Emission Color"].default_value=(*color,1)
        p.inputs["Emission Strength"].default_value=emission
    return m

def finish(o,name,m,group):
    o.name=name; o.parent=group; o.data.materials.append(m)
    return o

def part(name):
    o=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(o);return o

def box(name,loc,size,m,g,r=.09):
    key=(*size,m.name,r)
    if LINKED_BOXES and key in BOX_MESHES:
        o=bpy.data.objects.new(name,BOX_MESHES[key])
        bpy.context.scene.collection.objects.link(o)
        o.location=loc; o.parent=g
        return o
    bpy.ops.mesh.primitive_cube_add(size=2,location=loc)
    o=bpy.context.object
    o.dimensions=size; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if r:
        bevel=o.modifiers.new("Machined edges","BEVEL");bevel.width=r;bevel.segments=2
        norm=o.modifiers.new("Face normals","WEIGHTED_NORMAL");norm.keep_sharp=True
    finish(o,name,m,g)
    if LINKED_BOXES:
        d=bpy.context.evaluated_depsgraph_get()
        mesh=bpy.data.meshes.new_from_object(o.evaluated_get(d),depsgraph=d)
        o.modifiers.clear();o.data=mesh;BOX_MESHES[key]=mesh
    return o

def ball(name,loc,size,m,g,detail=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail+1,radius=size,location=loc)
    return finish(bpy.context.object,name,m,g)

def tube(name, locs, radius, m, g, smooth=True):
    c=bpy.data.curves.new(name,"CURVE");c.dimensions="3D";c.resolution_u=6
    c.bevel_depth=radius;c.bevel_resolution=1;c.use_fill_caps=True
    if smooth:
        p=c.splines.new("BEZIER");p.bezier_points.add(len(locs)-1)
        for a,loc in zip(p.bezier_points,locs):
            a.co=loc;a.handle_left_type="AUTO";a.handle_right_type="AUTO"
    else:
        p=c.splines.new("POLY");p.points.add(len(locs)-1)
        for a,loc in zip(p.points,locs): a.co=(*loc,1)
    o=bpy.data.objects.new(name,c);bpy.context.scene.collection.objects.link(o)
    return finish(o,name,m,g)

def cyl(name,loc,r,d,m,g,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=r,depth=d,location=loc,rotation=rot)
    o=bpy.context.object
    bevel=o.modifiers.new("Soft rim","BEVEL");bevel.width=.023;bevel.segments=2
    o.modifiers.new("Face normals","WEIGHTED_NORMAL")
    return finish(o,name,m,g)

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global ink,steel,ceramic,ice,blue,dim
    ink=mat("Ink anodized steel",(.055,.10,.16),.53,.37)
    steel=mat("Blue-gray alloy",(.16,.27,.40),.65,.26)
    ceramic=mat("Mist ceramic",(.38,.52,.66),.19,.28)
    ice=mat("Ice light guides",(.19,.61,.92),.29,.27,.43)
    blue=mat("Slate dielectric",(.08,.23,.38),.38,.32)
    dim=mat("Slate ceramic",(.10,.14,.216),.12,.42)

def bbva():
    g=part("01 Base backplane")
    box("Backplane",(.0,0,-1.15),(3.6,2.85,.26),ink,g,.13)
    box("Pedestal inset",(0,0,-.98),(3.43,2.69,.12),steel,g,.03)
    for x in (-1.45,1.45):
        for y in (-1.04,1.04):
            cyl("Mount foot",(x,y,-1.3),.14,.16,ink,g)
    specs=[(-.12,0,-.66,2.95,2.30,ink),(.105,.07,-.145,3.09,2.14,blue),(-.075,-.08,.37,2.81,2.18,dim),(.17,.04,.91,2.73,1.99,ceramic)]
    for i,(x,y,z,w,h,m) in enumerate(specs):
        g=part(f"{i+2:02d} Interface slice {i+1}")
        box("Module cassette",(x,y,z),(w,h,.20),m,g,.11)
        box("Blue edge slit",(x,y-h/2-.004,z),(w-.30,.017,.027),ice,g,.005)
        for xx,yy in [(-.92,.45),(.11,.46),(.66,-.31),(-.42,-.34)]:
            sx=.4+.26*abs(xx)
            box("Logic tile",(x+xx,y+yy,z+.121),(sx,.292,.055),steel if i%2==0 else ink,g,.043)
        for j in range(6):
            box("Front pin",(x-w/2+.26+j*.13,y-h/2+.08,z+.107),(.08,.056,.022),ceramic if i<3 else dim,g,.005)
    g=part("06 Cross-layer conduits")
    for side in (-1,1):
        for i in range(4):
            x=side*(1.58+.102*i)
            y=-.98+.20*i
            tube("Interleave data conduit",[(side*1.24,y,-.92),(x,y,-.62),(x,y,.28+.13*i),(side*1.2,y+.21,.56+.11*i)],.035 if i!=1 else .048,ice if i%2==0 else steel,g)
    g=part("07 Instrument caps")
    for i in range(4):
        y=.38-.24*i
        box("Emitting strip",(.31,y,1.037),(1.06-i*.11,.058,.026),blue if i%2 else ice,g,.005)
    for x in (-.83,1.04):
        cyl("Inset locking head",(x,.62,1.048),.115,.084,ink,g)

def observations():
    g=part("01 Material plinth")
    box("Long slate platform",(0,0,-1.03),(4.9,2.44,.22),ink,g,.14)
    box("Deck",(0,0,-.89),(4.61,2.25,.075),dim,g,.07)
    tube("Datum rail",[(-2.20,-1.13,-.83),(2.20,-1.13,-.83)],.016,ice,g,False)
    g=part("02 Unsorted observations")
    positions=[(-2.08,-.62,-.35),(-1.97,.25,-.2),(-1.94,.59,.40),(-1.82,-.31,.58),
               (-1.74,.13,.91),(-1.57,-.32,-.40),(-1.52,.54,-.13),(-1.44,-.67,.17),
               (-1.30,-.05,.34),(-1.24,.49,.58),(-1.14,.75,-.36),(-1.08,-.57,-.54),
               (-1.03,.17,-.08),(-2.02,.11,-.61)]
    for i,(x,y,z) in enumerate(positions):
        ball("Scattered sample",(x,y,z),.047+(i%5)*.022,ice if i%3==0 else (ceramic if i%3==1 else steel),g)
        if i%3==0:
            tube("Sampling stalk",[(x,y,-.84),(x,y,z-.04)],.015,steel,g,False)
    g=part("03 Mapping fibers")
    for i in range(11):
        y=(i-5)*.134;z=.51*math.sin(i*1.14)+.10
        tube("Gathered sample trajectory",[(-1.17,y*1.04,z),(-.77,y*1.35,z*.77),(-.34,y*.85,z*.61),(.33,y*.64,z*.62+.10),(.50,y*.72,z*.46+.15)],.012 if i%2 else .023,ice if i%3==0 else steel,g)
    g=part("04 Analysis diaphragms")
    for i,x in enumerate((-.69,-.23,.29)):
        # Each separator is a ribbed open ring, not an opaque slab.
        for j in range(48):
            if j%12 in (0,1): continue
            a=j*math.tau/48
            o=box("Radial diaphragm tooth",(x,.73*math.cos(a),.18+.84*math.sin(a)),(.115,.091,.13),ceramic if i%2==0 else steel,g,.026)
            o.rotation_euler.x=a
    g=part("05 Aligned data strata")
    for j in range(5):
        z=-.58+j*.33
        box("Aligned observation plane",(1.38,0,z),(1.51,1.44,.083),ceramic if j%2==0 else blue,g,.03)
        for row in range(3):
            for col in range(5):
                if (col+row+j)%5!=3:
                    box("Indexed datum",(1.38-.59+col*.29,-.55+row*.51,z+.057),(.08,.12,.035),ice if (col+row+j)%3==0 else ink,g,.012)
        for y in (-.72,.72):
            box("Stratum status trace",(1.39,y,z+.014),(1.15,.032,.022),ice,g,.005)
    for x in (.63,2.11):
        tube("Retention post",[(x,-.74,-.83),(x,-.74,.96)],.053,steel,g,False)

def hipotecario():
    g=part("01 Foundation and grid")
    box("Foundation",(0,0,-1.055),(4.75,3.03,.23),ink,g,.115)
    box("Foundation cap",(0,0,-.895),(4.53,2.82,.104),steel,g,.05)
    for x in [-1.94,-.97,0,.97,1.94]:
        tube("Foundation incised seam",[(x,-1.34,-.84),(x,1.34,-.84)],.013,ink,g,False)
    for y in (-1.02,-.34,.34,1.02):
        tube("Foundation datum",[(-2.19,y,-.836),(2.19,y,-.836)],.015,blue,g,False)
    for i,levels in enumerate((1,2,3,4)):
        x=-1.60+i*1.05
        for n in range(levels):
            z=-.67+n*.44;y=.10+.075*n
            g=part(f"{i+2:02d} Bay {i+1} tier {n+1}")
            box("Construction cassette",(x,y,z),(.94,2.19-.20*n,.35),dim if n%2 else blue,g,.075)
            box("Structural seam",(x,y,z-.151),(.98,2.25-.20*n,.045),ceramic,g,.018)
            box("Front evidence strip",(x,y-1.1+.10*n,z+.033),(.57,.032,.057),ice,g,.01)
            for q in (-.30,.30):
                box("Side column",(x+q,y-.41,z+.19),(.11,.33,.039),steel,g,.017)
        if levels<4:
            for j in range(3):
                g=part(f"Cap {i+1}.{j+1}")
                y=-.55+j*.48
                box("Docking surface",(x,y,z+.202),(.55,.27,.037),ceramic,g,.018)
    g=part("07 Floating delivery module")
    box("Deployment block",(1.55,.33,1.42),(.80,1.58,.29),ceramic,g,.08)
    for y in (-.18,.10,.38,.66):
        box("Surface cable",(1.55,y,1.577),(.56,.06,.028),blue,g,.01)
    for x in (1.21,1.87):
        tube("Registration line",[(x,.01,.83),(x,.01,1.21)],.013,ice,g,False)

def city():
    g=part("01 Exterior portal base")
    box("Survey foundation",(0,0,-1.05),(4.42,3.27,.22),ink,g,.13)
    box("Diorama riser",(0,0,-.85),(4.18,3.02,.24),blue,g,.1)
    g=part("02 Street plane")
    box("Road slab",(0,0,-.70),(4.02,2.84,.046),dim,g,.02)
    for y in (-.85,0,.85):
        tube("Street trace",[(-1.72,y,-.674),(1.72,y,-.674)],.024,steel,g,False)
    for x in (-1.32,-.43,.52,1.38):
        tube("Walking route",[(x,-1.25,-.674),(x,1.25,-.674)],.021,steel,g,False)
    g=part("03 Urban blocks")
    heights=[.56,.77,.44,1.02,.65,.44,1.30,1.62,.76,.83,1.14,.48]
    for i,(x,y) in enumerate((x,y) for y in (-.48,.25,1.01) for x in (-1.52,-.62,.42,1.47)):
        h=heights[i];w=.48 if i%3==0 else .57;d=.43 if i%2 else .54
        box("Tower",(x,y,-.663+h/2),(w,d,h),blue if i%3==0 else steel,g,.041)
        for k in range(2):
            xx=x+(-1 if k else 1)*w*.24
            box("Vertical facade slit",(xx,y-d/2-.007,-.61+h/2),(.040,.016,h*.56),ceramic if i%2 else ice,g,.005)
        if i%4 in (1,3):
            box("Rooftop setback",(x,y,-.627+h),(.28,.24,.074),ink,g,.016)
    g=part("04 Access frame")
    tube("Field portal",[(-1.89,-1.12,-.67),(-1.89,-1.12,1.42),(-1.31,-1.12,1.97),(1.28,-1.12,1.97),(1.86,-1.12,1.42),(1.86,-1.12,-.67)],.105,steel,g,False)
    tube("Inset edge trace",[(-1.69,-1.138,-.62),(-1.69,-1.138,1.35),(-1.21,-1.138,1.81),(1.17,-1.138,1.81),(1.67,-1.138,1.35),(1.67,-1.138,-.62)],.021,ice,g,False)
    for x in (-1.89,1.86):
        box("Portal shoe",(x,-1.12,-.65),(.33,.48,.16),ink,g,.048)

def pipboy():
    g=part("01 Display instrument casing")
    box("Dock",(0,0,-1.05),(4.38,2.02,.22),ink,g,.148)
    box("Shell core",(-.18,0,.10),(3.38,1.36,2.08),blue,g,.18)
    box("Ceramic face bezel",(-.18,-.70,.12),(3.17,.16,1.90),ceramic,g,.14)
    box("Display aperture",(-.31,-.80,.24),(2.44,.08,1.45),ink,g,.135)
    box("Faceplate screen",(-.31,-.86,.24),(2.26,.055,1.29),dim,g,.08)
    g=part("02 Light-guide display")
    for i in range(7):
        z=-.26+.16*i
        box("Scan track",(-.31,-.897,z),(1.98,.012,.014),steel,g,.004)
    tube("Telemetry trace",[(-1.30,-.916,.10),(-1.02,-.916,.34),(-.77,-.916,.13),(-.47,-.916,.56),(-.18,-.916,.43),(.09,-.916,.59),(.33,-.916,.30),(.66,-.916,.49)],.019,ice,g,False)
    for i in range(6):
        x=-1.25+i*.33
        box("Readout node",(x,-.903,-.29),(.17,.010,.045),blue if i%2 else ice,g,.004)
    g=part("03 Rotary controls")
    for z in (-.44,.09,.62):
        cyl("Dial housing",(1.35,-.729,z),.24,.20,ink,g,(math.pi/2,0,0))
        cyl("Knurled dial",(1.35,-.875,z),.155,.13,steel,g,(math.pi/2,0,0))
        box("Dial cursor",(1.345,-.958,z+.054),(.044,.016,.064),ice,g,.008)
    for x in (-.88,-.42,.04,.50):
        box("System key",(x,-.801,-.79),(.29,.078,.113),blue,g,.03)
    g=part("04 Bracket and guard")
    for x in (-1.46,1.28):
        tube("Rear carrying guard",[(x,.54,-.72),(x,.85,-.42),(x,.93,.64),(x,.62,.91)],.115,steel,g)
        cyl("Retention socket",(x,-.703,.99),.09,.04,ink,g,(math.pi/2,0,0))

def setup_frame(stem,camera=(6.4,-8.0,5.35),ortho=6.6,aimz=0):
    s=bpy.context.scene
    s.render.engine="CYCLES"; s.cycles.samples=48;s.cycles.use_denoising=False
    s.render.resolution_x=W;s.render.resolution_y=H;s.render.resolution_percentage=100
    s.render.film_transparent=True
    s.world=bpy.data.worlds.new("Independent neutral ambience")
    s.world.use_nodes=True
    s.world.node_tree.nodes.get("Background").inputs[0].default_value=(.21,.29,.40,1)
    s.world.node_tree.nodes.get("Background").inputs[1].default_value=.38
    bpy.ops.object.camera_add(location=camera)
    o=bpy.context.object;o.name="Exhibition portrait camera";s.camera=o
    o.rotation_euler=(Vector((0,0,aimz))-o.location).to_track_quat("-Z","Y").to_euler()
    o.data.type="ORTHO";o.data.ortho_scale=ortho
    def area(name,at,energy,color,size):
        d=bpy.data.lights.new(name,"AREA");d.energy=energy;d.color=color;d.size=size
        l=bpy.data.objects.new(name,d);s.collection.objects.link(l);l.location=at
        l.rotation_euler=(-l.location).to_track_quat("-Z","Y").to_euler()
    area("Ceramic key",(-3,-4,7),760,(.79,.90,1),5.0)
    area("Ice edge",(3,4,5.3),1100,(.45,.72,1),3.2)
    area("Slate fill",(1,-6,2),240,(.66,.85,1),3.8)
    s.view_settings.view_transform="AgX"
    s.render.image_settings.file_format="PNG"
    s.render.image_settings.color_mode="RGBA"
    s.render.filepath=str(OUT/(stem+'.png'))

def export(stem,f,cam,ortho,aimz=0):
    global LINKED_BOXES
    setup(); LINKED_BOXES=(stem=="johnson-johnson");BOX_MESHES.clear();f()
    # Select authored model parents and descendants, not witness rig.
    for o in bpy.context.scene.objects:o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(stem+'.glb')),export_format="GLB",
        use_selection=True,export_apply=not LINKED_BOXES,export_cameras=False,export_lights=False)
    setup_frame(stem,cam,ortho,aimz)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(stem+'.blend')),compress=True)
    bpy.ops.render.render(write_still=True)

items=[("bbva",bbva,(6.0,-8.5,5.0),5.92,0),("johnson-johnson",observations,(4.2,-9.0,4.15),6.4,-.10),
       ("banco-hipotecario",hipotecario,(4.6,-9.0,5.75),6.65,.02),
       ("city-portal",city,(4.3,-8.4,5.6),6.55,.3),("pipboy-display",pipboy,(4.9,-9.1,4.5),5.8,.04)]
for stem,fn,cam,ortho,z in items:
    if len(sys.argv) <= sys.argv.index("--")+2 or stem in sys.argv[sys.argv.index("--")+2:]:
        export(stem,fn,cam,ortho,z)
