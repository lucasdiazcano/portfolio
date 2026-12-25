import bpy,numpy as np,json
from pathlib import Path
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'relief.blend'))
d=bpy.data.images.get('disp.jpg');d.filepath=str(P/'ref'/'disp.jpg');d.reload();d.colorspace_settings.name='Non-Color'
w,h=d.size;H=np.array(d.pixels[:],dtype=float).reshape(h,w,4)[:,:,0]
r=bpy.data.images.load(str(P/'residual.exr'),check_existing=False);r.colorspace_settings.name='Non-Color'
rr=np.array(r.pixels[:],dtype=float).reshape(h,w,4)[:,:,0]-.5
metrics=json.loads((P/'metrics.json').read_text());A=metrics['amplitude_m'];mid=metrics['median_height']
ob=bpy.data.objects['Explicit height geometry'];g=np.array([v.co.z for v in ob.data.vertices],dtype=float).reshape(257,257)/A+mid
U,V=np.meshgrid((np.arange(w)+.5)*256/w,(np.arange(h)+.5)*256/h)
i=U.astype(int);j=V.astype(int);x=U-i;y=V-j
lo=np.where(x>=y,g[j,i]*(1-x)+g[j,i+1]*(x-y)+g[j+1,i+1]*y,g[j,i]*(1-y)+g[j+1,i+1]*x+g[j+1,i]*(y-x))
err=(lo+rr-H)*A
out={'exr_size':list(r.size),'is_float':r.is_float,'roundtrip_height_m_max_abs':float(np.max(np.abs(err))),'roundtrip_height_m_rmse':float(np.sqrt(np.mean(err*err)))}
# Independent ray intersection at seeded random texel centers, exact EXR value + actual mesh z.
rng=np.random.default_rng(237);errs=[]
from mathutils import Vector
for a,b in zip(rng.integers(0,w,2048),rng.integers(0,h,2048)):
 u=(a+.5)/w;v=(b+.5)/h
 ok,loc,norm,index=ob.ray_cast(Vector((u-.5,v-.5,.5)),Vector((0,0,-1)),distance=1.)
 assert ok
 errs.append(float(loc.z+rr[b,a]*A-(H[b,a]-mid)*A))
out['independent_mesh_raycast_samples']=len(errs);out['raycast_reconstruction_max_abs_m']=max(map(abs,errs));out['raycast_reconstruction_rmse_m']=float(np.sqrt(np.mean(np.asarray(errs)**2)))
assert out['roundtrip_height_m_max_abs']<2e-5 and out['raycast_reconstruction_max_abs_m']<2e-5
(P/'verify-metrics.json').write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
