import bpy,numpy as np,math,time,json
from mathutils import Vector
from pathlib import Path
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'relief.blend'))
scene=bpy.context.scene
scene.cycles.use_denoising=False;scene.render.threads_mode='FIXED';scene.render.threads=4
base=bpy.data.objects['Flat plane; bump only'];geom=bpy.data.objects['Explicit height geometry']
settings=json.loads((P/'metrics.json').read_text());A=settings['amplitude_m'];mid=settings['median_height']
# Ensure original calibrated input assets open from correct folder, not path-remapped during save.
for name in ('diff','rough','disp'):
 img=bpy.data.images.get(name+'.jpg');img.filepath=str(P/'ref'/f'{name}.jpg');img.reload()
 if name!='diff':img.colorspace_settings.name='Non-Color'
img=bpy.data.images['disp.jpg'];w,h=img.size
H=np.array(img.pixels[:],dtype=np.float64).reshape(h,w,4)[:,:,0]
g=np.array([v.co.z for v in geom.data.vertices],dtype=float).reshape(257,257)/A+mid
# Triangle-matched interpolation on exact mesh diagonal from (0,0) to (1,1).
u=(np.arange(w)+.5)*256/w;v=(np.arange(h)+.5)*256/h
U,V=np.meshgrid(u,v);i=np.floor(U).astype(int);j=np.floor(V).astype(int);x=U-i;y=V-j
a=g[j,i];b=g[j,i+1];c=g[j+1,i+1];d=g[j+1,i]
lo=np.where(x>=y,a*(1-x)+b*(x-y)+c*y,a*(1-y)+c*x+d*(y-x))
r=H-lo
assert np.max(np.abs((lo+r)-H))<1e-12
# Float encoded offset retains signed residual (no clamping or gamma encode).
rr=(r+.5).astype('f4')
assert rr.min()>0 and rr.max()<1
im=bpy.data.images.new('HeightResidual',width=w,height=h,float_buffer=True,alpha=False)
im.colorspace_settings.name='Non-Color'
ar=np.empty((h,w,4),dtype='f4');ar[:,:,:3]=rr[:,:,None];ar[:,:,3]=1
im.pixels.foreach_set(ar.ravel());im.update()
im.filepath_raw=str(P/'residual.exr');im.file_format='OPEN_EXR';im.save()
# Load saved float EXR as explicit external file to ensure portable reconstruction.
res=bpy.data.images.load(str(P/'residual.exr'),check_existing=False);res.colorspace_settings.name='Non-Color'
matgeo=geom.data.materials[0];hybrid=matgeo.copy();hybrid.name='True mesh plus residual height bump'
n=hybrid.node_tree.nodes;l=hybrid.node_tree.links
tex=n.new('ShaderNodeTexImage');tex.image=res;tex.interpolation='Linear';tex.extension='REPEAT'
uv=next(node for node in n if node.type=='TEX_COORD');l.new(uv.outputs['UV'],tex.inputs['Vector'])
bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=1;bp.inputs['Distance'].default_value=A
l.new(tex.outputs['Color'],bp.inputs['Height']);l.new(bp.outputs['Normal'],n.get('Principled BSDF').inputs['Normal'])
# Make specimen actual connected slab: top boundary follows geometry, bottom meets shared backing.
def side(obj,N):
 ids=list(range(N))+[j*N+N-1 for j in range(1,N)]+list(range(N*N-2,(N-1)*N-1,-1))+[j*N for j in range(N-2,0,-1)]
 points=[tuple(obj.data.vertices[i].co) for i in ids]
 verts=points+[(x,y,-.0225) for x,y,z in points];k=len(points)
 faces=[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
 mesh=bpy.data.meshes.new(obj.name+' connected profile');mesh.from_pydata(verts,[],faces);mesh.update()
 ob=bpy.data.objects.new(obj.name+' connected profile',mesh);scene.collection.objects.link(ob);mesh.materials.append(bpy.data.materials['Neutral backing'])
 return ob,k*2
bs,nb=side(base,2);gs,ng=side(geom,257)
settings['residual']={'max_reconstruction_error':float(np.max(np.abs(lo+r-H))), 'rms_m':float(np.sqrt(np.mean(r*r))*A),'range_m':[float(r.min()*A),float(r.max()*A)],'offset':0.5,'geometry_side_triangles':ng,'bump_side_triangles':nb,'approximation':'exact piecewise-linear height residual; bump shading is evaluated on smooth geometry so not identical to full-resolution displacement'}
cam=scene.camera
# Macro front face already valid, repeat all with closed perimeter, including hybrid.
for shot in ('macro','grazing'):
 q=settings['shots'][shot];cam.location=q['eye'];cam.rotation_euler=(Vector(q['target'])-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=q['lens_mm']
 for name,isdisp in [('bump',False),('geometry',True),('hybrid',True)]:
  base.hide_render=bs.hide_render=isdisp;geom.hide_render=gs.hide_render=not isdisp
  geom.data.materials[0]=hybrid if name=='hybrid' else matgeo
  scene.render.filepath=str(P/f'closed-{shot}-{name}.png')
  st=time.monotonic();bpy.ops.render.render(write_still=True);q['closed_'+name+'_seconds']=time.monotonic()-st
  (P/'hybrid-metrics.json').write_text(json.dumps(settings,indent=2));print('RENDER',shot,name,q['closed_'+name+'_seconds'],flush=True)
for item in [bpy.data.images.get(x+'.jpg') for x in ('diff','rough','disp')]+[res]: item.pack()
scene.render.filepath='//preview.png';bpy.ops.wm.save_as_mainfile(filepath=str(P/'relief-hybrid.blend'))
