"""Synthetic metamer pair: no measured materials. 1nm CIE 1931/D65 weights,
CIE illuminant A from ISO/CIE 11664-2 formula. Local public tables only."""
from pathlib import Path
import json,hashlib
import numpy as np
HERE=Path(__file__).resolve().parent
DATA=HERE/'data'
CMF=np.loadtxt(DATA/'CIE_xyz_1931_2deg.csv',delimiter=',')
D=np.loadtxt(DATA/'CIE_std_illum_D65.csv',delimiter=',')
lam=CMF[:,0]
xyz=CMF[:,1:]
d65=np.interp(lam,D[:,0],D[:,1])
# Normative historical constants for illuminant A, not modern blackbody approx.
a=100*(560/lam)**5*np.expm1(1.435e7/(2848*560))/np.expm1(1.435e7/(2848*lam))
M=np.array([[.8951,.2664,-.1614],[-.7502,1.7135,.0367],[.0389,-.0685,1.0296]])
RGB=np.array([[3.2404542,-1.5371385,-.4985314],[-.9692660,1.8760108,.0415560],[.0556434,-.2040259,1.0572252]])
def weights(E):
 w=E[:,None]*xyz;w[[0,-1]]*=.5
 return w.T/w[:,1].sum()
Wd,Wa=weights(d65),weights(a)
whiteD=Wd.sum(axis=1); whiteA=Wa.sum(axis=1)
target=np.array([.95047,1.,1.08883])
def adapt(v,w): return np.linalg.solve(M,(M@target)/(M@w)*(M@v))
def lab(v,w):
 q=v/w;d=6/29
 f=np.where(q>d**3,np.cbrt(q),q/(3*d*d)+4/29)
 return np.array([116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])])
# Smooth basis functions: >=18 nm sigma. Search deterministic finite widths and
# principal directions in D65 nullspace, maximize native A-white ΔE76.
best=None
for width in [18.,22.,26.,30.]:
 centers=np.arange(400.,721.,24.)
 B=np.exp(-.5*((lam[:,None]-centers)/width)**2)
 U,s,Vh=np.linalg.svd(Wd@B,full_matrices=True);Z=Vh[3:].T
 # whiten in spectral L2, then singular vectors of A-response.
 Q,_=np.linalg.qr(B@Z)
 _,_,V=np.linalg.svd(Wa@Q,full_matrices=False)
 candidates=list(V)+list(np.random.default_rng(17).normal(size=(240,Q.shape[1])))
 for z in candidates:
  v=Q@z;v=v/np.max(np.abs(v));r1=.46+.41*v;r2=.46-.41*v
  e=np.linalg.norm(lab(Wa@r1,whiteA)-lab(Wa@r2,whiteA))
  if best is None or e>best[0]:best=(e,r1,r2,width)
e,r1,r2,width=best
samples=np.stack([r1,r2]);out={}
for key,W in [('D65',Wd),('A',Wa)]:
 w=W.sum(axis=1);X=[W@r for r in samples];labs=[lab(v,w) for v in X]
 rgbs=[RGB@adapt(v,w) for v in X]
 out[key]={'whiteXYZ':w.tolist(),'xyz':[v.tolist() for v in X],'lab':[v.tolist() for v in labs],'rgbLinear':[v.tolist() for v in rgbs],'deltaE76':float(np.linalg.norm(labs[0]-labs[1]))}
assert out['D65']['deltaE76']<1e-9 and out['A']['deltaE76']>10
assert samples.min()>=0 and samples.max()<=1
# Serialize derived normalized XYZ weights only, rounded well below visible error.
result={'wavelengthStartNm':float(lam[0]),'wavelengthStepNm':1,'reflectances':samples.tolist(),
 'weights':{'D65':Wd.T.tolist(),'A':Wa.T.tolist()},'whiteD65DisplayXYZ':target.tolist(),
 'reference':out,'basisSigmaNm':width,'scope':'Synthetic bounded smooth reflectance samples; 1nm trapezoidal CIE integration, not measured paint or photography.',
 'sourceSha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [DATA/'CIE_xyz_1931_2deg.csv',DATA/'CIE_std_illum_D65.csv']},
 'sources':['https://doi.org/10.25039/CIE.DS.xvudnb9b','https://doi.org/10.25039/CIE.DS.hjfjmt59','https://doi.org/10.25039/CIE.DS.8jsxjrsn']}
# Compact JSON numeric precision retained.
(HERE.parent.parent/'src/features/observable/metamerismData.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
print(json.dumps({'basisSigmaNm':width,'bounds':[float(samples.min()),float(samples.max())],'reference':out},indent=2))
