"""Public procedural GLB only. Derive decimated variants and measure sampled surface deviations."""
import bpy,bmesh,sys,math,hashlib,json,random,time,bisect
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
src,out=map(Path,sys.argv[sys.argv.index('--')+1:]); src=src.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=True)
def import_asset(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in bpy.context.scene.objects if o.type=='MESH']
def surface(ob):
    me=ob.data;me.calc_loop_triangles();v=[ob.matrix_world@x.co for x in me.vertices];faces=[tuple(t.vertices) for t in me.loop_triangles]
    tri=[tuple(v[i] for i in f) for f in faces]
    area=[(b-a).cross(c-a).length/2 for a,b,c in tri]
    cumul=[];total=0.
    for a in area:total+=a;cumul.append(total)
    assert total>0
    return v,faces,tri,cumul,total,BVHTree.FromPolygons(v,faces,all_triangles=True)
def snapshot(meshes):return {ob.name:surface(ob) for ob in meshes}
def sample_distance(a,b,seed,count):
    rng=random.Random(seed);d=[]
    for j in range(count):
        t=a[2][min(len(a[2])-1,bisect.bisect_left(a[3],rng.random()*a[4]))]
        u=math.sqrt(rng.random());v=rng.random()
        p=t[0]*(1-u)+t[1]*(u*(1-v))+t[2]*(u*v)
        q,_,_,dist=b[5].find_nearest(p);assert q is not None;d.append(dist*1000)
    return d
def stats(d):
    d=sorted(d);return {'samples':len(d),'meanMm':sum(d)/len(d),'p95Mm':d[math.ceil(.95*len(d))-1],'maxSampledMm':d[-1]}
def bounds(s):
    vs=[v for row in s.values() for v in row[0]]
    return [[min(v[i] for v in vs)*1000 for i in range(3)],[max(v[i] for v in vs)*1000 for i in range(3)]]
def counts(s):
    return sum(len(v[1]) for v in s.values())
meshes=import_asset(src);baseline=snapshot(meshes);B=bounds(baseline)
original_hash=hashlib.sha256(src.read_bytes()).hexdigest()
tiers=[('master',1.0),('balanced',.5),('compact',.15)]
results=[]
def setup_stage():
    scene=bpy.context.scene;scene.world=bpy.data.worlds.new('Studio');scene.world.color=(.08,.10,.14)
    center=Vector([(B[0][i]+B[1][i])*.0005 for i in range(3)])
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=40;scene.cycles.use_denoising=False
    scene.render.resolution_x=560;scene.render.resolution_y=470;scene.render.resolution_percentage=100;scene.view_settings.view_transform='AgX'
    scene.render.image_settings.file_format='PNG'
    camD=bpy.data.cameras.new('camera');cam=bpy.data.objects.new('camera',camD);scene.collection.objects.link(cam);camD.type='ORTHO';scene.camera=cam
    for name,off,power,size,color in [('key',(-.18,-.2,.25),9,.15,(.9,.97,1)),('rim',(.15,.13,.2),9,.12,(1,.8,.56)),('fill',(.15,-.1,.05),3,.11,(.5,.75,1))]:
        d=bpy.data.lights.new(name,'AREA');d.energy=power;d.size=size;d.color=color;o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=center+Vector(off);o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.mesh.primitive_plane_add(size=3,location=(0,0,B[0][2]*.001-.008));floor=bpy.context.object
    mat=bpy.data.materials.new('Stage');mat.use_nodes=True;p=mat.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.004,.008,.017,1);p.inputs['Roughness'].default_value=.5;floor.data.materials.append(mat)
    wire=bpy.data.materials.new('Actual triangulation');wire.use_nodes=True;nodes=wire.node_tree.nodes;nodes.clear();links=wire.node_tree.links
    output=nodes.new('ShaderNodeOutputMaterial');mix=nodes.new('ShaderNodeMixShader');base=nodes.new('ShaderNodeBsdfDiffuse');base.inputs[0].default_value=(.007,.016,.028,1);em=nodes.new('ShaderNodeEmission');em.inputs[0].default_value=(.07,.5,.72,1);em.inputs[1].default_value=.8
    wf=nodes.new('ShaderNodeWireframe');wf.use_pixel_size=True;wf.inputs[0].default_value=.65
    for a,b in [(wf.outputs[0],mix.inputs[0]),(base.outputs[0],mix.inputs[1]),(em.outputs[0],mix.inputs[2]),(mix.outputs[0],output.inputs[0])]:links.new(a,b)
    return scene,cam,camD,center,wire
for name,ratio in tiers:
    start=time.perf_counter();meshes=import_asset(src)
    path=src
    if ratio<1:
        for ob in meshes:
            bpy.context.view_layer.objects.active=ob
            # GLB splits normals at face corners. Weld coincident vertices only per primitive, then simplify.
            bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1e-9);bm.to_mesh(ob.data);bm.free();ob.data.update()
            mod=ob.modifiers.new('Budget collapse','DECIMATE');mod.decimate_type='COLLAPSE';mod.ratio=max(ratio,24/max(24,len(ob.data.polygons)));mod.use_collapse_triangulate=True
            bpy.ops.object.modifier_apply(modifier=mod.name)
            # Recompute smooth by angle after welding (not guaranteed material/normal fidelity).
            bpy.ops.object.select_all(action='DESELECT');ob.select_set(True)
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35),keep_sharp_edges=False)
        path=out/f'{name}.glb';bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_apply=True)
        meshes=import_asset(path) # compare and render shipped derivative, not Blender working state
    s=snapshot(meshes);assert s.keys()==baseline.keys(),(s.keys(),baseline.keys())
    bounds1=bounds(s);d=[]
    for j,k in enumerate(baseline):
        # Allocate area-weighted samples within piece, min 128 safeguards small components.
        count=max(128,round(22000*baseline[k][4]/sum(y[4] for y in baseline.values())))
        d+=sample_distance(baseline[k],s[k],620+j,count)
        d+=sample_distance(s[k],baseline[k],920+j,count)
    row={'id':name,'targetRatio':ratio,'triangles':counts(s),'vertices':sum(len(v[0]) for v in s.values()),'sizeBytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'surface':stats(d),'boundShiftMm':max(abs(a-b) for x,y in zip(B,bounds1) for a,b in zip(x,y)),'parts':len(set(o.parent.name for o in meshes)),'meshCount':len(meshes),'generationSeconds':time.perf_counter()-start}
    results.append(row);(out/'metrics.json').write_text(json.dumps({'sourceSha256':original_hash,'variants':results},indent=2))
    assert row['parts']==7 and row['meshCount']==29
    scene,cam,camD,center,wire=setup_stage()
    for view,offset,scale,focus in [('overview',(.24,-.31,.19),.205,(0,0,0)),('close',(.14,-.28,.085),.125,(0,-.020,0))]:
        target=center+Vector(focus);cam.location=target+Vector(offset);cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();camD.ortho_scale=scale
        for mode in ['material','topology']:
            scene.view_layers[0].material_override=wire if mode=='topology' else None;scene.render.filepath=str(out/f'{name}-{view}-{mode}.png');bpy.ops.render.render(write_still=True)
assert hashlib.sha256(src.read_bytes()).hexdigest()==original_hash
