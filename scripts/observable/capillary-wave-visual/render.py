"""Analytical ray/height intersection and Fresnel reflection/refraction, not path tracing/CFD."""
import numpy as np,math,json,time
from pathlib import Path
from PIL import Image
P=Path(__file__).resolve().parent
W,H=768,480
g=9.80665;rho=998.2;sig=.07275;depth=.18;x0=-.16;sigmax=.045
cam=np.array([.18,-.56,.285]);target=np.array([-.02,0.,-.028])
forward=(target-cam);forward/=np.linalg.norm(forward)
right=np.cross(forward,[0,0,1]);right/=np.linalg.norm(right);up=np.cross(right,forward)
# Exact perspective rays. A 34mm equivalent sensor, focal 43mm.
f=.034/(2*.043)
U,V=np.meshgrid((np.arange(W)+.5-W/2)/(W/2),(H/2-np.arange(H)-.5)/(W/2))
rays=forward+U[:,:,None]*f*right+V[:,:,None]*f*up;rays/=np.linalg.norm(rays,axis=-1,keepdims=True)
t0=-cam[2]/rays[:,:,2];plane=cam+rays*t0[:,:,None]
X0=plane[:,:,0];Y0=plane[:,:,1]
mesh_x=np.linspace(-.27,.27,2161)
def normalize(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def smooth(a,b,x):
 q=np.clip((x-a)/(b-a),0,1);return q*q*(3-2*q)
from hdr import read_hdr
hdri=read_hdr(P/'ref/studio_small_08_1k.hdr')
def env(v):
 # Measured HDR studio environment; rotate uniformly around vertical for art direction.
 # Approximate exposure factor shared across all conditions; radiance values linear.
 u=(np.arctan2(v[...,1],v[...,0])/(2*np.pi)+.5-.175)%1*hdri.shape[1]-.5
 z=v[...,2]
 vv=np.clip((.5-np.arcsin(np.clip(z,-1,1))/np.pi)*hdri.shape[0]-.5,0,hdri.shape[0]-1.00001)
 i=np.floor(u).astype(int);j=np.floor(vv).astype(int);a=u-i;b=vv-j
 def tap(dx,dy):return hdri[np.minimum(j+dy,hdri.shape[0]-1),(i+dx)%hdri.shape[1]]
 q=((1-a)[...,None]*tap(0,0)+a[...,None]*tap(1,0))*(1-b)[...,None]+((1-a)[...,None]*tap(0,1)+a[...,None]*tap(1,1))*b[...,None]
 fill=smooth(-.46,-.05,v[...,0]);return .075*q+np.array([.045,.065,.090])+fill[...,None]*np.array([.33,.43,.54])
def srgb_decode(a):
 a=a.astype(float)/255
 return np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
tex=srgb_decode(np.array(Image.open(P/'ref/diff.jpg').convert('RGB')))
normal_tex=np.array(Image.open(P/'ref/nor_gl.jpg').convert('RGB')).astype(float)/127.5-1
normal_tex=normalize(normal_tex)
def sample(tex,x,y):
 # Texture axes follow world local planar coordinates. Source nominal width 1.5m.
 u=np.mod(x/1.5+.41,1)*tex.shape[1]-.5
 v=np.mod(-y/1.5+.39,1)*tex.shape[0]-.5
 i=np.floor(u).astype(int);j=np.floor(v).astype(int);a=u-i;b=v-j
 def tap(dx,dy):return tex[(j+dy)%tex.shape[0],(i+dx)%tex.shape[1]]
 return ((1-a)[...,None]*tap(0,0)+a[...,None]*tap(1,0))*(1-b)[...,None]+((1-a)[...,None]*tap(0,1)+a[...,None]*tap(1,1))*b[...,None]
def spectrum(lam):
 k0=2*np.pi/lam;k=np.linspace(max(1e-6,k0-6/sigmax),k0+6/sigmax,1025)
 S=np.exp(-.5*((k-k0)*sigmax)**2);S/=np.trapezoid(S,k);A=.10/k0
 om=np.sqrt((g*k+sig/rho*k**3)*np.tanh(k*depth))
 E=np.exp(1j*(mesh_x[:,None]-x0)*k[None,:]);dk=np.diff(k)[0]
 weights=S*dk;weights[[0,-1]]*=.5
 # vectorized matrix multiplication exact quadrature at each time
 return E,k,om,weights*A
def frame(field,derivative):
 # Newton solve actual first surface crossing, low slopes and forward ray.
 t=t0.copy()
 for _ in range(4):
  x=cam[0]+rays[...,0]*t;h=np.interp(x,mesh_x,field,left=0,right=0);dh=np.interp(x,mesh_x,derivative,left=0,right=0)
  error=cam[2]+rays[...,2]*t-h
  t=t-error/(rays[...,2]-dh*rays[...,0])
 p=cam+rays*t[...,None]
 x=p[...,0];y=p[...,1];dh=np.interp(x,mesh_x,derivative,left=0,right=0)
 n=normalize(np.stack((-dh,np.zeros_like(dh),np.ones_like(dh)),axis=-1))
 cosi=np.clip(-np.sum(rays*n,axis=-1),0,1)
 ri=rays+2*cosi[...,None]*n
 # Approximate finite optical roughness sampled by 5 angular integration taps.
 def rough_env(v):
  u=normalize(np.cross(v,np.array([0.,0.,1.])));w=normalize(np.cross(u,v));a=.018
  return .4*env(v)+.15*(env(normalize(v+a*u))+env(normalize(v-a*u))+env(normalize(v+a*w))+env(normalize(v-a*w)))
 eta=1/1.333;cost=np.sqrt(1-eta*eta*(1-cosi*cosi))
 T=eta*rays+(eta*cosi-cost)[...,None]*n
 Rs=((cosi-1.333*cost)/(cosi+1.333*cost))**2
 Rp=((1.333*cosi-cost)/(1.333*cosi+cost))**2
 fres=.5*(Rs+Rp)
 # Transmitted ray travels through 18cm clear water toward a dark ceramic floor.
 bt=(-depth-p[...,2])/T[...,2]
 tx=(np.where(T[...,0]>=0,.24,-.24)-p[...,0])/np.where(np.abs(T[...,0])>1e-9,T[...,0],1e-9)
 ty=(np.where(T[...,1]>=0,.17,-.17)-p[...,1])/np.where(np.abs(T[...,1])>1e-9,T[...,1],1e-9)
 tx=np.where(tx>0,tx,1e6);ty=np.where(ty>0,ty,1e6)
 tt=np.minimum(bt,np.minimum(tx,ty));bottom=p+T*tt[...,None]
 # True bottom or first side-wall intersection. Matte mosaic tile projected in hit-local coordinates.
 side_x=(tx<bt)&(tx<=ty);side_y=(ty<bt)&(ty<tx)
 bx=np.where(side_x,bottom[...,1],bottom[...,0]);by=np.where(side_x|side_y,bottom[...,2],bottom[...,1])
 bcol=sample(tex,bx,by)
 bn=normalize(sample(normal_tex,bx,by))
 # Approximate irradiance of overcast window and fill, matte submerged ceramic.
 lit=.35+.65*np.maximum(0,np.sum(bn*np.array([-.30,.20,.9327]),axis=-1))
 bcol*=lit[...,None]*np.array([.80,.88,.96])
 bcol*=np.where(side_x|side_y,.62,1.)[...,None]
 trans=bcol*np.exp(-tt[...,None]*np.array([.48,.21,.105]))
 c=fres[...,None]*rough_env(ri)+(1-fres[...,None])*trans
 # Fixed dark tank surround and brushed metal rim, analytic camera geometry.
 inside=(np.abs(x)<.24)&(np.abs(y)<.17)
 frame=(np.abs(X0)<.251)&(np.abs(Y0)<.181)&~inside
 outer_dist=np.maximum(np.abs(X0)/.251,np.abs(Y0)/.181)
 table_t=(-.207-cam[2])/rays[...,2];table=cam+rays*table_t[...,None];bg=sample(tex,table[...,0]+.83,table[...,1]-.56)*np.array([.13,.15,.17])
 # Actual outer tank AABB front/side geometry, first ray intersection; top rim remains separate.
 inv=1/np.where(np.abs(rays)>1e-10,rays,1e-10);q0=(np.array([-.259,-.189,-.20])-cam)*inv;q1=(np.array([.259,.189,.003])-cam)*inv
 mn=np.minimum(q0,q1);mx=np.maximum(q0,q1);tn=mn.max(-1);tf=mx.min(-1);hit=(tf>=tn)&(tn>0)
 axis=np.argmax(mn,axis=-1);zface=(cam[2]+tn*rays[...,2]);side_col=np.where((axis==1)[...,None],np.array([.012,.016,.020]),np.array([.025,.032,.037]))*(.72+.28*smooth(-.20,.003,zface))[...,None]
 bg=np.where((hit&(axis!=2))[...,None],side_col,bg)
 rim=np.array([.04,.048,.055])*(.70+.55*smooth(-.22,.22,X0))[...,None]
 # slight edge bevel lights, physical coordinate band
 edge=np.minimum(.251-np.abs(X0),.181-np.abs(Y0))
 rim+=np.exp(-((edge-.004)/.0018)**2)[...,None]*np.array([.055,.063,.077])
 rgb=np.where(inside[...,None],c,np.where(frame[...,None],rim,bg))
 # exposure and gentle mapping, no white clipping
 rgb=np.maximum(rgb*1.45,0);rgb=rgb/(1+rgb)
 srgb=np.where(rgb<.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)
 return Image.fromarray(np.rint(np.clip(srgb,0,1)*255).astype('u1'))

if __name__=="__main__":
 import sys
 frames=120;times=np.linspace(0,.5,frames);out={}
 for name,lam in [('capillary',.005),('crossover',.0172),('gravity',.06)]:
  E,k,om,w=spectrum(lam);ph=np.exp(-1j*om*.35)
  frame((E@(w*ph)).real,(E@(1j*k*w*ph)).real).save(P/f'preview-{name}.png')
  if '--full' in sys.argv:
   folder=P/name;folder.mkdir(exist_ok=True)
   phase=np.exp(-1j*om[:,None]*times[None,:]);hs=(E@(w[:,None]*phase)).real;dh=(E@((1j*k*w)[:,None]*phase)).real
   st=time.monotonic()
   for i in range(frames):frame(hs[:,i],dh[:,i]).save(folder/f'frame-{i:03d}.png')
   out[name]={'frame_count':frames,'elapsed_s':time.monotonic()-st}
 frame(np.zeros_like(mesh_x),np.zeros_like(mesh_x)).save(P/'preview-flat.png')
 (P/'metrics.json').write_text(json.dumps({'size':[W,H],'camera_m':cam.tolist(),'target_m':target.tolist(),'focal_mm':43,'sensor_mm':34,'physical_duration_s':.5,'physical_sample_hz':238,'bands':out,'source_scale_m':1.5},indent=2))
 print(out)
