"""Independent test fixtures and point oracle for interval clipping."""
import importlib.util, math, json
from pathlib import Path
import numpy as np
path=Path(__file__).with_name('generate-feature-hidden-lines.py')
spec=importlib.util.spec_from_file_location('hidden',path);h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
def close(actual,expected,tol=1e-10):
    assert np.array(actual).shape==np.array(expected).shape,(actual,expected)
    assert np.max(np.abs(np.array(actual)-np.array(expected)),initial=0)<tol,(actual,expected)
def clip(T,a,b,tol=0.):
    return h.Visibility(np.asarray(T,dtype=float)).hidden(np.array(a,dtype=float),np.array(b,dtype=float),tol)[0]
# Triangle y=0 slice x in [2,4], wing height±1. Positive depth nearer.
t1=[[2,-1,1],[2,1,1],[6,-1,1]]
a=[0,0,0];b=[10,0,0]
close(clip([t1],a,b),[[.2,.4]])
t2=[[5,-1,1],[5,1,1],[9,-1,1]]
close(clip([t1,t2],a,b),[[.2,.4],[.5,.7]])
t3=[[3,-1,1],[3,1,1],[9,-1,1]]
close(clip([t1,t3],a,b),[[.2,.6]])
# Depth crossing over same screen triangle. At x=3 depth changes sign.
t4=[[2,-1,-1],[2,1,-1],[6,-1,3]]
close(clip([t4],a,b),[[.3,.4]])
close(clip([t4],a,b,.2),[[.32,.4]])
close(clip([t4],b,a),[[.6,.7]])
for z in [0,-.1]:
    assert clip([[[2,-1,z],[2,1,z],[6,-1,z]]],a,b)==[]
assert clip([[[2,-1,.1],[2,1,.1],[6,-1,.1]]],a,b,.1)==[]
assert clip([[[2,0,1],[3,0,1],[4,0,1]]],a,b)==[]
close(h.complement([[.2,.4],[.5,.7]]),[[0,.2],[.4,.5],[.7,1]])
# Independent brute force point oracle via direct linear solves, no use of candidate coefficients.
rng=np.random.default_rng(2219);checks=0
for trial in range(100):
    T=rng.uniform(-5,5,size=(16,3,3));v=h.Visibility(T,cell=2)
    a,b=rng.uniform(-4,4,size=(2,3));intervals,_=v.hidden(a,b,1e-6)
    rev,_=v.hidden(b,a,1e-6)
    close(rev,[[1-y,1-x] for x,y in intervals[::-1]],1e-9)
    for t in rng.uniform(.001,.999,40):
        q=a+t*(b-a);actual=any(x<t<y for x,y in intervals)
        seen=False
        for tri in T:
            M=np.vstack([tri[:,:2].T,np.ones(3)])
            if abs(np.linalg.det(M))<1e-12:continue
            w=np.linalg.solve(M,np.r_[q[:2],1])
            if np.min(w)>=0 and np.dot(w,tri[:,2])-q[2]>1e-6:seen=True;break
        assert actual==seen,(trial,t,actual,seen,intervals)
        checks+=1
print('Analytic intervals, strict ties, unions, reversal and',checks,'independent point solves passed')
# Optional native source/grid vs full-triangle clip comparison (same interval solver;
# this tests acceleration/candidate completeness, not independent geometry formulas).
if __name__=='__main__' and '--native' in __import__('sys').argv:
    import time,statistics
    g=h.load_geometry();T=np.concatenate([g.project(p)[f] for _,p,n,f in g.meshes]);v=h.Visibility(T)
    selected=[(g.project(np.stack([a,b])),kind,theta) for a,b,kind,theta in g.all_edges if kind=='boundary' or (kind=='paired' and theta+g.eps>=15)]
    idx=np.random.default_rng(98631).choice(len(selected),128,replace=False);all_ids=np.arange(len(T))
    def run(use_grid):
        first=time.perf_counter();results=[]
        for i in idx:
            (a,b),_,_=selected[i]
            results.append(v.hidden(a,b,ids=None if use_grid else all_ids)[0])
        return results,time.perf_counter()-first
    grid_times=[];direct_times=[]
    for i in range(3):
        if i%2:direct,dt=run(False);grid,gt=run(True)
        else:grid,gt=run(True);direct,dt=run(False)
        for a,b in zip(grid,direct):close(a,b,1e-9)
        grid_times.append(gt);direct_times.append(dt)
    print(json.dumps({'nativeEdges':128,'triangles':len(T),'gridMedianSeconds':statistics.median(grid_times),'unfilteredMedianSeconds':statistics.median(direct_times),'ratio':statistics.median(direct_times)/statistics.median(grid_times)},indent=2))
