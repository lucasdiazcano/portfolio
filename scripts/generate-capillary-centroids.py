"""Independent Gaussian spectral quadrature used for the scrub-synced ruler.
Requires NumPy only to regenerate offline; portfolio runtime is TypeScript.
"""
from pathlib import Path
import json
import numpy as np
x=np.linspace(-.24,.24,961);t=np.r_[np.linspace(0,.5,120),.35]
g=9.80665;rho=998.2;sigma=.07275;sigmax=.045;x0=-.16;depth=.18
out=[]
for lam in [.005,.0172,.06]:
 k0=2*np.pi/lam;k=np.linspace(max(1e-6,k0-6/sigmax),k0+6/sigmax,2049)
 w=np.exp(-.5*((k-k0)*sigmax)**2);w[[0,-1]]*=.5;w/=w.sum()
 e=np.exp(1j*(x[:,None]-x0)*k[None,:]);omega=np.sqrt((g*k+sigma/rho*k**3)*np.tanh(k*depth))
 a=e@(w[:,None]*np.exp(-1j*omega[:,None]*t[None,:]));power=abs(a)**2
 out.append([round(float(c),10) for c in (x@power)/power.sum(axis=0)])
path=Path(__file__).resolve().parents[1]/'src/features/observable/capillaryCentroids.ts'
path.write_text('// Computed Gaussian-packet centroid witness; 120 native frames and exact .35s poster.\nconst centroids = '+json.dumps({'physicalTimes':120,'referenceTime':.35,'centroidsM':out},separators=(',',':'))+';\n\nexport default centroids;\n')
