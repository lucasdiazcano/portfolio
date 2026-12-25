import bpy, numpy as np, math, json, time, hashlib
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=64
scene.render.threads_mode='FIXED';scene.render.threads=4
scene.cycles.use_adaptive_sampling=True; scene.cycles.adaptive_threshold=.016
scene.cycles.use_denoising=False
scene.cycles.seed=19
scene.render.resolution_x=900;scene.render.resolution_y=600;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.world=bpy.data.worlds.new('Studio');scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.24,.28,.32,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.22
def area(name,loc,target,power,size,color):
  dat=bpy.data.lights.new(name,'AREA');dat.energy=power;dat.shape='DISK';dat.size=size;dat.color=color
  ob=bpy.data.objects.new(name,dat);scene.collection.objects.link(ob);ob.location=loc
  ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
area('Grazing key',(-.85,-.40,.37),(0,0,0),74,.24,(1.0,.91,.78))
area('Diffuse fill',(.3,.5,1.25),(0,0,0),45,.9,(.70,.81,1.0))
camd=bpy.data.cameras.new('Camera');cam=bpy.data.objects.new('Camera',camd);scene.collection.objects.link(cam);scene.camera=cam;camd.lens=48
imgs={}
for key in ['diff','rough','disp']:
 img=bpy.data.images.load(str(P/'ref'/f'{key}.jpg'))
 if key!='diff':img.colorspace_settings.name='Non-Color'
 imgs[key]=img
def mat(name,bump):
 m=bpy.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes;l=m.node_tree.links
 bs=n.get('Principled BSDF');bs.inputs['Metallic'].default_value=0.;bs.inputs['Specular IOR Level'].default_value=.5
 uv=n.new('ShaderNodeTexCoord')
 for key in ['diff','rough','disp']:
  tex=n.new('ShaderNodeTexImage');tex.image=imgs[key];tex.interpolation='Linear';tex.extension='REPEAT';l.new(uv.outputs['UV'],tex.inputs['Vector'])
  if key=='diff':l.new(tex.outputs['Color'],bs.inputs['Base Color'])
  if key=='rough':l.new(tex.outputs['Color'],bs.inputs['Roughness'])
  if key=='disp' and bump:
   node=n.new('ShaderNodeBump');node.inputs['Strength'].default_value=1.;node.inputs['Distance'].default_value=A
   l.new(tex.outputs['Color'],node.inputs['Height']);l.new(node.outputs['Normal'],bs.inputs['Normal'])
 return m
A=.035
bmp=mat('Same height: bump only',True)
geo=mat('Same height: geometry only',False)
img=imgs['disp']; w,h=img.size
vals=np.array(img.pixels[:],dtype=np.float64).reshape(h,w,4)[:,:,0]
mid=float(np.median(vals))
def sample(u,v):
 x=(u*w-.5)%w;y=(v*h-.5)%h
 ix=np.floor(x).astype(int);iy=np.floor(y).astype(int);fx=x-ix;fy=y-iy
 return (1-fx)*(1-fy)*vals[iy,ix]+fx*(1-fy)*vals[iy,(ix+1)%w]+(1-fx)*fy*vals[(iy+1)%h,ix]+fx*fy*vals[(iy+1)%h,(ix+1)%w]
def plane(name,N,displaced,m):
 coords=np.linspace(0,1,N);U,V=np.meshgrid(coords,coords);H=sample(U,V)
 Z=A*(H-mid) if displaced else np.zeros_like(H)
 verts=np.stack([U-.5,V-.5,Z],axis=-1).reshape(-1,3).tolist()
 faces=[]
 for j in range(N-1):
  for i in range(N-1):
   y=j*N+i;faces.append((y,y+1,y+1+N));faces.append((y,y+1+N,y+N))
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj)
 uv=mesh.uv_layers.new(name='uv')
 for loop in mesh.loops:
  idx=loop.vertex_index;uv.data[loop.index].uv=(float(U.ravel()[idx]),float(V.ravel()[idx]))
 for p in mesh.polygons:p.use_smooth=True
 obj.data.materials.append(m)
 return obj,{'vertices':len(verts),'triangles':len(faces),'height_range_mm':[float(Z.min()*1000),float(Z.max()*1000)],'rms_height_mm':float(np.sqrt(np.mean(Z**2))*1000),'edge_spacing_mm':1000/(N-1)}
base,stats0=plane('Flat plane; bump only',2,False,bmp);disp,stats1=plane('Explicit height geometry',257,True,geo)
# Neutral specimen backing identical in both, edge intentionally isolated.
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,-.055))
back=bpy.context.object;back.name='Fixed specimen base';back.dimensions=(1,1,.065);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
m=bpy.data.materials.new('Neutral backing');m.diffuse_color=(.072,.069,.062,1);m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.072,.069,.062,1);m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.87;back.data.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.09));ground=bpy.context.object;ground.data.materials.append(m)
views={'macro':((.45,-.88,.78),(0,-.03,0),53),'grazing':((.18,-.96,.205),(0,.02,0),49)}
out={'blender':bpy.app.version_string,'height_input_size':[w,h],'amplitude_m':A,'median_height':mid,'control':stats0,'displacement':stats1,'shots':{},'cpu_threads':4,'samples':64,'source':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (P/'ref').glob('*.jpg')}}
for shot,(eye,target,lens) in views.items():
 cam.location=eye;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=lens
 out['shots'][shot]={'eye':eye,'target':target,'lens_mm':lens}
 for name,isdisp in [('bump',False),('geometry',True)]:
  base.hide_render=isdisp;disp.hide_render=not isdisp
  scene.render.filepath=str(P/f'{shot}-{name}.png')
  start=time.monotonic()
  bpy.ops.render.render(write_still=True)
  out['shots'][shot][name+'_seconds']=time.monotonic()-start
  (P/'metrics.json').write_text(json.dumps(out,indent=2))
  print('RENDER',shot,name,out['shots'][shot][name+'_seconds'],flush=True)
# Archive source scene including both variants and exact maps as relative references.
scene.render.filepath='//preview.png'
for i in imgs.values(): i.filepath='//ref/'+Path(i.filepath).name
bpy.ops.wm.save_as_mainfile(filepath=str(P/'relief.blend'))
