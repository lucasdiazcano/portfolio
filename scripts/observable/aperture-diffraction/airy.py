"""Ideal paraxial scalar circular-pupil Airy intensity. SI optical units,
public-only fresh data. Does not claim physical aberrated lens PSF."""
from pathlib import Path
import json,time,resource,hashlib
import numpy as np
from scipy.special import j0,j1,jn_zeros,roots_legendre
from scipy.integrate import quad
from scipy.optimize import brentq
from PIL import Image
HERE=Path(__file__).resolve().parent
N_GLASS=1.5168;R=.045;T=.01;LAM=587.6e-9
RADII=np.array([.003,.006,.012,.015])
P=(N_GLASS-1)/R
A=1-T*P/N_GLASS;C=-2*P+T*P*P/N_GLASS
EFL=-1/C;BFL=-A/C
JZERO=float(jn_zeros(1,1)[0])
def amp(u):
    u=np.asarray(u,float);out=np.ones_like(u)
    np.divide(2*j1(u),u,out=out,where=u!=0)
    return out
def intensity(r,a):
    return amp(2*np.pi*a*np.asarray(r)/(LAM*EFL))**2
def encircled(u):
    return 1-j0(u)**2-j1(u)**2
def radial_quad(u,n=128):
    x,w=roots_legendre(n);r=(x+1)/2
    return j0(np.asarray(u)[...,None]*r)@(w*r)
def polar_quad(u,n=64,m=512):
    x,w=roots_legendre(n);r=(x+1)/2
    theta=np.arange(m)*2*np.pi/m
    return np.sum(w*r*np.exp(-1j*u*r[:,None]*np.cos(theta)).mean(axis=1))
def image(rgb):
    z=np.clip(rgb,0,1)
    z=np.where(z<=.0031308,12.92*z,1.055*z**(1/2.4)-.055)
    return Image.fromarray(np.rint(z*255).astype(np.uint8),'L').convert('RGB')
def main():
    start=time.perf_counter()
    metrics={'params':{'lambda_m':LAM,'lens_n':N_GLASS,'lens_R_m':R,'thickness_m':T,'EFL_m':EFL,'BFL_m':BFL,'ray_matrix_A':A,'ray_matrix_C':C,'aperture_radii_m':RADII.tolist()},'cases':[]}
    h=brentq(lambda u:float(amp(u)**2)-.5,.001,JZERO,xtol=1e-14)
    r=np.arange(0,40.0001e-6,.025e-6)
    cases=[]
    for a in RADII:
        scale=LAM*EFL/(2*np.pi*a);zero=JZERO*scale;fwhm=2*h*scale
        m={'aperture_radius_mm':float(a*1000),'f_number':float(EFL/(2*a)), 'first_zero_um':float(zero*1e6),'fwhm_diameter_um':float(fwhm*1e6),'encircled_at_first_zero':float(encircled(JZERO)), 'incident_throughput_relative_to_15mm':float((a/RADII[-1])**2),'same_illumination_center_intensity_relative_to_15mm':float((a/RADII[-1])**4)}
        metrics['cases'].append(m)
        photos=[]
        # All 601² images share SAME physical field ±12µm, same display.
        q=np.linspace(-12e-6,12e-6,601);X,Y=np.meshgrid(q,q);v=intensity(np.hypot(X,Y),a)
        for kind,linear in [('shape',v),('same-light',v*(a/RADII[-1])**4)]:
            p=HERE/f'airy-{int(round(a*1000))}-{kind}.webp';im=image(linear)
            im.save(p,lossless=True,method=6)
            assert np.array_equal(np.asarray(im),np.asarray(Image.open(p).convert('RGB')))
            photos.append({'file':p.name,'extent_um':24.,'shape_normalized':kind=='shape','sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
        # JS-ready raw curve sampled every 0.025µm, to 12µm (481 points).
        rr=r[:481];u=rr/scale
        cases.append({'apertureRadiusMm':int(round(a*1000)),'image':photos[0]['file'],'sameLightImage':photos[1]['file'],'extentUm':24.,'firstZeroUm':zero*1e6,'fwhmDiameterUm':fwhm*1e6,'encircledAtFirstZero':float(encircled(JZERO)),'relativeThroughput':float((a/RADII[-1])**2),'relativeCenterIntensity':float((a/RADII[-1])**4),'radial':[{'radiusUm':round(float(x*1e6),6),'intensity':round(float(y),9),'encircled':round(float(z),9)}for x,y,z in zip(rr,intensity(rr,a),encircled(u))]})
        m['images']=photos
    # Heldout quadrature independent of analytic Bessel evaluation, 1D and 2D.
    rng=np.random.default_rng(18);u=np.r_[0,.1,h,JZERO,10,60,120,rng.uniform(0,140,60)]
    conv=[]
    for n in (16,32,64,128,256):
        err=float(np.max(abs(radial_quad(u,n)-amp(u))))
        conv.append({'radial_nodes':n,'amplitude_max_abs_error':err})
    assert conv[-1]['amplitude_max_abs_error']<1e-10
    qrows=[]
    for v in u[::4]:
        qrows.append({'u':float(v),'angular_polar_error':float(abs(polar_quad(v,128,1024)-amp(v)))})
    assert max(a['angular_polar_error'] for a in qrows)<1e-10
    # Independent encircled integral accounting for ∫_0∞(2J1(u)/u)^2 udu=2.
    erows=[]
    for x in (0.,h,JZERO,10.,30.,100.):
        direct=.5*quad(lambda t:float(amp(t)**2)*t,0,x,epsabs=1e-12,epsrel=1e-12,limit=500)[0]
        erows.append({'u':float(x),'analytic':float(encircled(x)),'quadrature':direct,'abs_error':float(abs(direct-encircled(x)))})
    assert max(a['abs_error'] for a in erows)<1e-10
    # Sample convergence: pixel area averaging vs point samples at largest a,
    # fixed physical crop 24µm. Independent subpixel aggregate.
    srows=[]
    for n in (65,129,257):
        dx=24e-6/n; q=(np.arange(n)+.5)*dx-12e-6;X,Y=np.meshgrid(q,q);a=RADII[-1]
        pt=intensity(np.hypot(X,Y),a);avg=np.zeros_like(pt)
        for i in range(8):
            for j in range(8):
                avg+=intensity(np.hypot(X+(i+.5-4)*dx/8,Y+(j+.5-4)*dx/8),a)
        avg/=64
        srows.append({'N':n,'dx_um':dx*1e6,'point_vs_area8_max_abs':float(abs(pt-avg).max()),'point_vs_area8_MAE':float(abs(pt-avg).mean())})
    # Exact closed-form vs matched radial integral at 20k physical spatial samples.
    samples=np.linspace(0,140,20000);tt={};out={}
    for name,fn in [('radial_quadrature',lambda v:radial_quad(v,256)),('closed_form',amp)]:
        t=[]
        for _ in range(3):
            start_b=time.perf_counter();out[name]=fn(samples);t.append(time.perf_counter()-start_b)
        tt[name]=t
    err=float(np.max(abs(out['radial_quadrature']-out['closed_form'])))
    assert err<1e-10
    metrics.update({'quadrature_convergence':conv,'polar_oracle':qrows,'encircled_oracle':erows,'sampling':srows,'benchmark':{'samples':len(samples),'times_s':tt,'speedup':float(np.median(tt['radial_quadrature'])/np.median(tt['closed_form'])),'max_amp_error':err}})
    data={'wavelengthNm':LAM*1e9,'eflMm':EFL*1000,'bflMm':BFL*1000,'cases':cases}
    out_file=HERE/'apertureData.json';out_file.write_text(json.dumps(data,separators=(',',':'))+'\n')
    metrics['data_sha256']=hashlib.sha256(out_file.read_bytes()).hexdigest();metrics['elapsed_s']=time.perf_counter()-start;metrics['peak_rss_kib']=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    (HERE/'metrics.json').write_text(json.dumps(metrics,indent=2)+'\n');print(json.dumps(metrics,indent=2))
if __name__=='__main__':main()
