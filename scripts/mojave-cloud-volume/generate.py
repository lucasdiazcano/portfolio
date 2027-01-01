"""Original true-3D cloud density + directional shadow atlas. No image source."""
import json, hashlib, pathlib, re, sys, time, gzip
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
DIMS=(96,64,64); GUTTER=1; BETA=.006; SHELL=40.; PAD=180.
# Metric original puffs, each field receives a distinct deterministic shape.
# xyz center and radii, shifted from V1 to clear top and corners.
BASE=[
 [([-1190,1110,-4900],[690,345,465]),([-1480,1250,-5020],[410,480,405]),([-1020,1360,-4880],[430,520,390]),([-675,1185,-4760],[400,310,330]),([-1850,1115,-5160],[290,270,320]),([-1280,1535,-5020],[255,275,250]),([-800,1430,-4910],[225,240,225]),([-430,1080,-4710],[205,205,240])],
 [([1610,1490,-7350],[920,315,680]),([1220,1630,-7280],[500,390,460]),([1760,1650,-7410],[590,390,475]),([2350,1520,-7530],[500,290,410]),([840,1480,-7160],[350,225,320]),([2050,1820,-7480],[310,240,285]),([2770,1470,-7650],[300,215,300])]
]
SHIFTS=[[-350,-240,-460],[300,-80,-300]]
def sha(b):return hashlib.sha256(b).hexdigest()
def smoothstep(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def smin(a,b,k):
 h=np.maximum(k-np.abs(a-b),0)/k
 return np.minimum(a,b)-k*h*h*h/6
def sun_dirs(root):
 s=(root/'src/app/[locale]/components/3d/scenery/mojaveLighting.ts').read_text()
 m=re.search(r'SCENIC_LIGHT_DIRS=(\[.*?\]) as const',s)
 assert m
 # TS accepts .9 literals; Python float parser does too, no source execution.
 import ast
 v=np.array(ast.literal_eval(m.group(1)),dtype=np.float64)[:3]
 return v/np.linalg.norm(v,axis=1)[:,None]
def worley(points, scale, rng):
 q=points/scale
 lo=np.floor(q.min(axis=0)).astype(int)-2;hi=np.ceil(q.max(axis=0)).astype(int)+2
 lattice=np.stack(np.meshgrid(*(np.arange(lo[i],hi[i]+1) for i in range(3)),indexing='ij'),axis=-1).reshape(-1,3)
 sites=lattice+.12+.76*rng.random(lattice.shape)
 nearest=cKDTree(sites).query(q,k=1,workers=1)[0]
 return 1-smoothstep(.18,.98,nearest)
def density(index):
 puffs=[(np.asarray(c,float)+SHIFTS[index],np.asarray(r,float)) for c,r in BASE[index]]
 lo=np.min([c-r for c,r in puffs],axis=0)-PAD;hi=np.max([c+r for c,r in puffs],axis=0)+PAD
 spacing=(hi-lo)/(np.array(DIMS)-1)
 grid=np.stack(np.meshgrid(*(np.linspace(lo[i],hi[i],DIMS[i]) for i in range(3)),indexing='ij'),axis=-1)
 pts=grid.reshape(-1,3)
 d=np.full(len(pts),1e7)
 for c,r in puffs:
  dd=(np.linalg.norm((pts-c)/r,axis=1)-1)*min(r);d=smin(d,dd,95.)
 rng=np.random.default_rng(0x43554d55+index)
 n0=worley(pts,310.,rng);n1=worley(pts,145.,rng);n2=worley(pts,65.,rng)
 billow=.55*n0+.30*n1+.15*n2
 surface=d-(billow-.45)*170.
 # Finite dense core, 40m soft edge. A gently flattened condensation base.
 base=min(c[1]-r[1] for c,r in puffs)+30.
 rho=smoothstep(-8.,SHELL-8.,-surface)*smoothstep(base,base+35.,pts[:,1])*(.88+.12*n0)
 q=np.rint(np.clip(rho,0,1)*255).astype(np.uint8).reshape(DIMS)
 assert all(not np.any(np.take(q,[0,q.shape[i]-1],axis=i)) for i in range(3)), 'density touches atlas boundary'
 return q,lo,hi,spacing
def sweep(extinction,dir,spacing):
 """Dominant-axis semi-Lagrangian optical-depth sweep. O(voxels); bilinear next-slice, trapezoidal local step."""
 axis=int(np.argmax(np.abs(dir)/spacing));step=spacing[axis]/abs(dir[axis])
 other=[i for i in range(3) if i!=axis]
 work=np.moveaxis(extinction,axis,0);tau=np.zeros_like(work)
 coords=np.indices(work.shape[1:],dtype=np.float64)
 for j,k in enumerate(other):coords[j]+=dir[k]*step/spacing[k]
 order=range(work.shape[0]-1,-1,-1) if dir[axis]>0 else range(work.shape[0])
 prev=None
 for i in order:
  if prev is None:tau[i]=work[i]*step*.5
  else:
   t=map_coordinates(tau[prev],coords,order=1,mode='constant',cval=0,prefilter=False)
   r=map_coordinates(work[prev],coords,order=1,mode='constant',cval=0,prefilter=False)
   tau[i]=t+.5*step*(work[i]+r)
  prev=i
 return np.moveaxis(tau,0,axis)
def sweep_sheared(extinction,dir,spacing):
 """Light-aligned prefix integration. Two spatial resamples rather than
 repeated interpolation of accumulated optical depth. Expanded light-space
 transverse support covers every original voxel ray."""
 axis=int(np.argmax(np.abs(dir)/spacing));step=spacing[axis]/abs(dir[axis])
 other=[i for i in range(3) if i!=axis]
 work=np.moveaxis(extinction,axis,0);n=work.shape[0]
 slope=np.array([dir[k]/spacing[k]*spacing[axis]/dir[axis] for k in other])
 shift=-slope*(n-1)
 lo=np.floor(np.minimum(0,shift)).astype(int)-1
 hi=np.ceil(np.maximum(np.array(work.shape[1:])-1,np.array(work.shape[1:])-1+shift)).astype(int)+1
 light_grid=np.indices(tuple(hi-lo+1),dtype=np.float64)+lo[:,None,None]
 voxel_grid=np.indices(work.shape[1:],dtype=np.float64)
 order=range(n-1,-1,-1) if dir[axis]>0 else range(n)
 tau=np.zeros_like(work);previous=None;acc=None
 for i in order:
  rho=map_coordinates(work[i],light_grid+slope[:,None,None]*i,order=1,mode='constant',cval=0,prefilter=False)
  acc=rho*step*.5 if previous is None else acc+.5*step*(rho+previous)
  tau[i]=map_coordinates(acc,voxel_grid-slope[:,None,None]*i-lo[:,None,None],order=1,mode='constant',cval=0,prefilter=False)
  previous=rho
 return np.moveaxis(tau,0,axis)
def reference_tau(ext,point,dir,spacing):
 size=np.asarray(ext.shape)-1
 ends=[]
 for i in range(3):
  if abs(dir[i])>1e-12:ends.append(((size[i] if dir[i]>0 else 0)-point[i])*spacing[i]/dir[i])
 length=max(0.,min(ends));n=max(1,int(np.ceil(length/(min(spacing)/7))))
 t=(np.arange(n)+.5)*length/n
 sample=point[:,None]+dir[:,None]*t[None,:]/spacing[:,None]
 return float(map_coordinates(ext,sample,order=1,mode='constant',cval=0,prefilter=False).sum()*length/n)
def validate(ext,qshadow,dir,spacing,rng):
 # Held-out interior voxel centers plus subtexel locations; compare actual
 # decoded trilinear shadow transmission to independent fine ray integration.
 core=np.argwhere(ext>BETA*.15);pick=core[rng.choice(len(core),size=100,replace=False)].astype(float)
 pick[50:]+=rng.uniform(-.45,.45,(50,3))
 decoded=map_coordinates(qshadow.astype(float)/255,pick.T,order=1,mode='constant',cval=1,prefilter=False)
 ref=np.exp(-np.array([reference_tau(ext,p,dir,spacing) for p in pick]))
 err=np.abs(decoded-ref)
 return dict(n=len(err),mean=float(err.mean()),p95=float(np.quantile(err,.95)),max=float(err.max()))
def generate(root,prefix):
 dirs=sun_dirs(root);parts=[];meta=[];stats=[];t=time.perf_counter()
 for i in range(2):
  q,lo,hi,spacing=density(i);ext=q.astype(np.float32)*(BETA/255)
  channels=[q];result=[]
  for j,sun in enumerate(dirs):
   tau=sweep_sheared(ext,sun,spacing)
   light=np.rint(np.exp(-np.maximum(tau,0))*255).astype(np.uint8)
   channels.append(light);r=validate(ext,light,sun,spacing,np.random.default_rng(100+i*3+j));result.append(r)
  raw=np.stack(channels,axis=-1).transpose(2,1,0,3) # [z,y,x,RGBA], x fastest
  raw=np.concatenate([raw[:1],raw,raw[-1:]],axis=0)
  parts.append(raw);meta.append(dict(min=lo.tolist(),max=hi.tolist()));stats.append(result)
 raw=np.concatenate(parts,axis=0).tobytes();manifest=dict(version=1,shadowMethod="sheared-light-prefix-v1",width=DIMS[0],height=DIMS[1],depth=(DIMS[2]+2)*2,layerDepth=DIMS[2],gutter=1,beta=BETA,sha256=sha(raw),sunDirections=dirs.tolist(),clouds=meta,validation=stats)
 print(json.dumps(manifest,indent=2));print('seconds',time.perf_counter()-t)
 assert all(r['p95']<.08 and r['max']<.2 for st in stats for r in st), 'held-out shadow quality gate'
 packed=gzip.compress(raw,compresslevel=9,mtime=0);manifest.update(encoding='gzip',compressedBytes=len(packed),compressedSha256=sha(packed))
 prefix.with_suffix('.rgba.gz').write_bytes(packed);prefix.with_suffix('.json').write_text(json.dumps(manifest,indent=2)+'\n')
if __name__=='__main__':generate(pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]))
