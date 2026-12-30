"""CPU-only orthographic opaque clay witness of public GLB; numpy/Pillow.
Output is offline, fixed camera, no new rendering/runtime dependencies."""
from pathlib import Path
from collections import defaultdict
import hashlib,json,struct,math
import numpy as np
from PIL import Image,ImageFilter
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'public/observable/spatial.glb'
OUT=ROOT/'public/observable/feature-edges'
RAW=SOURCE.read_bytes();N=struct.unpack_from('<I',RAW,12)[0];J=json.loads(RAW[20:20+N]);B=RAW[28+N:]
def access(i):
 a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];dt={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];k={'VEC3':3,'SCALAR':1}[a['type']]
 return np.ndarray((a['count'],k),dtype=dt,buffer=B,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',np.dtype(dt).itemsize*k),np.dtype(dt).itemsize)).astype(float if k==3 else int)
def unit(v):return v/np.linalg.norm(v,axis=-1,keepdims=True)
def transform(n):
 if 'matrix' in n:return np.array(n['matrix']).reshape(4,4).T
 x,y,z,w=unit(np.array(n.get('rotation',[0,0,0,1.])))
 r=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
 m=np.eye(4);m[:3,:3]=r@np.diag(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0]);return m
meshes=[]
def walk(i,parent):
 n=J['nodes'][i];m=parent@transform(n)
 if 'mesh' in n:
  for p in J['meshes'][n['mesh']]['primitives']:
   assert p.get('mode',4)==4
   pos=access(p['attributes']['POSITION'])@m[:3,:3].T+m[:3,3]
   normals=unit(access(p['attributes']['NORMAL'])@np.linalg.inv(m[:3,:3]))
   tri=access(p['indices']).reshape(-1,3)
   meshes.append((n['name'],pos,normals,tri))
 for c in n.get('children',[]):walk(c,m)
for i in J['scenes'][J.get('scene',0)]['nodes']:walk(i,np.eye(4))
def classify(pos,tri,grid=1e-6):
 _,first,inv=np.unique(np.rint(pos/grid).astype(np.int64),axis=0,return_index=True,return_inverse=True)
 inv=inv.reshape(-1);faces=inv[tri];v=pos[first]
 fn=unit(np.cross(pos[tri[:,1]]-pos[tri[:,0]],pos[tri[:,2]]-pos[tri[:,0]]))
 assert np.all(np.isfinite(fn))
 e=defaultdict(list)
 for fi,f in enumerate(faces):
  assert len(set(f))==3
  for a,b in ((f[0],f[1]),(f[1],f[2]),(f[2],f[0])):
   e[min(a,b),max(a,b)].append((fi,a<b))
 out=[]
 for (a,b),inc in e.items():
  theta=None
  if len(inc)==1:kind='boundary'
  elif len(inc)>2:kind='nonmanifold'
  elif inc[0][1]==inc[1][1]:kind='winding'
  else:
   kind='paired';n1,n2=fn[inc[0][0]],fn[inc[1][0]]
   theta=math.degrees(math.atan2(np.linalg.norm(np.cross(n1,n2)),np.dot(n1,n2)))
  out.append((v[a],v[b],kind,theta))
 return out,len(v)
# synthetic geometry oracles
s=np.array([[0.,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1]])
for faces,expected in [([[0,1,2],[1,3,2]],0),([[0,1,2],[1,0,4]],90)]:
 ee,_=classify(s,np.array(faces));a=[x[3] for x in ee if x[2]=='paired'];assert len(a)==1 and abs(a[0]-expected)<1e-9
all_edges=[];verts=0;triangles=0
for name,p,n,f in meshes:
 ee,v=classify(p,f);all_edges.extend(ee);verts+=v;triangles+=len(f)
counts={k:sum(e[2]==k for e in all_edges) for k in ('paired','boundary','nonmanifold','winding')}
assert counts['nonmanifold']==counts['winding']==0 and triangles*3==2*counts['paired']+counts['boundary']
thresholds=[15,30,60,90]
# 1e-6 degree tolerance explicitly includes numerically exact right angles.
eps=1e-6
features={str(t):sum(e[2]=='paired' and e[3]+eps>=t for e in all_edges) for t in thresholds}
sensitivity={}
for grid in [1e-7,1e-6,1e-5]:
 ee=[q for _,p,n,f in meshes for q in classify(p,f,grid)[0]]
 sensitivity[str(grid)]={'edges':len(ee),'boundary':sum(q[2]=='boundary' for q in ee),'features':{str(t):sum(q[2]=='paired' and q[3]+eps>=t for q in ee) for t in thresholds}}
assert all(q==sensitivity['1e-06'] for q in sensitivity.values()),sensitivity
W,H=960,720
# looking at front (lens +z), slightly elevated/slightly right
allp=np.concatenate([m[1] for m in meshes]);center=(allp.min(0)+allp.max(0))/2
front=unit(np.array([.65,.48,1.]));right=unit(np.cross([0,1,0],front));up=np.cross(front,right);rot=np.stack([right,up,front],axis=1)
pp=(allp-center)@rot;scale=min(W*.85/np.ptp(pp[:,0]),H*.83/np.ptp(pp[:,1]));offset=np.array([W/2,H/2])-(np.array([pp[:,0].min()+pp[:,0].max(),-(pp[:,1].min()+pp[:,1].max())])/2)*scale
def project(p):
 q=(p-center)@rot
 return np.stack([q[...,0]*scale+offset[0],-q[...,1]*scale+offset[1],q[...,2]],axis=-1)
def generate_sampled():
 OUT.mkdir(exist_ok=True)
 yy,xx=np.mgrid[:H,:W];v=np.exp(-(((xx-W*.5)/(W*.7))**2+((yy-H*.42)/(H*.65))**2)*2)
 rgb=np.stack([9+11*v,16+18*v,25+22*v],axis=-1).astype(np.uint8);depth=np.full((H,W),-np.inf)
 key=unit(np.array([-.6,.9,1.]));fill=unit(np.array([.8,.2,.5]))
 for _,p,n,tri in meshes:
  q=project(p)
  for ids in tri:
   a,b,c=q[ids];xmin=max(0,int(np.floor(min(a[0],b[0],c[0]))));xmax=min(W-1,int(np.ceil(max(a[0],b[0],c[0]))));ymin=max(0,int(np.floor(min(a[1],b[1],c[1]))));ymax=min(H-1,int(np.ceil(max(a[1],b[1],c[1]))))
   if xmin>xmax or ymin>ymax:continue
   den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
   if abs(den)<1e-12:continue
   x,y=np.meshgrid(np.arange(xmin,xmax+1)+.5,np.arange(ymin,ymax+1)+.5)
   u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den;v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;w=1-u-v
   z=u*a[2]+v*b[2]+w*c[2];d=depth[ymin:ymax+1,xmin:xmax+1]
   hit=(u>=-1e-8)&(v>=-1e-8)&(w>=-1e-8)&(z>d)
   if not np.any(hit):continue
   nn=unit(u[hit,None]*n[ids[0]]+v[hit,None]*n[ids[1]]+w[hit,None]*n[ids[2]])
   # double-sided opaque clay material; orient toward camera
   nn=np.where((nn@front<0)[:,None],-nn,nn)
   l=.18+.62*np.maximum(0,nn@key)+.20*np.maximum(0,nn@fill)+.13*np.maximum(0,nn@unit(key+front))**22
   col=np.clip(l[:,None]*np.array([119,144,162])+np.array([8,11,14]),0,255).astype(np.uint8)
   d[hit]=z[hit];rgb[ymin:ymax+1,xmin:xmax+1][hit]=col
 # z-test sampled feature segments; tolerance max depth difference within a single projected
 # pixel on adjacent faces, capped to half a millimetre. Neighboring covered pixels allow silhouettes.
 masks={k:np.zeros((H,W),np.uint8) for k in ['all','boundary',*map(str,thresholds)]}
 visible={k:0 for k in masks}
 for p1,p2,kind,theta in all_edges:
  a,b=project(np.stack([p1,p2]));n=max(2,int(np.ceil(np.linalg.norm(b[:2]-a[:2])*2))+1);q=a+np.linspace(0,1,n)[:,None]*(b-a)
  x=np.clip(np.floor(q[:,0]).astype(int),1,W-2);y=np.clip(np.floor(q[:,1]).astype(int),1,H-2)
  # require frontmost actual surface in a neighboring pixel, no hidden line rendering
  ds=np.stack([depth[y+dy,x+dx] for dy,dx in [(0,0),(-1,0),(1,0),(0,-1),(0,1)]])
  nearest=np.max(ds,axis=0);hit=np.isfinite(nearest)&(q[:,2]>=nearest-.00020)
  if not np.any(hit):continue
  keys=['all']+(['boundary'] if kind=='boundary' else [str(t) for t in thresholds if kind=='paired' and theta+eps>=t])
  for k in keys:
   masks[k][y[hit],x[hit]]=255;visible[k]+=1
 def save(im,name):
  im.resize((720,540),Image.Resampling.LANCZOS).save(OUT/(name+'.webp'),lossless=True,method=6)
 base=Image.fromarray(rgb);save(base,'clay')
 for k,mask in masks.items():
  # All triangulation thinner; feature edges and actual open boundary deliberately colored.
  color=np.array([116,221,242] if k!='boundary' else [255,188,114]);alpha=np.asarray(Image.fromarray(mask).filter(ImageFilter.MaxFilter(3 if k!='all' else 1)),float)/255*(.79 if k!='all' else .65)
  image=np.round(rgb*(1-alpha[...,None])+color*alpha[...,None]).astype(np.uint8)
  save(Image.fromarray(image),k)
 metrics={'sourceSha256':hashlib.sha256(RAW).hexdigest(),'triangles':triangles,'storedVertices':sum(len(m[1]) for m in meshes),'weldedVertices':verts,'meshNodes':len(meshes),'edges':len(all_edges),'counts':counts,'thresholds':thresholds,'features':features,'visibleSampledEdges':visible,'gridMeters':1e-6,'thresholdToleranceDegrees':eps,'sensitivity':sensitivity,'rasterSize':[720,540],'view':'orthographic elevated front, opaque illustrative clay; sampled depth tolerance 0.2 mm'}
 for p in OUT.glob('*.webp'): print(p.name,p.stat().st_size)
 (OUT/'metrics.json').write_text(json.dumps(metrics,indent=2)+'\n');print(json.dumps(metrics,indent=2))

if __name__=='__main__':
 generate_sampled()
