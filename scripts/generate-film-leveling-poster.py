"""Direct independent Fourier and spectral Airy reference; initial public poster."""
from pathlib import Path
import argparse,json,hashlib
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
H=500.;L=280e-6;D=.020*(H*1e-9)**3/(3*.025);N=480;GAIN=8.
MODES=np.array([[1,2,12.5,.4],[2,0,12.5,1.7],[3,1,12.5,3.1],[4,-2,10,4.9],[6,1,7.5,2.3],[8,0,5,5.7]],dtype=float)
K=2*np.pi/L*MODES[:,:2];rates=D*np.sum(K*K,axis=1)**2
def hfield(t,n=N):
    x=(np.arange(n)+.5)/n*2*np.pi;y=x
    yy,xx=np.meshgrid(y,x,indexing='ij')
    q=np.full_like(xx,H)
    for (m,n,a,p),r in zip(MODES,rates):q+=a*np.exp(-r*t)*np.cos(m*xx+n*yy+p)
    return q
wl=np.arange(380,781,5.)
def gauss(c,l,r):return np.exp(-.5*((wl-c)*np.where(wl<c,l,r))**2)
observer=np.stack([1.056*gauss(599.8,.0264,.0323)+.362*gauss(442,.0624,.0374)-.065*gauss(501.1,.049,.0382),.821*gauss(568.8,.0213,.0247)+.286*gauss(530.9,.0613,.0322),1.217*gauss(437,.0845,.0278)+.681*gauss(459,.0385,.0725)],axis=1)
M=np.array([[3.2406,-1.5372,-.4986],[-.9689,1.8758,.0415],[.0557,-.204,1.057]])
white=M@observer.sum(axis=0)
def rgb(h):
    # Independent complex amplitude, not the real-rational browser formula.
    a=(1-1.4)/(1+1.4);b=(1.4-1.8)/(1.4+1.8)
    z=np.exp(1j*4*np.pi*1.4*h[...,None]/wl)
    R=np.abs((a+b*z)/(1+a*b*z))**2
    rgb=(R@observer)@M.T/white
    scaled=np.clip(rgb*GAIN,0,1)
    srgb=np.where(scaled<=.0031308,12.92*scaled,1.055*scaled**(1/2.4)-.055)
    return np.uint8(np.rint(srgb*255))
def render(t,n=N):
    # Bound intermediate memory while evaluating every pixel at 81 wavelengths.
    h=hfield(t,n);output=np.empty((n,n,3),dtype=np.uint8)
    for i in range(0,n,32):output[i:i+32]=rgb(h[i:i+32])
    return output
def main():
 p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--pilot',action='store_true');args=p.parse_args();args.out.mkdir(parents=True,exist_ok=True)
 for t in ([0,.02,.06,.2,.85,3.5,10,16] if args.pilot else [0,16]):
    f=args.out/f'level-{t:g}.png';Image.fromarray(render(t)).save(f,optimize=True)
    print(t,sha(f),f.stat().st_size)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
if __name__=='__main__':main()
