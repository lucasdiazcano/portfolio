"""Independent complex endpoint stress and spectral reference for finite-contact exhibit."""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image
R=.025;T=.005;COPT=20e-12;N=440;CENTER=220;PIXEL_R=181;LOAD=650
wl=np.arange(380,781,5.)
def gauss(c,l,r):return np.exp(-.5*((wl-c)*np.where(wl<c,l,r))**2)
observer=np.stack([1.056*gauss(599.8,.0264,.0323)+.362*gauss(442,.0624,.0374)-.065*gauss(501.1,.049,.0382),.821*gauss(568.8,.0213,.0247)+.286*gauss(530.9,.0613,.0322),1.217*gauss(437,.0845,.0278)+.681*gauss(459,.0385,.0725)],axis=1)
M=np.array([[3.2406,-1.5372,-.4986],[-.9689,1.8758,.0415],[.0557,-.204,1.057]])
white=M@observer.sum(axis=0)
def finite(x,y,load,deg):
    w=x+1j*y;alpha=np.deg2rad(deg);q=load/(2*T*R*np.sin(alpha))
    trace=np.zeros_like(x);dev=np.zeros_like(w)
    for center in [np.pi/2,-np.pi/2]:
        a,b=center-alpha,center+alpha
        def F(theta):
            z=np.exp(1j*theta)
            return z*(z-w)/(2j*(1-np.conj(w)*z))
        def A(theta):return theta+2*np.angle(1-w*np.exp(-1j*theta))
        trace-=q/np.pi*(A(b)-A(a));dev-=2*q/np.pi*(F(b)-F(a))
    return (trace+dev.real)/2,(trace-dev.real)/2,dev.imag/2
def point(x,y,load):
    p=1-y;m=1+y;rp=x*x+p*p;rm=x*x+m*m;c=2*load/(np.pi*T*R)
    return c*(.5-p*x*x/rp**2-m*x*x/rm**2),c*(.5-p**3/rp**2-m**3/rm**2),c*(x*p*p/rp**2-x*m*m/rm**2)
def rgb(d):
    tr=np.sin(np.pi*d[:,None]/wl[None,:])**2
    lin=np.clip((tr@observer)@M.T/white,0,1)
    return np.uint8(np.rint(255*np.where(lin<=.0031308,12.92*lin,1.055*lin**(1/2.4)-.055)))
def render(deg=None,load=LOAD):
    yy,xx=np.mgrid[0:N,0:N];x=(xx+.5-CENTER)/PIXEL_R;y=(CENTER-yy-.5)/PIXEL_R
    disk=x*x+y*y<1;mask=np.zeros_like(disk)
    if deg is None:mask=disk&(((x*x+(1-y)**2)<.12**2)|((x*x+(1+y)**2)<.12**2))
    valid=disk&~mask
    z=point(x[valid],y[valid],load) if deg is None else finite(x[valid],y[valid],load,deg)
    diff=np.hypot(z[0]-z[1],2*z[2]);ret=COPT*T*diff*1e9
    image=np.zeros((N,N,3),dtype=np.uint8);image[:]=[7,16,26]
    hatch=(yy+xx)%9<3;image[mask&hatch]=[83,77,63];image[mask&~hatch]=[38,39,40]
    data=np.empty((len(ret),3),np.uint8)
    for i in range(0,len(ret),4096):data[i:i+4096]=rgb(ret[i:i+4096])
    image[valid]=data
    return image,float(ret.max())
def main():
 p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--pilot',action='store_true');args=p.parse_args();args.out.mkdir(parents=True,exist_ok=True)
 for deg in ([None,5,15,30,45] if args.pilot else [None,15]):
    im,maximum=render(deg);name='point' if deg is None else f'arc-{deg}'
    Image.fromarray(im).save(args.out/(name+'.png'),optimize=True);print(name,maximum)
if __name__=='__main__':main()
