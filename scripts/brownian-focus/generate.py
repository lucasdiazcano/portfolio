"""Deterministic scalar incoherent diffraction of uniform fluorescent sphere.
Requires NumPy, SciPy, Pillow. No network, no measured microscope claim.
"""
import numpy as np,time,json,hashlib,argparse
from pathlib import Path
from scipy.special import j0,j1,jn_zeros
from scipy.fft import rfftn,irfftn,next_fast_len
from scipy.interpolate import RectBivariateSpline
from numpy.polynomial.legendre import leggauss
from PIL import Image
NA=.65;lam=.53;nmed=1.333;R=.5;focus=np.arange(7)*.25

def radial(r,z,nq=128):
 u,w=leggauss(nq);u=(u+1)/2;w=w/2
 J=j0(2*np.pi*NA/lam*r[:,None]*u[None,:])
 ob=(2*np.pi*nmed/lam)*(np.sqrt(1-(NA/nmed*u)**2)-1)
 a=J@((2*u*w)[:,None]*np.exp(1j*ob[:,None]*np.asarray(z)[None,:]))
 return (np.pi*(NA/lam)**2)*abs(a)**2

def disk(radius,dx,m,sup=8):
 a=np.arange(-m,m+1)*dx;p=np.zeros((len(a),len(a)))
 for oy in (np.arange(sup)+.5)/sup-.5:
  for ox in (np.arange(sup)+.5)/sup-.5:
   p+=((a[:,None]+oy*dx)**2+(a[None,:]+ox*dx)**2<=radius*radius)
 if not p.sum():p[m,m]=1
 return p/p.sum()

def model(dx=.025,extent=8,nq=144,nz=24,sup=8,batched=True):
 m=int(np.ceil(R/dx))+1;M=int(round(extent/dx));N=2*M+1
 x=np.arange(-M,M+1)*dx;rr=np.hypot(x[:,None],x[None,:])
 r=np.linspace(0,rr.max(),int(np.ceil(rr.max()/.006))+1)
 zg,w=leggauss(nz);zg=R*zg;w=R*w
 radii=np.sqrt(R*R-zg*zg);weights=w*np.pi*radii*radii/(4*np.pi*R**3/3)
 z=(focus[:,None]+zg[None,:]).ravel()
 t0=time.perf_counter();rad=radial(r,z,nq);t_rad=time.perf_counter()-t0
 shape=(next_fast_len(N+2*m),)*2
 D=np.stack([rfftn(disk(a,dx,m,sup),shape) for a in radii])
 results=[];sigma=.514*lam/NA/2.355
 for i,f in enumerate(focus):
  acc=np.zeros((shape[0],shape[1]//2+1),complex);slow=np.zeros((N,N))
  for j,weight in enumerate(weights):
   P=np.interp(rr,r,rad[:,i*nz+j]);F=rfftn(P,shape)*D[j]*weight
   if batched:acc+=F
   else:slow+=irfftn(F,shape)[m:m+N,m:m+N]
  results.append(irfftn(acc,shape)[m:m+N,m:m+N] if batched else slow)
 G=np.exp(-rr*rr/(2*sigma*sigma))/(2*np.pi*sigma*sigma)
 Dm=np.einsum('i,ijk->jk',weights,D)
 baseline=irfftn(rfftn(G,shape)*Dm,shape)[m:m+N,m:m+N]
 return dict(I=np.array(results),baseline=baseline,x=x,dx=dx,extent=extent,focus=focus,radial_s=t_rad,time_s=time.perf_counter()-t0)

def sprites(o):
 pix=(np.arange(256)+.5-128)/60
 return np.array([RectBivariateSpline(o['x'],o['x'],p)(pix,pix) for p in o['I']])

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,required=True);parser.add_argument('--evidence',type=Path,required=True)
 args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True);args.evidence.mkdir(parents=True,exist_ok=True)
 o=model();S=sprites(o);assert S.min()>-1e-10
 peak=S[0].max();gain=250/peak
 rgba=np.zeros((256,256*7,4),np.uint8)
 for i,P in enumerate(S):
  tile=rgba[:,i*256:(i+1)*256];tile[:,:,:3]=248;tile[:,:,3]=np.round(np.clip(P*gain,0,255)).astype('u1')
 target=args.out/'focus-atlas.png';Image.fromarray(rgba,'RGBA').save(target,optimize=True)
 np.savez_compressed(args.evidence/'psf-sprites.npz',intensity=S.astype('f4'),focus_um=focus,px_per_um=60,wide_intensity=o['I'].astype('f4'),wide_x=o['x'],baseline=o['baseline'].astype('f4'))
 rr=np.linspace(0,2,400);a=2*np.pi*NA/lam*rr;expected=np.ones_like(a);expected[1:]=2*j1(a[1:])/a[1:];expected=expected**2;actual=radial(rr,np.array([0.]))[:,0]/(np.pi*(NA/lam)**2)
 zero=float(jn_zeros(1,1)[0]*lam/(2*np.pi*NA));airy_err=float(np.max(abs(actual-expected)))
 meta=dict(focus_um=focus.tolist(),size_px=256,px_per_um=60,lambda_um=lam,NA=NA,nmedium=nmed,radius_um=R,alpha_gain=float(gain),sprite_captured_fraction=(S.sum(axis=(1,2))/60**2).tolist(),wide_captured_fraction=(o['I'].sum(axis=(1,2))*o['dx']**2).tolist(),peak_ratio=(S.max(axis=(1,2))/peak).tolist(),core_seconds=o['time_s'],airy_first_zero_um=zero,airy_max_intensity_abs_error=airy_err,png_sha256=hashlib.sha256(target.read_bytes()).hexdigest())
 (args.out/'focus-optics.json').write_text(json.dumps(meta,indent=2)+'\n');print(json.dumps(meta,indent=2))
if __name__=='__main__':main()
