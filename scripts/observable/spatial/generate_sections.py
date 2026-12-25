"""Offline section atlas for the public GLB; no web runtime mesh processing."""
import argparse, hashlib, json, math, struct, time
from pathlib import Path
import numpy as np

NAMES=('Body','TopPlate','LensBarrel','LensGlass','ShutterButton','Dial','Viewfinder')
AXES={'x':(0,2,1),'y':(1,0,2),'z':(2,0,1)}
def geometry(path,expected):
    data=path.read_bytes();digest=hashlib.sha256(data).hexdigest()
    if digest!=expected: raise ValueError('GLB does not match validation record')
    magic,v,total=struct.unpack_from('<4sII',data)
    if (magic,v,total)!=(b'glTF',2,len(data)): raise ValueError('not GLB 2')
    size,kind=struct.unpack_from('<I4s',data,12);g=json.loads(data[20:20+size]);n,typ=struct.unpack_from('<I4s',data,20+size)
    if kind!=b'JSON' or typ!=b'BIN\0' or n+28+size!=len(data): raise ValueError('invalid chunks')
    buf=data[28+size:];groups={k:[] for k in NAMES}
    def acc(i):
        a=g['accessors'][i];vw=g['bufferViews'][a['bufferView']]
        if 'sparse' in a or vw.get('buffer',0)!=0:raise ValueError('unsupported accessor')
        dtype=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);cols={'SCALAR':1,'VEC3':3}[a['type']]
        off=vw.get('byteOffset',0)+a.get('byteOffset',0);stride=vw.get('byteStride',cols*dtype.itemsize)
        if off+(a['count']-1)*stride+cols*dtype.itemsize>vw.get('byteOffset',0)+vw['byteLength']:raise ValueError('accessor bounds')
        return np.ndarray((a['count'],cols),dtype=dtype,buffer=buf,offset=off,strides=(stride,dtype.itemsize)).copy()
    def visit(i,parent,group):
        node=g['nodes'][i];x,y,z,w=node.get('rotation',[0,0,0,1])
        mat=np.eye(4);mat[:3,:3]=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])@np.diag(node.get('scale',[1,1,1]));mat[:3,3]=node.get('translation',[0,0,0])
        if 'matrix' in node:mat=np.array(node['matrix']).reshape(4,4).T
        M=parent@mat
        if 'mesh' in node:
            for prim in g['meshes'][node['mesh']]['primitives']:
                if prim.get('mode',4)!=4:raise ValueError('non-triangle')
                p=acc(prim['attributes']['POSITION']).astype(float);ids=acc(prim['indices']).reshape(-1,3)
                if not np.isfinite(p).all() or ids.max()>=len(p):raise ValueError('invalid mesh')
                groups[group].append(((p@M[:3,:3].T+M[:3,3])*1000)[ids])
        for child in node.get('children',[]):visit(child,M,group)
    for i in g['scenes'][g.get('scene',0)]['nodes']:visit(i,np.eye(4),g['nodes'][i]['name'])
    return {k:np.concatenate(groups[k]) for k in NAMES}

def intersect(t,axis,x):
    """Plane never on a sampled vertex: select exactly two crossing edges."""
    a=t[:,:,axis]-x;hit=(a.min(1)<0)&(a.max(1)>0);t=t[hit];a=a[hit]
    if not len(t):return np.empty((0,2,3))
    b=np.roll(a,-1,axis=1);v=np.roll(t,-1,axis=1);cross=(a<0)!=(b<0)
    if np.any(cross.sum(axis=1)!=2):raise ValueError('degenerate cut')
    aa=a[cross];bb=b[cross];p=t[cross];q=v[cross];u=aa/(aa-bb);return (p+(q-p)*u[:,None]).reshape(-1,2,3)
def scalar_ref(t,axis,x):
    out=[]
    for tri in t:
        ab=[]
        for a,b in zip(tri,np.roll(tri,-1,axis=0)):
            da=float(a[axis]-x);db=float(b[axis]-x)
            if da*db<0:ab.append(a+(b-a)*(da/(da-db)))
        if len(ab)==2:out.append(ab)
    return np.array(out).reshape(-1,2,3)
def path_data(segments,u,v):
    # Integer 0.01 mm units. Join common endpoints but never invent segments.
    q=np.round(segments[:,:,[u,v]]*100).astype(int);edges=set()
    for a,b in q:
        a=tuple(a);b=tuple(b)
        if a!=b:edges.add(tuple(sorted((a,b))))
    adjacency={}
    for a,b in edges:adjacency.setdefault(a,set()).add(b);adjacency.setdefault(b,set()).add(a)
    def consume(a,b):
        adjacency[a].remove(b);adjacency[b].remove(a)
    paths=[]
    def walk(a):
        points=[a]
        while adjacency[a]:
            b=min(adjacency[a]);consume(a,b);points.append(b)
            if len(adjacency[b])!=1:break
            a=b
        return points
    for a in sorted(adjacency):
        while len(adjacency[a]) and len(adjacency[a])!=2:paths.append(walk(a))
    for a in sorted(adjacency):
        while adjacency[a]:paths.append(walk(a))
    assert all(not n for n in adjacency.values())
    assert sum(len(p)-1 for p in paths)==len(edges)
    # The affine SVG map flips vertical display coordinate; integer values
    # stay physical and all endpoints are retained.
    return ''.join('M'+'L'.join(f'{a/100:.2f},{-b/100:.2f}' for a,b in p) for p in paths),len(edges)
def main():
    pa=argparse.ArgumentParser();pa.add_argument('glb',type=Path);pa.add_argument('validation',type=Path);pa.add_argument('locators',type=Path);pa.add_argument('out',type=Path);a=pa.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    valid=json.loads(a.validation.read_text());g=geometry(a.glb,valid['sha256']);allp=np.concatenate(list(g.values()));bounds=[allp.min((0,1)).tolist(),allp.max((0,1)).tolist()]
    assert {k:len(v) for k,v in g.items()}==valid['componentTriangles']
    loc=json.loads(a.locators.read_text());meta={'version':1,'sourceSha256':valid['sha256'],'triangles':valid['triangles'],'components':NAMES,'boundsMm':bounds,'axes':{},'coordinatePrecisionMm':.01}
    metrics={'maxPlaneResidualMm':0,'crossingSegments':0,'uniqueDrawnSegments':0,'benchmark':[]}
    for key,(axis,u,v) in AXES.items():
       low,high=bounds[0][axis],bounds[1][axis];verts=allp[:,:,axis].reshape(-1);slices=[]
       for i in range(25):
           x=low+(high-low)*(.02+.96*i/24)
           # Avoid tolerance/degenerate vertex cases and document actual position.
           while np.min(abs(verts-x))<1e-7:x+=1e-5
           paths=[];counts=[];lengths=[];total=0
           for name in NAMES:
               seg=intersect(g[name],axis,x)
               if len(seg):
                   residual=float(np.max(abs(seg[:,:,axis]-x)));metrics['maxPlaneResidualMm']=max(metrics['maxPlaneResidualMm'],residual)
                   assert residual<1e-9
               path,n=path_data(seg,u,v);paths.append(path);counts.append(n);lengths.append(round(float(np.linalg.norm(seg[:,0]-seg[:,1],axis=1).sum()),3));total+=len(seg)
           metrics['crossingSegments']+=total;metrics['uniqueDrawnSegments']+=sum(counts)
           slices.append({'positionMm':round(x,8),'paths':paths,'counts':counts,'lengthsMm':lengths,'crossingTriangles':total})
       # Independent scalar reference for the middle planes; compare full endpoints.
       x=slices[12]['positionMm'];t0=time.perf_counter();r=scalar_ref(allp,axis,x);ts=time.perf_counter()-t0;t0=time.perf_counter();z=intersect(allp,axis,x);tv=time.perf_counter()-t0
       assert r.shape==z.shape and np.allclose(r,z,atol=1e-9)
       metrics['benchmark'].append({'axis':key,'scalarSeconds':ts,'vectorSeconds':tv,'sameSegments':len(r),'maxAbsMm':float(np.max(abs(r-z)))})
       (a.out/(key+'.json')).write_text(json.dumps(slices,separators=(',',':'))+'\n')
       meta['axes'][key]={'count':len(slices),'view':loc[key]['view'],'locatorMin':loc[key]['min'],'locatorMax':loc[key]['max'],'projectedAxes':[u,v],'defaultIndex':12,'defaultSlice':slices[12]}
    (a.out/'meta.json').write_text(json.dumps(meta,separators=(',',':'))+'\n')
    print(json.dumps(metrics,indent=2))
if __name__=='__main__':main()
