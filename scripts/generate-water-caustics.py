"""Original standalone portfolio water illumination; no dependency on private engines."""
import numpy as np,time,json,hashlib,os
from pathlib import Path
from scipy.stats import qmc
from PIL import Image
L=.16;IOR=1.333;ANGLE=.00465;ABSORB=.0565;DEPTHS=(.04,.12,.24);N=256
MODES=[(1,2,.0020,.41),(2,1,.0019,1.73),(2,-1,.0012,3.12),(1,-2,.0016,4.92),(3,1,.0006,2.27),(-2,3,.00045,5.7),(3,-2,.00038,.86),(1,1,.0009,3.73)]
DLEVELS=np.array([0,.25,.6,1.,1.7,3.,5.,8.])
COLORS=np.array([[5,14,28],[13,36,58],[29,72,98],[46,105,133],[77,150,168],[136,196,210],[211,236,239],[255,251,233]],float)
def wave(x,y,flat=False):
 z=np.zeros_like(x);hx=z.copy();hy=z.copy()
 if not flat:
  for kx,ky,a,p in MODES:
   kx,ky=2*np.pi*kx/L,2*np.pi*ky/L;s=kx*x+ky*y+p
   z+=a*np.cos(s);hx-=a*kx*np.sin(s);hy-=a*ky*np.sin(s)
 return z,hx,hy
def trace(s,flat=False,ior=IOR):
 x=L*s[:,0];y=L*s[:,1];z,hx,hy=wave(x,y,flat)
 r=np.sin(ANGLE)*np.sqrt(s[:,2]);phi=2*np.pi*s[:,3];ix=r*np.cos(phi);iy=r*np.sin(phi);iz=-np.sqrt(1-r*r)
 norm=np.sqrt(1+hx*hx+hy*hy);nx=-hx/norm;ny=-hy/norm;nz=1/norm
 ci=-(ix*nx+iy*ny+iz*nz);eta=1/ior;ct=np.sqrt(1-eta*eta*(1-ci*ci));a=eta*ci-ct
 tx=eta*ix+a*nx;ty=eta*iy+a*ny;tz=eta*iz+a*nz
 assert ci.min()>0 and tz.max()<0
 R=.5*(((ci-ior*ct)/(ci+ior*ct))**2+((ior*ci-ct)/(ior*ci+ct))**2)
 wi=ci/(nz*(-iz));wt=wi*(1-R)
 return x,y,z,tx,ty,tz,wi,wt,R
def deposit(x,y,w,n=N):
 u=np.mod(x,L)*n/L-.5;v=np.mod(y,L)*n/L-.5
 i=np.floor(u).astype('int32');j=np.floor(v).astype('int32');fx=u-i;fy=v-j
 out=np.zeros(n*n)
 for di,dj,a in ((0,0,(1-fx)*(1-fy)),(1,0,fx*(1-fy)),(0,1,(1-fx)*fy),(1,1,fx*fy)):
  ind=((j+dj)%n)*n+(i+di)%n;out+=np.bincount(ind,weights=w*a,minlength=n*n)
 return out.reshape(n,n)
def run(power,seed,flat=False,ior=IOR,chunk=17,n=N):
 size=2**power; sampler=qmc.Sobol(4,scramble=True,seed=seed);maps=np.zeros((3,n,n));incident=0.;reflected=0.;transmitted=0.;absorbed=np.zeros(3);normerr=0.;t0=time.perf_counter()
 for offset in range(0,size,2**min(chunk,power)):
  s=sampler.random(min(size-offset,2**min(chunk,power)));x,y,z,tx,ty,tz,wi,wt,R=trace(s,flat,ior)
  incident+=wi.sum();reflected+=(wi*R).sum();transmitted+=wt.sum()
  normerr=max(normerr,float(np.max(abs(np.sqrt(tx*tx+ty*ty+tz*tz)-1))))
  for i,depth in enumerate(DEPTHS):
   t=(-depth-z)/tz;assert t.min()>0
   weight=wt*np.exp(-ABSORB*t) if ior!=1 else wt
   absorbed[i]+=(wt-weight).sum()
   maps[i]+=deposit(x+tx*t,y+ty*t,weight,n)
 maps*=n*n/size;incident/=size;reflected/=size;transmitted/=size;absorbed/=size
 recv=maps.mean(axis=(1,2));metric={'power':power,'seed':seed,'flat':flat,'chunk_power':chunk,'seconds':time.perf_counter()-t0,'incident':incident,'reflected':reflected,'transmitted':transmitted,'absorbed':absorbed.tolist(),'deposited':recv.tolist(),'max_ledger_abs':float(np.max(abs(incident-reflected-absorbed-recv))),'norm_error':normerr}
 assert metric['max_ledger_abs']<1e-11 and np.isfinite(maps).all() and maps.min()>=0
 return maps,metric
def block_mean(m,factor):
 return m.reshape(3,N//factor,factor,N//factor,factor).mean(axis=(2,4))
def compare(a,b):
 return {str(N//f):[float(np.mean(abs(x-y))/np.mean(y)) for x,y in zip(block_mean(a,f),block_mean(b,f))] for f in (1,2,4,8)}
def rgb(E):
 return np.uint8(np.stack([np.interp(E,DLEVELS,COLORS[:,k]) for k in range(3)],axis=-1)+.5)
def paths(flat=False):
 x=np.linspace(.005,L-.005,13);y=np.zeros_like(x)
 # center vertical ray, exact same tracer with angular radius zero
 s=np.stack([x/L,y,np.zeros_like(x),np.zeros_like(x)],axis=1)
 x,y,z,tx,ty,tz,wi,wt,R=trace(s,flat)
 return [{'surface_m':[float(x[k]),0.,float(z[k])],'direction_water':[float(tx[k]),float(ty[k]),float(tz[k])],'fresnel_T':float(1-R[k]),'receivers':[{'depth_m':d,'xyz_m':[float(x[k]+tx[k]*(-d-z[k])/tz[k]),float(ty[k]*(-d-z[k])/tz[k]),-d]} for d in DEPTHS]} for k in range(len(x))]
def main():
 out=Path(os.environ.get('CAUSTIC_OUTPUT','/tmp/portfolio-water-caustics'));out.mkdir(exist_ok=True,parents=True)
 # exact same sample sequence, compare bounded memory against nonchunked arithmetic at 2^18
 full,fullm=run(18,19,chunk=18);stream,streamm=run(18,19,chunk=15)
 assert np.max(abs(full-stream))<1e-10
 # independent seed and refinement with equal pixel footprints. Store maps for reproducibility.
 a,ma=run(21,47);b,mb=run(21,83);c,mc=run(23,47);d,md=run(23,83)
 flat,mf=run(22,47,True);unit,mu=run(20,47,False,1.)
 avg=(c+d)/2
 stats={'schema':1,'domain_m':L,'n_water':IOR,'wavelength_nm':550,'source_halfangle_rad':ANGLE,'absorption_m_inv':ABSORB,'depths_m':DEPTHS,'wave_modes':MODES,'grid':N,'palette_levels':DLEVELS.tolist(),'palette_rgb':COLORS.astype(int).tolist(),'full_vs_stream_max':float(np.max(abs(full-stream))),'full_vs_stream_times':[fullm['seconds'],streamm['seconds']],'seed_l1_p21':compare(a,b),'seed_l1_p23':compare(c,d),'refinement_l1':compare((a+b)/2,avg),'ripple_ledger':[mc,md],'flat_ledger':mf,'no_index_control':mu,'profile':[],'paths':paths(),'flat_paths':paths(True),'samples':[]}
 px=np.linspace(0,L,101);pz,_,_=wave(px,np.zeros_like(px));stats['profile']=np.stack((px,pz),axis=1).tolist()
 g,w=np.polynomial.legendre.leggauss(64);cosi=np.sqrt(1-np.sin(ANGLE)**2*(g+1)/2);ct=np.sqrt(1-(1-cosi*cosi)/IOR**2);rf=.5*(((cosi-IOR*ct)/(cosi+IOR*ct))**2+((IOR*cosi-ct)/(IOR*cosi+ct))**2)
 for i,depth in enumerate(DEPTHS):
  expected=float(np.dot(w,(1-rf)*np.exp(-ABSORB*depth/ct))/2)
  item={'depth_m':depth,'analytic_flat':expected,'flat_actual_error':float(abs(flat[i].mean()-expected)),'maps':[]}
  for label,F in [('ripple',avg[i]),('flat',np.full_like(avg[i],expected))]:
   name=f'{label}-{int(depth*100):02d}cm.png';f=out/name;Image.fromarray(rgb(F)).save(f,optimize=True)
   np.save(out/(name[:-4]+'.npy'),F)
   if label=='ripple':
    incident=(mc['incident']+md['incident'])/2;reflected=(mc['reflected']+md['reflected'])/2;absorbed=(mc['absorbed'][i]+md['absorbed'][i])/2;deposited=float(F.mean())
   else:incident=1.;reflected=float(np.dot(w,rf)/2);deposited=expected;absorbed=incident-reflected-deposited
   item['maps'].append({'kind':label,'file':name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'bytes':f.stat().st_size,'mean':float(F.mean()),'p95':float(np.percentile(F,95)),'p99':float(np.percentile(F,99)),'CV':float(F.std()/F.mean()),'incident':incident,'reflected':reflected/incident,'absorbed':absorbed/incident,'deposited':deposited/incident,'display_clipped_fraction':float(np.mean(F>8))})
  stats['samples'].append(item)
 (out/'metrics.json').write_text(json.dumps(stats,indent=2));print(json.dumps({k:stats[k] for k in ('seed_l1_p21','seed_l1_p23','refinement_l1','full_vs_stream_max','full_vs_stream_times','samples')},indent=2))
if __name__=='__main__':main()
