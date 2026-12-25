"""Scalar paraxial circular opaque disk diffraction by Babinet.
All optical lengths SI metres. Incident plane wave amplitude 1, no polarization,
finite source, or disk thickness. The reference is the unobstructed plane wave.
"""
from pathlib import Path
import json,time,resource,hashlib
import numpy as np
from scipy.special import roots_legendre,j0
from scipy.integrate import quad
from scipy.optimize import brentq,minimize_scalar
from PIL import Image
HERE=Path(__file__).resolve().parent
A=.5e-3; LAM=532e-9; ZS=np.array([.05,.12,.25])
@__import__('functools').lru_cache(None)
def gw(n):
    t,w=roots_legendre(n);return (t+1)/2,w/2

def field(r,z,n=256):
    r=np.asarray(r,float);flat=r.ravel();F=A*A/(LAM*z);t,w=gw(n)
    base=t*w*np.exp(1j*np.pi*F*t*t)
    result=np.empty(flat.size,complex)
    for i in range(0,len(flat),1024):
        x=flat[i:i+1024]/A
        ap=-1j*2*np.pi*F*np.exp(1j*np.pi*F*x*x)*(j0(2*np.pi*F*x[:,None]*t)@base)
        result[i:i+1024]=1-ap
    return result.reshape(r.shape)

def angular_oracle(r,z,n=192,m=1024):
    F=A*A/(LAM*z);x=r/A;t,w=gw(n)
    phi=np.arange(m)*2*np.pi/m
    # Actual two-dimensional midpoint angular integral of scalar aperture kernel.
    phi_mean=np.exp(-2j*np.pi*F*x*t[:,None]*np.cos(phi)).mean(axis=1)
    ap=-1j*2*np.pi*F*np.exp(1j*np.pi*F*x*x)*np.sum(t*w*np.exp(1j*np.pi*F*t*t)*phi_mean)
    return 1-ap

def adaptive_oracle(r,z):
    F=A*A/(LAM*z);x=r/A
    def fun(t):return t*np.exp(1j*np.pi*F*t*t)*j0(2*np.pi*F*x*t)
    integral=quad(lambda t:fun(t).real,0,1,epsabs=1e-12,epsrel=1e-12,limit=1000)[0]+1j*quad(lambda t:fun(t).imag,0,1,epsabs=1e-12,epsrel=1e-12,limit=1000)[0]
    return 1+1j*2*np.pi*F*np.exp(1j*np.pi*F*x*x)*integral

def rayleigh_sommerfeld_oracle(r,z,n=192,m=1024):
    """Separate scalar RS impulse response *not* used in Fresnel screen fields.
    Check approximation limitations at large r. Exact free plane wave=1 after
    removal of exp(ikz) carrier. Uses stable optical path ΔR=(R²−z²)/(R+z).
    """
    t,w=gw(n);phi=np.arange(m)*2*np.pi/m;k=2*np.pi/LAM
    rho=A*t[:,None]
    transverse2=r*r+rho*rho-2*r*rho*np.cos(phi)
    rr=np.sqrt(z*z+transverse2);dr=transverse2/(rr+z)
    h=z/(1j*LAM*rr*rr)*(1+1j/(k*rr))*np.exp(1j*k*dr)
    ap=2*np.pi*A*A*np.sum(t*w*h.mean(axis=1))
    return 1-ap

def characterize(z):
    scale=LAM*z/A
    r=np.linspace(0,1.5*scale,1000);I=abs(field(r,z))**2
    crossing=np.flatnonzero(I<.5)[0]
    f=lambda rr:float(abs(field(rr,z))**2)
    half=brentq(lambda rr:f(rr)-.5,r[crossing-1],r[crossing],xtol=1e-15)
    mins=np.flatnonzero((I[1:-1]<I[:-2])&(I[1:-1]<I[2:]))+1
    m=mins[0];mn=minimize_scalar(f,bounds=(r[m-1],r[m+1]),method='bounded',options={'xatol':1e-15})
    return {'screen_z_m':float(z),'Fresnel_number':float(A*A/(LAM*z)),'center_intensity':f(0), 'central_spot_FWHM_m':2*half,'first_minimum_radius_m':float(mn.x),'first_minimum_intensity':float(mn.fun),'approx_J0_first_min_m':.3827398748*scale}

def validate():
    rng=np.random.default_rng(82);held=np.r_[0.,A*.05,A*.5,A,A*2,A*4,A*6,rng.uniform(0,.003,20)]
    conv=[];oracles=[];rs=[]
    for z in ZS:
        ref=field(held,z,512);center=np.exp(1j*np.pi*A*A/(LAM*z))
        assert abs(field(0.,z)-center)<1e-11
        for n in (32,64,128,256):
            u=field(held,z,n);err=float(np.max(abs(u-ref)));conv.append({'z_m':float(z),'nodes':n,'max_complex_abs_error':err})
        assert conv[-1]['max_complex_abs_error']<1e-10
        for r in held[::3]:
            u=field(r,z);v=angular_oracle(r,z);a=adaptive_oracle(r,z)
            oracles.append({'z_m':float(z),'r_m':float(r),'angular_error':float(abs(u-v)),'adaptive_error':float(abs(u-a))})
        for r in (0.,.0001,.0005,.0012,.002,.003):
            u=field(r,z);v=rayleigh_sommerfeld_oracle(r,z)
            rs.append({'z_m':float(z),'r_m':r,'fresnel_intensity':float(abs(u)**2),'RS_scalar_intensity':float(abs(v)**2),'intensity_abs_difference':float(abs(abs(u)**2-abs(v)**2))})
    assert max(max(a['angular_error'],a['adaptive_error']) for a in oracles)<1e-10
    # Actual equal 257×257 field for performance witness. Candidate includes
    # radial table evaluation + complex interpolation (no hidden precomputed data).
    g=np.linspace(-.0012,.0012,257);x,y=np.meshgrid(g,g);r=np.hypot(x,y);radial=np.arange(0,.0030001,.25e-6)
    metrics=[]
    for z in ZS:
        aa=[];bb=[]
        _=field(r[:3],z)
        for _ in range(3):
            t=time.perf_counter();a=field(r,z);aa.append(time.perf_counter()-t)
            t=time.perf_counter();u=field(radial,z);b=np.interp(r,radial,u.real)+1j*np.interp(r,radial,u.imag);bb.append(time.perf_counter()-t)
        err=float(np.max(abs(a-b)));Ierr=float(np.max(abs(abs(a)**2-abs(b)**2)))
        metrics.append({'z_m':float(z),'direct_s':aa,'radial_including_build_s':bb,'speedup':float(np.median(aa)/np.median(bb)),'max_complex_abs_error':err,'max_intensity_abs_error':Ierr})
        assert Ierr<.002
    return {'quadrature_convergence':conv,'independent_oracles':oracles,'scalar_RS_approximation_control':rs,'benchmark':metrics}

def display(I):
    # Fixed exposure: linear intensity to neutral sRGB; unit unobstructed
    # intensity maps to linear 0.5, peaks above 2 clip. Not a green laser photo.
    lin=np.clip(I/2,0,1)
    rgb=np.where(lin<=.0031308,12.92*lin,1.055*lin**(1/2.4)-.055)
    return Image.fromarray(np.rint(rgb*255).astype(np.uint8),'L').convert('RGB')
def main():
    start=time.perf_counter();r=np.arange(0,.0030001,.25e-6);U=np.array([field(r,z) for z in ZS]);I=abs(U)**2
    metrics={'params':{'disk_radius_m':A,'wavelength_m':LAM,'z_m':ZS.tolist(),'r_max_m':float(r[-1]),'radial_step_m':float(r[1]),'n':256},'spot':[characterize(z) for z in ZS],'linear_intensity_peak':float(I.max())}
    data=HERE/'radial.npz';np.savez_compressed(data,r_m=r,z_m=ZS,real=U.real,imag=U.imag,intensity=I,radius_m=A,wavelength_m=LAM)
    # Small JS-ready data: 0.5µm spacing, values normalized to actual incident
    # intensity (NOT per-pattern normalization), 6 decimals; no private data.
    jsondata={'radius_mm':A*1000,'wavelength_nm':LAM*1e9,'step_mm':float(r[2]*1000),'r_max_mm':float(r[-1]*1000),'screens':[{'distance_mm':float(z*1000),'intensity':np.round(ii[::2],6).tolist()} for z,ii in zip(ZS,I)]}
    (HERE/'radial.json').write_text(json.dumps(jsondata,separators=(',',':'))+'\n')
    photos=[]
    for j,z in enumerate(ZS):
        for name,extent in [('full',.0012),('macro',.00015)]:
            g=np.linspace(-extent,extent,601);x,y=np.meshgrid(g,g);rr=np.hypot(x,y)
            E=np.interp(rr,r,U[j].real)+1j*np.interp(rr,r,U[j].imag);img=abs(E)**2
            path=HERE/f'poisson-{int(z*1000)}-{name}.png';display(img).save(path)
            photos.append({'file':path.name,'extent_m':extent,'center_intensity':float(img[300,300]),'min':float(img.min()),'max':float(img.max()),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
    metrics['images']=photos;print('FIELDS ready',flush=True)
    metrics.update(validate());metrics['elapsed_s']=time.perf_counter()-start;metrics['peak_rss_kib']=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    metrics['data_sha256']=hashlib.sha256(data.read_bytes()).hexdigest()
    (HERE/'metrics.json').write_text(json.dumps(metrics,indent=2)+'\n');print(json.dumps(metrics,indent=2),flush=True)
if __name__=='__main__':main()
