"""Standalone moving water receiver: analytic gravity-capillary modes, finite-sun radiometry.
Original public static maps remain unchanged. No private assets or sound."""
import argparse, hashlib, importlib.util, json, math, time
from pathlib import Path
import numpy as np
from scipy.stats import qmc
from scipy.ndimage import gaussian_filter
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
L=.16; DEPTH=.24; IOR=1.333; ANGLE=.00465; ABSORB=.0565
G=9.80665; RHO=998.2; SIGMA=.07273614
N=192; POWER=21; SEED=47; NATIVE_FPS=24; TIME_RATE=240; FRAMES=96
RENDER_N=576; EXPOSURE=3.0; FILL=.055
SOURCE=ROOT/'scripts/generate-water-caustics.py'
spec=importlib.util.spec_from_file_location('static_caustics',SOURCE)
old=importlib.util.module_from_spec(spec);spec.loader.exec_module(old)
MODES=np.array(old.MODES,dtype=np.float64);MODES[:,2]*=.5
KX=2*np.pi*MODES[:,0]/L;KY=2*np.pi*MODES[:,1]/L
K=np.hypot(KX,KY);OMEGA=np.sqrt((G*K+SIGMA/RHO*K**3)*np.tanh(K*DEPTH))

def wave(x,y,t,flat=False):
    z=np.zeros_like(x);hx=z.copy();hy=z.copy()
    if not flat:
        for kx,ky,a,p,w in zip(KX,KY,MODES[:,2],MODES[:,3],OMEGA):
            phase=kx*x+ky*y+p-w*t
            z+=a*np.cos(phase);hx-=a*kx*np.sin(phase);hy-=a*ky*np.sin(phase)
    return z,hx,hy

class RayCloud:
    """Cache deterministic spatial phase basis and finite-sun ray directions.
    Height and slopes are linear combinations of the same sine/cosine basis."""
    def __init__(self,power,seed):
        s=qmc.Sobol(4,scramble=True,seed=seed).random_base2(power)
        self.size=len(s);self.x=L*s[:,0];self.y=L*s[:,1]
        r=np.sin(ANGLE)*np.sqrt(s[:,2]);phi=2*np.pi*s[:,3]
        self.ix=r*np.cos(phi);self.iy=r*np.sin(phi);self.iz=-np.sqrt(1-r*r)
        self.basis=np.empty((16,self.size),dtype=np.float64)
        for i,(kx,ky,a,p) in enumerate(zip(KX,KY,MODES[:,2],MODES[:,3])):
            spatial=kx*self.x+ky*self.y+p
            self.basis[i]=a*np.cos(spatial);self.basis[i+8]=a*np.sin(spatial)
    def state(self,t):
        c=np.cos(OMEGA*t);s=np.sin(OMEGA*t)
        # sin(phase−ωt)=sin(phase)cos(ωt)−cos(phase)sin(ωt)
        coeff=np.stack([np.r_[c,s],np.r_[KX*s,-KX*c],np.r_[KY*s,-KY*c]])
        return coeff@self.basis
    def solve(self,t,n=N,flat=False,index=IOR,direct=False):
        z,hx,hy=wave(self.x,self.y,t,flat) if direct or flat else self.state(t)
        return self.trace(z,hx,hy,n,index)
    def trace(self,z,hx,hy,n,index):
        norm=np.sqrt(1+hx*hx+hy*hy);nx=-hx/norm;ny=-hy/norm;nz=1/norm
        ci=-(self.ix*nx+self.iy*ny+self.iz*nz);eta=1/index
        ct=np.sqrt(1-eta*eta*(1-ci*ci));a=eta*ci-ct
        tx=eta*self.ix+a*nx;ty=eta*self.iy+a*ny;tz=eta*self.iz+a*nz
        assert ci.min()>0 and tz.max()<0
        R=.5*(((ci-index*ct)/(ci+index*ct))**2+((index*ci-ct)/(index*ci+ct))**2)
        wi=ci/(nz*(-self.iz));wt=wi*(1-R)
        distance=(-DEPTH-z)/tz;assert distance.min()>0
        weight=wt*np.exp(-ABSORB*distance) if index!=1 else wt
        E=old.deposit(self.x+tx*distance,self.y+ty*distance,weight,n)*(n*n/self.size)
        inc=float(wi.mean());ref=float(np.mean(wi*R));absorb=float(np.mean(wt-weight));deposited=float(E.mean())
        norm_error=float(np.max(abs(tx*tx+ty*ty+tz*tz-1)))
        ledger=abs(inc-ref-absorb-deposited)
        assert ledger<1e-11 and norm_error<1e-12 and np.isfinite(E).all() and E.min()>=0
        return E,dict(incident=inc,reflected=ref,absorbed=absorb,deposited=deposited,closure=ledger,normError=norm_error,cv=float(E.std()/E.mean()),p95=float(np.percentile(E,95)),p99=float(np.percentile(E,99)),max=float(E.max()))

def flat_expected():
    q,w=np.polynomial.legendre.leggauss(64)
    ci=np.sqrt(1-np.sin(ANGLE)**2*(q+1)/2)
    ct=np.sqrt(1-(1-ci*ci)/IOR**2)
    R=.5*(((ci-IOR*ct)/(ci+IOR*ct))**2+((IOR*ci-ct)/(IOR*ci+ct))**2)
    return float(np.dot(w,(1-R)*np.exp(-ABSORB*DEPTH/ct))/2)

def albedo(n=RENDER_N):
    """Static authored ceramic reflectance, not measured texture or normal map."""
    rng=np.random.default_rng(52157)
    yy,xx=np.mgrid[:n,:n];x=(xx+.5)/n*4;y=(yy+.5)/n*4
    gx=np.minimum(x%1,1-x%1);gy=np.minimum(y%1,1-y%1)
    # 0.8 mm total grout across 40 mm tile width, 0.15 mm feather.
    joint=np.minimum(gx,gy);blend=np.clip((joint-.010)/.00375,0,1)
    blend=blend*blend*(3-2*blend)
    tile=rng.uniform(.91,1.09,size=(4,4))
    tint=tile[np.floor(y).astype(int),np.floor(x).astype(int)]
    grain=gaussian_filter(rng.normal(size=(n,n)),.65,mode='wrap')
    mottle=gaussian_filter(rng.normal(size=(n,n)),9.,mode='wrap');mottle/=mottle.std()
    fine=np.clip(1+.018*grain+.024*mottle,.85,1.15)
    ceramic=tint[...,None]*fine[...,None]*np.array([.32,.52,.57])
    grout=np.array([.19,.23,.24])*(1+.035*grain[...,None])
    return (blend[...,None]*ceramic+(1-blend[...,None])*grout).astype(np.float64)

def linear_to_srgb(v):return np.where(v<=.0031308,12.92*v,1.055*np.power(v,1/2.4)-.055)

def render(E,reflectance):
    # Pixel-center sample of the solved cell averages, periodic bilinear reconstruction.
    n=reflectance.shape[0];m=E.shape[0]
    coords=(np.arange(n)+.5)*m/n-.5
    i=np.floor(coords).astype(int);f=coords-i
    lo=np.mod(i,m);hi=np.mod(i+1,m)
    x=(1-f)[None,:]*E[np.ix_(lo,lo)]+f[None,:]*E[np.ix_(lo,hi)]
    y=(1-f)[None,:]*E[np.ix_(hi,lo)]+f[None,:]*E[np.ix_(hi,hi)]
    field=(1-f)[:,None]*x+f[:,None]*y
    radiance=reflectance*(field[...,None]+FILL)/np.pi
    scaled=radiance*EXPOSURE
    luminance=scaled@np.array([.2126,.7152,.0722])
    mapped=np.clip(scaled/(1+luminance[...,None]),0,1)
    return np.uint8(np.rint(255*linear_to_srgb(mapped)))

def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def write_png(path,rgb):Image.fromarray(rgb).save(path,optimize=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--preview',action='store_true')
    args=parser.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=True)
    reflectance=albedo();cloud=RayCloud(POWER if not args.preview else 19,SEED)
    frames=[0,17,47,95] if args.preview else range(FRAMES)
    ledger=[];times=[];maps=[]
    for i in frames:
        start=time.perf_counter();E,stats=cloud.solve(i/TIME_RATE);times.append(time.perf_counter()-start)
        write_png(out/f'frame-{i:03d}.png',render(E,reflectance))
        maps.append(E.astype(np.float32));ledger.append(dict(frame=i,physicalTime=i/TIME_RATE,**stats))
        if i%12==0 or args.preview:print(i,stats,flush=True)
    expected=flat_expected();write_png(out/'flat.png',render(np.full((N,N),expected),reflectance))
    if args.preview:return
    np.save(out/'irradiance.npy',np.array(maps),allow_pickle=False)
    # Direct-flat and n=1 controls on the actual independent sample cloud.
    flat,fl=cloud.solve(0,flat=True);unit,un=cloud.solve(.173,index=1)
    assert abs(fl['deposited']-expected)<1e-10
    assert abs(un['deposited']-un['incident'])<1e-11
    del cloud
    held=RayCloud(22,83);refinement=[]
    for i in [0,47,95]:
        native=np.array(maps[i],dtype=np.float64);ref,r=held.solve(i/TIME_RATE)
        def block(x):return x.reshape(N//2,2,N//2,2).mean(axis=(1,3))
        refinement.append(dict(frame=i,reference=r,l1=float(np.mean(abs(native-ref))/ref.mean()),l1Block2=float(np.mean(abs(block(native)-block(ref)))/ref.mean())))
    del held
    # Verify cached basis exactly against direct phase evaluation; measure same compute only.
    test=RayCloud(17,91);cached=[];direct=[];diff=[]
    for i in range(9):
        t=(i*11+.25)/TIME_RATE
        start=time.perf_counter();q=test.state(t);cached.append(time.perf_counter()-start)
        start=time.perf_counter();r=np.array(wave(test.x,test.y,t));direct.append(time.perf_counter()-start)
        diff.append(float(np.max(abs(q-r))))
    assert max(diff)<1e-13
    meta=dict(schema=1,sourceScriptSha256=sha(SOURCE),domainM=L,depthM=DEPTH,nWater=IOR,sourceHalfAngleRad=ANGLE,absorptionPerM=ABSORB,
        density=RHO,surfaceTension=SIGMA,gravity=G,modes=[[float(x) for x in mode]+[float(w/(2*np.pi))] for mode,w in zip(MODES,OMEGA)],
        slopeSum=float(np.sum(K*MODES[:,2])),maxModeSteepness=float(np.max(K*MODES[:,2])),slopeRms=float(np.sqrt(np.sum((K*MODES[:,2])**2)/2)),
        grid=N,rays=2**POWER,scrambleSeed=SEED,frames=FRAMES,fps=NATIVE_FPS,physicalTimeRate=TIME_RATE,size=RENDER_N,displayExposure=EXPOSURE,uniformFill=FILL,
        frameMetrics=ledger,flatExpected=expected,flatRayControl=fl,noIndexControl=un,refinement=refinement,
        peakClosure=max(x['closure'] for x in ledger),peakNormError=max(x['normError'] for x in ledger),medianSolveSeconds=float(np.median(times)),
        basisBenchmark=dict(rays=2**17,samples=9,cachedMedianSeconds=float(np.median(cached)),directMedianSeconds=float(np.median(direct)),maxAbsStateDifference=max(diff)))
    (out/'metrics.json').write_text(json.dumps(meta,indent=2)+'\n')
    print(json.dumps({k:v for k,v in meta.items() if k!='frameMetrics'},indent=2),flush=True)

if __name__=='__main__':main()
