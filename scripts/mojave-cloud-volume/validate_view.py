import gzip
"""Actual baked volume ray sampling witness, not a browser render."""
import json, pathlib, numpy as np
from scipy.ndimage import map_coordinates
p=pathlib.Path('public/pipboy/mojave-materials/cloud-volume-v2');m=json.loads(p.with_suffix('.json').read_text());raw=np.frombuffer(gzip.decompress(p.with_suffix('.rgba.gz').read_bytes()),np.uint8).reshape(132,64,96,4)
rng=np.random.default_rng(2026);stats=[]
def box(o,d,lo,hi):
 inv=1/np.where(abs(d)>1e-12,d,np.where(d<0,-1e-12,1e-12));a=(lo-o)*inv;b=(hi-o)*inv
 return max(0,np.minimum(a,b).max()),np.maximum(a,b).min()
for j,c in enumerate(m['clouds']):
 lo=np.array(c['min']);hi=np.array(c['max']);q=raw[j*66+1:j*66+65].astype(np.float64)/255
 # Generate actual held-out view rays by targeting known nonempty voxel centers with subtexel offsets.
 core=np.argwhere(q[:,:,:,0]>.35);pts=core[rng.choice(len(core),100,replace=False)]+rng.uniform(-.45,.45,(100,3))
 world=lo+pts[:,::-1]/np.array([95,63,63])*(hi-lo);o=np.array([0.,0.,0.])
 def integrate(d,steps):
  a,b=box(o,d,lo,hi);ds=(b-a)/steps
  xyz=(o+(a+(np.arange(steps)+.5)*ds)[:,None]*d-lo)/(hi-lo)*np.array([95,63,63])
  rho=map_coordinates(q[:,:,:,0],xyz[:,::-1].T,order=1,mode='constant',cval=0,prefilter=False)*m['beta']
  light=map_coordinates(q[:,:,:,2],xyz[:,::-1].T,order=1,mode='constant',cval=1,prefilter=False)
  tau=rho*ds;trans=np.exp(-tau);prefix=np.exp(-np.r_[0,np.cumsum(tau)[:-1]])
  return np.array([1-np.exp(-tau.sum()),(prefix*(1-trans)*(.3+.7*light)).sum()])
 errors=[[],[]]
 for point in world:
  d=point/np.linalg.norm(point);ref=integrate(d,512)
  for k,n in enumerate([16,24]):errors[k].append(abs(integrate(d,n)-ref))
 row=[]
 for n,e in zip([16,24],errors):
  a=np.array(e);row.append(dict(steps=n,mean=a.mean(0).tolist(),p95=np.quantile(a,.95,axis=0).tolist(),max=a.max(0).tolist()))
 stats.append(row)
print(json.dumps(stats,indent=2))
pathlib.Path('/tmp/cloud-v2-view-validation.json').write_text(json.dumps(stats,indent=2))
