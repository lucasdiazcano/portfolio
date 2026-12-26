"""Incoherent uniform angular disk average of the public scalar Fresnel model."""
from pathlib import Path
import argparse,importlib.util,time,json,hashlib
import numpy as np
from scipy.special import roots_legendre
from PIL import Image
def load_base(path):
 spec=importlib.util.spec_from_file_location('poisson_base',str(path));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def nodes(n):
 g,w=roots_legendre(n);return (g+1)/2,w/2
def average(r,b,rb,I,n=128):
 r=np.asarray(r,float);shape=r.shape;r=r.ravel();out=np.empty_like(r)
 if b==0:return np.interp(r,rb,I).reshape(shape)
 if r.max()+b>rb[-1]+1e-14:raise ValueError('radial table would extrapolate')
 u,v=nodes(n);theta=np.pi*u
 for i in range(0,len(r),1024):
  R=r[i:i+1024];qmax=np.maximum(b-R,0);q=qmax[:,None]*u;full=2/b**2*qmax*np.sum(np.interp(q,rb,I)*q*v,axis=1)
  lo=abs(R-b);hi=R+b;half=(hi-lo)/2;mid=(hi+lo)/2;q=mid[:,None]+half[:,None]*np.cos(theta)
  den=2*R[:,None]*q;cos=np.divide(q*q+R[:,None]**2-b*b,den,out=np.zeros_like(q),where=den>0)
  part=2/(np.pi*b*b)*half*np.sum(np.interp(q,rb,I)*q*np.arccos(np.clip(cos,-1,1))*np.sin(theta)*np.pi*v,axis=1)
  out[i:i+len(R)]=full+part
 return out.reshape(shape)
def direct(r,b,rb,I,n=128,phi_n=512):
 u,v=nodes(n);s=b*np.sqrt(u);phi=np.arange(phi_n)*2*np.pi/phi_n
 return np.array([np.sum(v*np.interp(np.sqrt(np.maximum(0,r0*r0+s[:,None]**2-2*r0*s[:,None]*np.cos(phi))),rb,I).mean(axis=1))for r0 in r])
def main(basepath,out):
 out.mkdir(parents=True,exist_ok=True);p=load_base(basepath);rng=np.random.default_rng(31);st=time.perf_counter()
 rb=np.arange(0,.0005000001,.0625e-6);r=np.arange(0,.0002130001,.125e-6);rp=np.arange(0,.0001500001,.5e-6);assert len(rp)==301
 grid=np.linspace(-.00015,.00015,601);X,Y=np.meshgrid(grid,grid);R=np.hypot(X,Y);cases=[];qa=[]
 for z in p.ZS:
  I=abs(p.field(rb,z,n=256))**2
  for alpha in [.0002,.0006,.001]:
   b=float(alpha*z);held=np.r_[0.,min(b,.00015)/2,min(b,.000212),.00015,.000212,rng.uniform(0,.000213,12)];held=held[held+b<=rb[-1]]
   t=time.perf_counter();profile=average(r,b,rb,I);sec=time.perf_counter()-t;ref=average(held,b,rb,I,256);n64=average(held,b,rb,I,64);n128=average(held,b,rb,I,128);polar=direct(held,b,rb,I);coarse=average(held,b,rb[::2],I[::2],256);const=average(held,b,rb,np.ones_like(I),128)
   q,w=nodes(256);center=float(2*np.sum(abs(p.field(b*q,z,n=512))**2*q*w));img=np.interp(R,r,profile);pix=p.display(img);name=f'poisson-{int(round(z*1000))}-source-{int(round(alpha*1e4)):02d}-macro.webp';path=out/name;pix.save(path,lossless=True,method=6);assert np.array_equal(np.asarray(pix),np.asarray(Image.open(path).convert('RGB')))
   vals=average(rp,b,rb,I);rr={'distanceMm':int(round(z*1000)),'angularMrad':round(alpha*1000,2),'macroImage':name,'blurUm':round(b*1e6,8),'centerIntensity':float(vals[0]),'radial':[{'radiusUm':round(float(a*1e6),6),'intensity':round(float(v),8)}for a,v in zip(rp,vals)]};cases.append(rr)
   metrics={'distance_mm':rr['distanceMm'],'angular_radius_mrad':rr['angularMrad'],'shift_radius_um':b*1e6,'center_exact':center,'center_numeric':rr['centerIntensity'],'center_abs_error':abs(vals[0]-center),'quadrature_64_max_error':float(abs(n64-ref).max()),'quadrature_128_max_error':float(abs(n128-ref).max()),'polar_independent_max_error':float(abs(polar-ref).max()),'radial_table_half_density_max_error':float(abs(coarse-ref).max()),'constant_kernel_max_error':float(abs(const-1).max()),'profile_interp_max_error':float(abs(np.interp(held,r,profile)-ref).max()),'profile_seconds':sec,'image_sha256':hashlib.sha256(path.read_bytes()).hexdigest()};qa.append(metrics);print(metrics,flush=True)
   assert metrics['center_abs_error']<1e-5 and metrics['constant_kernel_max_error']<1e-8 and metrics['polar_independent_max_error']<1e-5 and metrics['profile_interp_max_error']<1e-4
 data={'wavelengthNm':532,'diskRadiusMm':.5,'angularSource':'uniform incoherent circular disk of paraxial incident directions; shared intensity normalized to unblocked incident intensity','cases':cases};(out/'poissonCoherenceData.json').write_text(json.dumps(data,separators=(',',':'))+'\n');(out/'finite-source-metrics.json').write_text(json.dumps({'cases':qa,'elapsed_s':time.perf_counter()-st,'base_source_sha256':hashlib.sha256(basepath.read_bytes()).hexdigest(),'scope':'Scalar paraxial, monochromatic, spatially incoherent angular uniform source, no spectral spread or camera effects. Numerical radial solid-angle average, no arbitrary image blur.'},indent=2)+'\n')
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--base',type=Path,default=Path(__file__).with_name('poisson.py'));a.add_argument('--out',type=Path,required=True);b=a.parse_args();main(b.base,b.out)
