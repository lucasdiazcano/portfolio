"""Ground-observer single-scattering atmosphere in SI metres.

A bounded original implementation inspired by atmosphere optical-depth and
precomputed sky-view LUT methods (Bruneton/Neyret 2008; Hillaire 2020).
Not their full multiple-scattering/ozone/planet shader. No clouds simulated.
"""
import math
from dataclasses import dataclass
import numpy as np

PI=math.pi
R=6_371_000.
TOP=80_000.
H_R=8_000.
H_M=1_200.
# Broadband linear RGB approximation to molecular scattering coefficient
# evaluated near 680, 550 and 440 nm (m^-1 at sea level).
BETA_R=np.array([5.802,13.558,33.1])*1e-6
# DEM origin (real USGS elevation) plus virtual eye 1.90 scene units under
# the same uniform 0.034 relief scale. Foreground geometry is an artistic
# companion, not surveyed at that metric scale.
EYE_ALT=1304.2326089+1.90/.034
DEM_SCALE=.034
# Illustrative dusty clear-day visual range (2% contrast) at observer,
# 70 km, using Koschmieder contrast threshold .02 at green wavelength.
# Not actual Mojave weather measurement. Aerosol extinction approximately
# achromatic over visible RGB, single scattering albedo .90.
VISUAL_RANGE=70_000.
MIE_SSA=.90
G=.76
BETA_M_EXT=max(0.,-math.log(.02)/VISUAL_RANGE-BETA_R[1]*math.exp(-EYE_ALT/H_R))*math.exp(EYE_ALT/H_M)
BETA_M_SCAT=BETA_M_EXT*MIE_SSA
SUN_E=np.array([1.,1.,1.]) # relative extraterrestrial RGB irradiance
DENSITY_TOP=TOP

def norm(v):
    a=np.asarray(v,dtype=float);return a/np.linalg.norm(a)
def rayleigh_phase(cos_theta):
    c=np.clip(cos_theta,-1.,1.);return 3/(16*PI)*(1+c*c)
def mie_phase(cos_theta,g=G):
    c=np.clip(cos_theta,-1.,1.);return (1-g*g)/(4*PI*np.power(np.maximum(1+g*g-2*g*c,1e-12),1.5))
def density(h,scale):
    return np.exp(-np.maximum(h,0.)/scale)
def altitude_along(h,mu,s):
    """Stable spherical height from r²+s²+2rsμ, rationalized."""
    r=R+h;s=np.asarray(s);q=s*(s+2*r*mu)
    return h+q/(np.sqrt(r*r+q)+r)
def intersects_ground(h,mu):
    r=R+h;return mu<0 and r*r*mu*mu>=r*r-R*R
def top_distance(h,mu):
    r=R+h;disc=r*r*mu*mu+(R+TOP)**2-r*r
    return -r*mu+math.sqrt(max(0.,disc))
def ground_distance(h,mu):
    if not intersects_ground(h,mu):return math.inf
    r=R+h;return -r*mu-math.sqrt(max(0.,r*r*mu*mu-(r*r-R*R)))
def path_length(h,mu):
    return min(top_distance(h,mu),ground_distance(h,mu))
def integrate_columns(h,mu,distance,steps=64):
    if distance<=0:return (0.,0.)
    s=(np.arange(steps,dtype=float)+.5)*(distance/steps)
    hh=altitude_along(h,mu,s)
    return float(density(hh,H_R).sum()*distance/steps),float(density(hh,H_M).sum()*distance/steps)
def transmittance(col_r,col_m):
    return np.exp(-BETA_R*col_r-BETA_M_EXT*col_m)
def sun_transmittance(h,mu,steps=64):
    if intersects_ground(h,mu):return np.zeros(3)
    return transmittance(*integrate_columns(h,mu,top_distance(h,mu),steps))
def mu_from_uv(u):
    z=2*u-1;return math.copysign(z*z,z)
def uv_from_mu(mu):
    return .5+.5*math.copysign(math.sqrt(min(1.,abs(mu))),mu)
def view_from_mu_phi(mu,phi):
    f=math.sqrt(max(0.,1-mu*mu));return np.array([f*math.sin(phi),mu,f*math.cos(phi)])
def sun_from_mu(mu):
    return np.array([0.,mu,math.sqrt(max(0.,1-mu*mu))])
def exact_sky(observer_h,view_mu,sun_mu,phi,view_steps=48,sun_steps=64):
    """Direct quadrature reference, no lookup approximation. Integrates only
    to atmosphere exit or actual spherical ground intersection. Omits ground
    radiance and multiple scattering. Units relative irradiance per steradian.
    """
    o=np.array([0.,R+observer_h,0.])
    v=view_from_mu_phi(view_mu,phi);sun=sun_from_mu(sun_mu)
    length=path_length(observer_h,view_mu);ds=length/view_steps
    phase_r=rayleigh_phase(float(np.dot(v,sun)));phase_m=mie_phase(float(np.dot(v,sun)))
    tau_r=tau_m=0.;L=np.zeros(3)
    # Midpoint cumulative optical depth and local solar zenith.
    for k in range(view_steps):
        pos=o+v*((k+.5)*ds);radius=np.linalg.norm(pos);h=max(0.,radius-R);mu_s=float(np.dot(pos,sun)/radius)
        dr=float(density(h,H_R))*ds;dm=float(density(h,H_M))*ds
        T=transmittance(tau_r+.5*dr,tau_m+.5*dm)
        S=sun_transmittance(h,mu_s,sun_steps)
        L+=T*S*SUN_E*(BETA_R*phase_r*dr+BETA_M_SCAT*phase_m*dm)
        tau_r+=dr;tau_m+=dm
    return L,transmittance(tau_r,tau_m)

def mean_column(h0,h1,distance,H):
    """Flat short path exact exponential column for linearly varying height,
    stable at same altitude. Over a few km Earth curvature is small; finite
    surface aerial perspective uses this approximation, not full sky integral.
    """
    if distance<=0:return 0.
    z=(h1-h0)/H
    v=1-z/2+z*z/6 if abs(z)<1e-4 else -math.expm1(-z)/z
    return distance*math.exp(-h0/H)*v

def surface_aerial(observer_h,endpoint_h,distance,cos_theta,sun_T_mid):
    """Finite-segment midpoint solar optical depth, constant phase. Exact
    exponential density columns; approximate source distribution along segment.
    Returns T and L in the same solar irradiance units as sky reference.
    """
    if distance<=0:return np.ones(3),np.zeros(3)
    cr=mean_column(observer_h,endpoint_h,distance,H_R);cm=mean_column(observer_h,endpoint_h,distance,H_M)
    tau=BETA_R*cr+BETA_M_EXT*cm;T=np.exp(-tau)
    kernel=np.where(tau>1e-12,-np.expm1(-tau)/np.maximum(tau,1e-12),1.)
    L=np.asarray(sun_T_mid)*SUN_E*(BETA_R*cr*rayleigh_phase(cos_theta)+BETA_M_SCAT*cm*mie_phase(cos_theta))*kernel
    return T,L

def smooth(a,b,x):
    u=min(1.,max(0.,(x-a)/(b-a)));return u*u*(3-2*u)
def effective_path(local_delta,scene_z):
    """Original foreground local metres; smooth transition into exact actual
    DEM uniform compression at -z>=54. Not an exact surveyed composite.
    Scale entire displacement, preserving angular line of sight.
    """
    blend=smooth(28.,54.,-scene_z);metric=1+(1/DEM_SCALE-1)*blend
    d=np.asarray(local_delta,float)*metric
    return float(np.linalg.norm(d)),float(d[1]),metric

def trans_uv(h,mu):
    """Bruneton-style top-boundary distance/ground-horizon parameterization.
    Ground-intersecting rays are handled explicitly, not blended into the LUT.
    """
    r=R+np.asarray(h);mu=np.asarray(mu);rho=np.sqrt(np.maximum(0.,r*r-R*R));H=math.sqrt((R+TOP)**2-R*R)
    disc=r*r*mu*mu+(R+TOP)**2-r*r
    # Stable positive root: rationalize for outward mu >=0.
    root=np.sqrt(np.maximum(disc,0.));out=np.maximum(root+r*mu,1e-20)
    d=np.where(mu>=0,((R+TOP)**2-r*r)/out,root-r*mu)
    dmin=R+TOP-r;dmax=rho+H
    return np.clip((d-dmin)/np.maximum(dmax-dmin,1e-20),0,1),np.clip(rho/H,0,1)

def inverse_trans_uv(u,v):
    H=math.sqrt((R+TOP)**2-R*R);rho=H*np.asarray(v);r=np.sqrt(rho*rho+R*R);dmin=R+TOP-r;dmax=rho+H
    d=dmin+np.asarray(u)*(dmax-dmin)
    mu=np.where(d>1e-12,((R+TOP)**2-r*r-d*d)/np.maximum(2*r*d,1e-20),1.)
    return r-R,np.clip(mu,-1.,1.),d

def build_trans_lut(width=128,height=64,steps=128):
    """Small 2D transmittance LUT; vectorized deterministic midpoint sums."""
    u,v=np.meshgrid(np.linspace(0,1,width),np.linspace(0,1,height));h,mu,d=inverse_trans_uv(u,v)
    x=np.linspace(0,1,steps+1)**1.5;mid=.5*(x[1:]+x[:-1]);ds=np.diff(x)
    hh=altitude_along(h[...,None],mu[...,None],d[...,None]*mid)
    cr=np.sum(density(hh,H_R)*ds,axis=-1)*d;cm=np.sum(density(hh,H_M)*ds,axis=-1)*d
    return np.exp(-cr[...,None]*BETA_R-cm[...,None]*BETA_M_EXT)

def bilinear(table,u,v):
    h,w=table.shape[:2];x=np.clip(u,0,1)*(w-1);y=np.clip(v,0,1)*(h-1)
    ix=np.floor(x).astype(int);iy=np.floor(y).astype(int);fx=(x-ix)[...,None];fy=(y-iy)[...,None];jx=np.minimum(ix+1,w-1);jy=np.minimum(iy+1,h-1)
    return (table[iy,ix]*(1-fx)+table[iy,jx]*fx)*(1-fy)+(table[jy,ix]*(1-fx)+table[jy,jx]*fx)*fy

def query_trans_lut(table,h,mu):
    h=np.clip(h,0,TOP);r=R+h;mu=np.clip(mu,-1,1)
    ground=(mu<0)&(r*r*mu*mu>=r*r-R*R);u,v=trans_uv(h,mu)
    return np.where(ground[...,None],0.,bilinear(table,u,v))

def build_sky_lut(trans,sun_mu,width=128,height=64,steps=96):
    """Vectorized all-view single scattering; true spherical solar local zenith.
    Coordinates azimuth separation φ/pi and signed sqrt view elevation mu.
    No finite Sun disc here (analytical solid angle in renderer).
    """
    u,v=np.meshgrid(np.linspace(0,1,width),np.linspace(0,1,height))
    q=2*v-1;mu=np.sign(q)*q*q;phi=PI*u;horizontal=np.sqrt(np.maximum(0,1-mu*mu))
    sun_h=math.sqrt(max(0.,1-sun_mu*sun_mu));cos_theta=mu*sun_mu+horizontal*np.cos(phi)*sun_h
    r=R+EYE_ALT;disc=r*r*mu*mu+(R+TOP)**2-r*r
    d_top=-r*mu+np.sqrt(np.maximum(disc,0));gdisc=r*r*mu*mu-(r*r-R*R)
    ground=(mu<0)&(gdisc>=0);d=np.where(ground,-r*mu-np.sqrt(np.maximum(gdisc,0)),d_top)
    phase_r=rayleigh_phase(cos_theta);phase_m=mie_phase(cos_theta)
    x=np.linspace(0,1,steps+1)**1.5;mid=.5*(x[1:]+x[:-1]);ds=np.diff(x)
    tau_r=np.zeros_like(mu);tau_m=np.zeros_like(mu);L=np.zeros((*mu.shape,3))
    for t,w in zip(mid,ds):
        dist=d*t;length=d*w;radius=R+altitude_along(EYE_ALT,mu,dist);alt=np.maximum(radius-R,0.)
        # local radial dot sun = (R+eye)*sun_mu + dist*cosTheta
        solar_mu=(r*sun_mu+dist*cos_theta)/radius
        dr=density(alt,H_R)*length;dm=density(alt,H_M)*length
        Tv=np.exp(-(tau_r+.5*dr)[...,None]*BETA_R-(tau_m+.5*dm)[...,None]*BETA_M_EXT)
        Ts=query_trans_lut(trans,alt,solar_mu)
        L+=Tv*Ts*SUN_E*(BETA_R*(phase_r*dr)[...,None]+BETA_M_SCAT*(phase_m*dm)[...,None])
        tau_r+=dr;tau_m+=dm
    return L

def exact_segment(observer_h,view_mu,sun_mu,phi,distance,steps=192,sun_steps=128):
    """High-order heldout finite segment reference (spherical path).
    Same single-scatter source as sky; used to quantify midpoint shortcut.
    """
    o=np.array([0.,R+observer_h,0.]);v=view_from_mu_phi(view_mu,phi);sun=sun_from_mu(sun_mu)
    assert distance<=path_length(observer_h,view_mu)+1e-8
    ds=distance/steps;nu=float(np.dot(v,sun));pr=rayleigh_phase(nu);pm=mie_phase(nu)
    cr=cm=0.;L=np.zeros(3)
    for k in range(steps):
        p=o+v*((k+.5)*ds);r=np.linalg.norm(p);h=max(0.,r-R)
        dr=float(density(h,H_R))*ds;dm=float(density(h,H_M))*ds
        L+=transmittance(cr+.5*dr,cm+.5*dm)*sun_transmittance(h,float(np.dot(p,sun)/r),sun_steps)*SUN_E*(BETA_R*pr*dr+BETA_M_SCAT*pm*dm)
        cr+=dr;cm+=dm
    return transmittance(cr,cm),L


def foreground_weight(scene_z):
    """Scenic axial depth, not Euclidean ray distance; closest fictional
    off-axis surfaces keep the original artist haze exactly."""
    return smooth(14.,64.,max(0.,-scene_z))

def upper_sky_weight(mu):
    """No physical lower sky without ground radiance. Smooth upper transition
    prevents a discontinuity at the artist horizon, not physical ground."""
    return smooth(0.,.06,mu)


def display_shoulder(rgb,knee=.62,cap=.94):
    """Fixed display-only hue-preserving rational shoulder, not transport.
    Identity and derivative1 at knee; peak approaches cap monotonically."""
    a=np.asarray(rgb,float);peak=float(np.max(a))
    if peak<=knee:return a.copy()
    x=peak-knee;r=cap-knee
    return a*((knee+r*x/(x+r))/peak)
