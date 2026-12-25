"""Exact projective floor texture-sampling witness. Unlit albedo diagnostic."""
import numpy as np,time,json,hashlib,io
from PIL import Image
from scipy.stats import qmc
from pathlib import Path
ASSET=Path('floor_tiles_02_diff_1k.jpg')
OUTDIR=Path('texture-filtering-output')
HASH='05988d474ecb1f9cd48e65d978db88212252ef8b5af8ed3833395c1f86b2b469'
W,H=256,160;HEIGHT=1.25;VFOV=26.;PERIOD=2.
def srgb_decode(a):return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def srgb_encode(a):a=np.clip(a,0,1);return np.where(a<=.0031308,12.92*a,1.055*a**(1/2.4)-.055)
def load_tex():
 raw=ASSET.read_bytes();assert hashlib.sha256(raw).hexdigest()==HASH
 return srgb_decode(np.asarray(Image.open(io.BytesIO(raw)).convert('RGB'),np.float32)/255)
def pyramids(t):
 levels=[t]
 while t.shape[0]>1:
  n=t.shape[0];t=t.reshape(n//2,2,n//2,2,3).mean(axis=(1,3));levels.append(t)
 return levels
def grid(w=W,h=H):return np.meshgrid(np.arange(w)+.5,np.arange(h)+.5)
def project(px,py,pitch,offset,w=W,h=H,deriv=False):
 p=np.radians(pitch);s=2*np.tan(np.radians(VFOV/2))/h
 X=(px-w/2)*s;Y=(h/2-py)*s
 den=np.sin(p)-Y*np.cos(p);assert np.all(den>0)
 T=HEIGHT/den
 U=(offset[0]+T*X)/PERIOD;V=(offset[1]+T*(np.cos(p)+Y*np.sin(p)))/PERIOD
 if not deriv:return U,V
 k=1024/PERIOD
 jxx=T*s*k;jxy=-HEIGHT*np.cos(p)*X/den**2*s*k;jyy=-HEIGHT/den**2*s*k
 # singular dimensions, direction in texture texels
 a=jxx*jxx+jxy*jxy;b=jxy*jyy;c=jyy*jyy
 disc=np.sqrt((a-c)**2+4*b*b)
 major=np.sqrt(np.maximum(0,(a+c+disc)*.5));minor=abs(jxx*jyy)/major
 ang=.5*np.arctan2(2*b,a-c)
 return U,V,major,minor,np.cos(ang),np.sin(ang)
def bilinear(t,u,v):
 n=t.shape[0];x=(u%1)*n-.5;y=(v%1)*n-.5
 a=np.floor(x).astype(np.int32);b=np.floor(y).astype(np.int32)
 dx=(x-a).astype(np.float32)[...,None];dy=(y-b).astype(np.float32)[...,None]
 return (t[b%n,a%n]*(1-dx)+t[b%n,(a+1)%n]*dx)*(1-dy)+(t[(b+1)%n,a%n]*(1-dx)+t[(b+1)%n,(a+1)%n]*dx)*dy
def nearest(t,u,v):
 n=t.shape[0];return t[np.floor((v%1)*n).astype(int),np.floor((u%1)*n).astype(int)]
def trilinear(levels,u,v,lod):
 lod=np.clip(lod,0,len(levels)-1);lo=np.floor(lod).astype(int);hi=np.minimum(lo+1,len(levels)-1);f=lod-lo
 out=np.zeros(u.shape+(3,),np.float32)
 for j,t in enumerate(levels):
  wt=(lo==j)*(1-f)+(hi==j)*f; m=wt>0
  if np.any(m):out[m]+=bilinear(t,u[m],v[m])*wt[m,None]
 return out
def methods(levels,pitch,offset,w=W,h=H):
 px,py=grid(w,h);u,v,major,minor,ex,ey=project(px,py,pitch,offset,w,h,True)
 out={};times={}
 for name,fn in [('nearest',lambda:nearest(levels[0],u,v)),('bilinear',lambda:bilinear(levels[0],u,v)),('isotropic',lambda:trilinear(levels,u,v,np.log2(np.maximum(1,major))))]:
  t=time.perf_counter();out[name]=fn();times[name]=time.perf_counter()-t
 t=time.perf_counter()
 # Approximate footprint: major axis box of adaptive taps; each tap circular trilinear.
 nt=np.clip(np.ceil(major/np.maximum(1,minor)).astype(int),1,16)
 lod=np.log2(np.maximum.reduce([np.ones_like(minor),minor,major/nt]))
 val=np.zeros(u.shape+(3,),np.float32)
 for j in range(nt.max()):
  m=j<nt;shift=((j+.5)/nt[m]-.5)*major[m]/1024
  val[m]+=trilinear(levels,u[m]+shift*ex[m],v[m]+shift*ey[m],lod[m])/nt[m,None]
 out['anisotropic']=val;times['anisotropic']=time.perf_counter()-t
 return out,times,dict(major=major,minor=minor,taps=nt)
def reference(t,pitch,offset,side=32,w=W,h=H,seed=None,indices=None):
 # Independent exact ray evaluation at each subpixel point; no derivatives or mips.
 # Regular grid if seed=None, otherwise independent scrambled Sobol sequence of side² points.
 if seed is None:
  x=(np.arange(side)+.5)/side-.5
  shifts=np.stack(np.meshgrid(x,x),-1).reshape(-1,2)
 else:
  assert int(np.log2(side))*2==np.log2(side*side)
  shifts=qmc.Sobol(2,scramble=True,seed=seed).random_base2(int(np.log2(side*side)))-.5
 px,py=grid(w,h)
 if indices is not None:px=px.ravel()[indices];py=py.ravel()[indices]
 out=np.zeros(px.shape+(3,),np.float64)
 for dx,dy in shifts:
  u,v=project(px+dx,py+dy,pitch,offset,w,h)
  out+=bilinear(t,u,v)
 return out/len(shifts)
def errors(x,r):
 z=x-r;return dict(mae=float(np.mean(abs(z))),rmse=float(np.sqrt(np.mean(z*z))),p95_abs=float(np.quantile(abs(z),.95)))
def main(save=False):
 t=load_tex();mip=pyramids(t);out={};images={};positions=[(.13,-.07),(.137,-.074)]
 assert np.max(abs(mip[-1][0,0]-t.mean((0,1),dtype=np.float64)))<1e-6
 for pitch in (17,30,55):
  row={};pair=[]
  for j,offset in enumerate(positions):
   a,tm,foot=methods(mip,pitch,offset)
   st=time.perf_counter();r16=reference(t,pitch,offset,16);r32=reference(t,pitch,offset,32,seed=431+j);refsec=time.perf_counter()-st
   metric={k:errors(v,r32) for k,v in a.items()}
   row[str(j)]=dict(metrics=metric,reference_16_vs_32=errors(r16,r32),times=tm,ref_seconds=refsec,anisotropy_max=float(np.max(foot['major']/foot['minor'])),major_max_tex=float(foot['major'].max()),minor_max_tex=float(foot['minor'].max()),taps_max=int(foot['taps'].max()),taps_mean=float(foot['taps'].mean()),far_metrics={k:errors(v[:H//3],r32[:H//3]) for k,v in a.items()})
   pair.append((a,r32));images[(pitch,j)]={**a,'reference':r32}
   print('CASE',pitch,j,json.dumps(row[str(j)]),flush=True)
  row['temporal_difference_error']={k:errors(pair[1][0][k]-pair[0][0][k],pair[1][1]-pair[0][1]) for k in pair[0][0]}
  out[str(pitch)]=row
  print('TEMP',pitch,json.dumps(row['temporal_difference_error']),flush=True)
 if save:
  from pathlib import Path
  p=OUTDIR;p.mkdir(exist_ok=True)
  for (pitch,j),x in images.items():
   for name,a in x.items():
    im=Image.fromarray(np.rint(srgb_encode(a)*255).astype(np.uint8))
    im.save(p/f'pitch{pitch}-offset{j}-{name}.png')
  (p/'metrics.json').write_text(json.dumps(out,indent=2))
 return out,images
def final_native(save=False,w=512,h=320,refside=16,verify_side=32):
 t=load_tex();mip=pyramids(t);positions=[(.13,-.07),(.137,-.074)]
 p=OUTDIR;metrics={};images={}
 for pitch in (17,30,55):
  a,tm,foot=methods(mip,pitch,positions[0],w,h)
  start=time.perf_counter();r=reference(t,pitch,positions[0],refside,w,h)
  fullref=time.perf_counter()-start
  # Independent held-out sample indices per angle, including far-band coverage.
  rng=np.random.default_rng(9843+pitch);inds=rng.choice(w*h,size=min(12000,w*h),replace=False)
  a2,tm2,_=methods(mip,pitch,positions[1],w,h)
  r1d=reference(t,pitch,positions[0],verify_side,w,h,seed=901,indices=inds)
  r2d=reference(t,pitch,positions[1],verify_side,w,h,seed=932,indices=inds)
  r2s=reference(t,pitch,positions[1],refside,w,h,indices=inds)
  def sub(x):return x.reshape(-1,3)[inds]
  row=dict(width=w,height=h,pitch_deg=pitch,mean_taps=float(foot['taps'].mean()),max_taps=int(foot['taps'].max()),max_anisotropy=float((foot['major']/foot['minor']).max()),max_major_tex=float(foot['major'].max()),max_minor_tex=float(foot['minor'].max()),
   reference_samples=refside**2,heldout_reference_samples=verify_side**2,heldout_pixels=len(inds),reference_sec=fullref,method_seconds=tm,
   whole={k:errors(v,r) for k,v in a.items()},far={k:errors(v[:h//3],r[:h//3]) for k,v in a.items()},
   reference_convergence=errors(sub(r),r1d),heldout_reference_convergence=errors(r2s,r2d),
   heldout={k:errors(sub(v),r2d) for k,v in a2.items()},
   temporal_delta_heldout={k:errors(sub(a2[k]-a[k]),r2d-r1d) for k in a})
  metrics[str(pitch)]=row;images[pitch]={**a,'reference':r}
  if save:
   p.mkdir(exist_ok=True)
   for k,v in images[pitch].items():Image.fromarray(np.rint(srgb_encode(v)*255).astype('uint8')).save(p/f'native-{w}x{h}-pitch{pitch}-{k}.webp',lossless=True)
  print('NATIVE',pitch,json.dumps(row),flush=True)
 if save:(p/f'native-{w}x{h}-metrics.json').write_text(json.dumps(metrics,indent=2))
 return metrics,images
if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--texture',type=Path,required=True,help='Official CC0 Floor Tiles 02 1K diffuse JPEG; checksum verified')
 parser.add_argument('--output',type=Path,default=OUTDIR)
 parser.add_argument('--width',type=int,default=640);parser.add_argument('--height',type=int,default=400)
 args=parser.parse_args();ASSET=args.texture;OUTDIR=args.output
 final_native(save=True,w=args.width,h=args.height)

