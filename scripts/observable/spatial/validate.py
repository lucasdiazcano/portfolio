"""Validate embedded GLB mesh primitives and metric world coordinates; no external data."""
import json,struct,hashlib,sys,math
from pathlib import Path
import numpy as np
src,out=map(Path,sys.argv[1:]);b=src.read_bytes()
magic,version,total=struct.unpack_from('<4sII',b);assert magic==b'glTF' and version==2 and total==len(b)
l,t=struct.unpack_from('<I4s',b,12);assert t==b'JSON';g=json.loads(b[20:20+l]);binl,bint=struct.unpack_from('<I4s',b,20+l);assert bint==b'BIN\0';raw=b[28+l:28+l+binl];assert 28+l+binl==len(b)
def accessor(idx):
 a=g['accessors'][idx];v=g['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3}[a['type']];dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);base=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',n*dt.itemsize);assert base+(a['count']-1)*stride+n*dt.itemsize<=v.get('byteOffset',0)+v['byteLength']<=len(raw);return np.ndarray((a['count'],n),dtype=dt,buffer=raw,offset=base,strides=(stride,dt.itemsize)).copy()
def matrix(n):
 if 'matrix' in n:return np.array(n['matrix']).reshape((4,4)).T
 x,y,z,w=n.get('rotation',[0,0,0,1]);R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);M=np.eye(4);M[:3,:3]=R@np.diag(n.get('scale',[1,1,1]));M[:3,3]=n.get('translation',[0,0,0]);return M
lo=np.full(3,np.inf);hi=-lo;counts={};vertices=tris=invalid=degenerate=meshes=0
def visit(idx,parent,component):
 global lo,hi,vertices,tris,invalid,degenerate,meshes
 n=g['nodes'][idx];M=parent@matrix(n)
 if 'mesh' in n:
  meshes+=1
  for p in g['meshes'][n['mesh']]['primitives']:
   assert p.get('mode',4)==4
   pos=accessor(p['attributes']['POSITION']).astype(float);inds=accessor(p['indices']).reshape((-1,3));invalid+=int(np.count_nonzero(inds>=len(pos)));assert invalid==0 and np.isfinite(pos).all()
   world=pos@M[:3,:3].T+M[:3,3];lo=np.minimum(lo,world.min(0));hi=np.maximum(hi,world.max(0));verts=world[inds];degenerate+=int(np.count_nonzero(np.linalg.norm(np.cross(verts[:,1]-verts[:,0],verts[:,2]-verts[:,0]),axis=1)<1e-14))
   vertices+=len(pos);tris+=len(inds);counts[component]+=len(inds)
 for child in n.get('children',[]):visit(child,M,component)
components=[]
for idx in g['scenes'][g.get('scene',0)]['nodes']:
 name=g['nodes'][idx]['name'];components.append(name);counts[name]=0;visit(idx,np.eye(4),name)
assert len(components)==7 and all(counts.values()) and len(g['meshes'])==meshes
assert not any('uri' in r for r in g.get('buffers',[])+g.get('images',[]));assert not degenerate,degenerate
record=dict(label='SAE / 01 · optical camera specimen',source='Original public procedural Blender specimen, no imagery or private assets',variant='web_high',sha256=hashlib.sha256(b).hexdigest(),sizeBytes=len(b),components=components,componentTriangles=counts,meshes=meshes,triangles=tris,vertices=vertices,materialCount=len(g['materials']),dimensionsMm=[round(float(v),3) for v in (hi-lo)*1000],invalidIndices=invalid,degenerateFaces=degenerate,externalUris=[],axis='Y-up, right-handed',internalValidation='passed',khronosValidator='not installed; not run',compression='uncompressed GLB',notes='Metric original camera specimen, not photogrammetry. PBR optical finishes are illustrative; not a physical lens model.')
out.write_text(json.dumps(record,indent=2)+'\n');print(json.dumps(record,indent=2))
