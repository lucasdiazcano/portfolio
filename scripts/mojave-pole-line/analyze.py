"""Fixed pooled ABBA acceptance; diagnostic scene-vs-cached active intervals.
Run only after exactly eight fixed dry software arms, no retry-until-pass.
"""
import json,math,statistics as st,sys
from collections import Counter
from pathlib import Path
rows=json.loads(Path(sys.argv[1]).read_text());assert len(rows)==8

def metrics(values):
    x=sorted(values)
    if not x:return None
    return dict(n=len(x),p50=st.median(x),mean=st.mean(x),p95=x[math.ceil(len(x)*.95)-1])

results=[]
for width in (1000,390):
    run=[r for r in rows if r['width']==width]
    assert [(r['arm'],r['rep']) for r in run]==[('A',1),('B',1),('B',2),('A',2)]
    for mode in ('idle','active'):
        vals={arm:[f for r in run if r['arm']==arm for f in (r['frames'] if mode=='idle' else r['active']['rows'])] for arm in ('A','B')}
        if mode=='idle':assert all(f['scene']==0 for fs in vals.values() for f in fs)
        all_metrics={arm:metrics([f['ms'] for f in fs]) for arm,fs in vals.items()}
        delta={k:(all_metrics['B'][k]/all_metrics['A'][k]-1)*100 for k in ['p50','mean','p95']}
        gate={'p50':15,'mean':15,'p95':25} if mode=='idle' else {'p50':20,'mean':20,'p95':30}
        diag={arm:{str(scene):metrics([f['ms'] for f in fs if f['scene']==scene]) for scene in sorted({f['scene'] for f in fs})} for arm,fs in vals.items()}
        result=dict(width=width,mode=mode,metrics=all_metrics,delta_pct=delta,gate=gate,passed=all(delta[k]<=v for k,v in gate.items()),diagnostics_scene_draws=diag,actual_scene_distribution={arm:dict(Counter(f['scene'] for f in fs)) for arm,fs in vals.items()})
        results.append(result)
print(json.dumps(results,indent=2));sys.exit(0 if all(r['passed'] for r in results) else 1)
