"""Analytic orthographic feature visibility: affine triangle/depth intervals, opaque GLB."""
from collections import defaultdict
from pathlib import Path
import hashlib, importlib.util, json, math, time
import numpy as np
from PIL import Image, ImageDraw

EPS_T = 1e-10
EPS_SLOPE = 1e-14
EPS_AREA = 1e-12
DEPTH = 1e-6
CELL = 32

def merge_intervals(intervals):
    result=[]
    for lo,hi in sorted(intervals):
        if hi<=lo+EPS_T:continue
        if not result or lo>result[-1][1]+EPS_T:result.append([float(lo),float(hi)])
        else:result[-1][1]=max(result[-1][1],float(hi))
    return result

def complement(intervals):
    out=[];last=0.
    for lo,hi in intervals:
        if lo>last+EPS_T:out.append([last,lo])
        last=hi
    if last<1-EPS_T:out.append([last,1.])
    return out

class Visibility:
    def __init__(self, triangles, cell=CELL):
        self.T=np.asarray(triangles,dtype=np.float64)
        P=self.T[:,:,:2];self.z=self.T[:,:,2];self.lo=P.min(1);self.hi=P.max(1)
        A,B,C=P[:,0],P[:,1],P[:,2];self.origin=C
        den=(B[:,1]-C[:,1])*(A[:,0]-C[:,0])+(C[:,0]-B[:,0])*(A[:,1]-C[:,1])
        good=abs(den)>EPS_AREA
        safe=np.where(good,den,1)
        self.u=np.stack([B[:,1]-C[:,1],C[:,0]-B[:,0]],1)/safe[:,None]
        self.v=np.stack([C[:,1]-A[:,1],A[:,0]-C[:,0]],1)/safe[:,None]
        self.grid=defaultdict(list);self.cell=cell;self.valid=good
        for i in np.flatnonzero(good):
            a=np.floor(self.lo[i]/cell).astype(int);b=np.floor(self.hi[i]/cell).astype(int)
            for y in range(a[1],b[1]+1):
                for x in range(a[0],b[0]+1):self.grid[x,y].append(i)
    def candidates(self,a,b):
        lo=np.minimum(a[:2],b[:2]);hi=np.maximum(a[:2],b[:2])
        first=np.floor(lo/self.cell).astype(int);last=np.floor(hi/self.cell).astype(int)
        ids=np.array(sorted({i for y in range(first[1],last[1]+1) for x in range(first[0],last[0]+1) for i in self.grid[x,y]}),dtype=np.int64)
        return ids[np.all(self.hi[ids]>=lo,axis=1)&np.all(self.lo[ids]<=hi,axis=1)]
    def hidden(self,a,b,tolerance=DEPTH,ids=None):
        ids=self.candidates(a,b) if ids is None else np.asarray(ids,dtype=np.int64)
        ids=ids[self.valid[ids]]
        if not len(ids):return [],0
        def weights(q):
            d=q[:2]-self.origin[ids]
            u=np.sum(self.u[ids]*d,axis=1);v=np.sum(self.v[ids]*d,axis=1)
            return np.stack([u,v,1-u-v],axis=1)
        w0,w1=weights(a),weights(b)
        zref=self.z[ids,0];dz=self.z[ids]-zref[:,None]
        gap0=np.sum(dz*w0,axis=1)+(zref-a[2])-tolerance
        gap1=np.sum(dz*w1,axis=1)+(zref-b[2])-tolerance
        values=np.column_stack([w0,gap0]);delta=np.column_stack([w1,gap1])-values
        low=np.zeros(len(ids));high=np.ones(len(ids));alive=np.ones(len(ids),bool)
        for c in range(4):
            q,d=values[:,c],delta[:,c]
            t=np.divide(-q,d,out=np.zeros_like(q),where=abs(d)>EPS_SLOPE)
            low=np.maximum(low,np.where(d>EPS_SLOPE,t,-np.inf))
            high=np.minimum(high,np.where(d< -EPS_SLOPE,t,np.inf))
            # Strict depth inequality: a constant equal-depth/tolerance tie is not hidden.
            alive&=(abs(d)>EPS_SLOPE)|((q>EPS_SLOPE) if c==3 else (q>=0))
        alive&=(high>low+EPS_T)
        return merge_intervals(zip(low[alive],high[alive])),len(ids)

def load_geometry():
    path=Path(__file__).with_name('generate-feature-edges.py')
    spec=importlib.util.spec_from_file_location('feature_source',path)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module

def overlay(base,lines,show_hidden,mode,scale):
    # 2x supersampling of stroke raster, not of visibility. Exact interval endpoints
    # remain float64 until drawing. Existing opaque clay is preserved.
    W,H=base.size;ss=2
    visible=Image.new('L',(W*ss,H*ss));hidden=Image.new('L',visible.size)
    dV=ImageDraw.Draw(visible);dH=ImageDraw.Draw(hidden)
    px=scale*ss
    def point(a,b,t):return tuple((a[:2]+t*(b[:2]-a[:2]))*px)
    for a,b,hid,vis in lines:
        projected=np.linalg.norm(b[:2]-a[:2])*scale
        if projected<1e-12:continue
        if show_hidden:
            # Dashes anchored at edge start in displayed-pixel units. Gap 2.5 px,
            # dash 3.5 px; actual partial intervals clipped at boundaries.
            period=6.;dash=3.5
            for lo,hi in hid:
                pos=lo*projected;end=hi*projected
                for j in range(math.floor(pos/period),math.ceil(end/period)):
                    u=max(pos,j*period);v=min(end,j*period+dash)
                    if v>u: dH.line([point(a,b,u/projected),point(a,b,v/projected)],fill=255,width=2)
        for lo,hi in vis:dV.line([point(a,b,lo),point(a,b,hi)],fill=255,width=3)
    rgb=np.asarray(base.convert('RGB'),dtype=np.float64)
    if show_hidden:
        alpha=np.asarray(hidden.resize((W,H),Image.Resampling.LANCZOS),dtype=np.float64)/255*.58
        rgb=rgb*(1-alpha[...,None])+np.array([214,147,87])*alpha[...,None]
    alpha=np.asarray(visible.resize((W,H),Image.Resampling.LANCZOS),dtype=np.float64)/255*.90
    color=np.array([119,227,243] if mode!='boundary' else [132,235,244])
    rgb=rgb*(1-alpha[...,None])+color*alpha[...,None]
    return Image.fromarray(np.uint8(np.clip(np.rint(rgb),0,255)))

def main():
    g=load_geometry();out=g.OUT
    source=hashlib.sha256(g.RAW).hexdigest()
    old=json.loads((out/'metrics.json').read_text())
    assert source==old['sourceSha256']
    T=np.concatenate([g.project(p)[f] for _,p,n,f in g.meshes]);visibility=Visibility(T)
    modes=['15','30','60','90','boundary']
    records={m:[] for m in modes}
    stats={m:dict(total=0,visible=0,partial=0,hidden=0,totalLengthM=0.,visibleLengthM=0.,projectedDegenerate=0) for m in modes}
    candidates=0;t0=time.perf_counter()
    for p1,p2,kind,theta in g.all_edges:
        selected=(['boundary'] if kind=='boundary' else [m for m in modes[:-1] if kind=='paired' and theta+g.eps>=int(m)])
        if not selected:continue
        a,b=g.project(np.stack([p1,p2]));length=float(np.linalg.norm(p2-p1))
        hid,n=visibility.hidden(a,b);candidates+=n;vis=complement(hid)
        fraction=sum(v-u for u,v in vis)
        assert abs(fraction+sum(v-u for u,v in hid)-1)<1e-9
        for m in selected:
            st=stats[m];st['total']+=1;st['totalLengthM']+=length;st['visibleLengthM']+=length*fraction
            st['visible']+=fraction>EPS_T;st['partial']+=EPS_T<fraction<1-EPS_T;st['hidden']+=fraction<=EPS_T
            st["projectedDegenerate"]+=int(np.linalg.norm(b[:2]-a[:2])<1e-12)
            records[m].append((a,b,hid,vis))
    elapsed=time.perf_counter()-t0
    base=Image.open(out/'clay.webp').convert('RGB');scale=base.width/g.W
    images={}
    for mode in modes:
        st=stats[mode];assert st['total']==(old['counts']['boundary'] if mode=='boundary' else old['features'][mode])
        assert st['visible']+st['hidden']==st['total']
        for method in ['visible','hidden']:
            filename=f'exact-{mode}-{method}.webp';path=out/filename
            overlay(base,records[mode],method=='hidden',mode,scale).save(path,lossless=True,method=6)
            data=path.read_bytes();images[f'{mode}-{method}']={'file':filename,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
    metrics={'schema':1,'sourceSha256':source,'claySha256':hashlib.sha256((out/'clay.webp').read_bytes()).hexdigest(),
        'rasterSize':list(base.size),'triangleCount':len(T),'depthToleranceM':DEPTH,'areaTolerancePixelSquared':EPS_AREA,
        'parameterTolerance':EPS_T,'slopeTolerance':EPS_SLOPE,'tilePx':CELL,'candidateTests':candidates,'clipSeconds':elapsed,
        'modes':stats,'images':images}
    (out/'exact-metrics.json').write_text(json.dumps(metrics,indent=2)+'\n')
    print(json.dumps(metrics,indent=2))

if __name__=='__main__':main()
