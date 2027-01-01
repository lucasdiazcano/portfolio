"""Fixed pre/post physical reflection ROI; no visual threshold retuning."""
import json,sys,re
from collections import Counter
from pathlib import Path
import numpy as np
from PIL import Image
p=Path(sys.argv[1]);rows=json.loads((p/'results.json').read_text())
assert len(rows)==16 and all(r['pass'] for r in rows)
roi={1000:(674,210,823,573),390:(276,405,347,575)}
def pix(w,mode,time,arm,tag):
 return np.asarray(Image.open(p/f'{w}-{mode}-{time}-{arm}-{tag}.png').convert('RGB')).astype(np.int16)
def metric(a,b,w):
 d=abs(a-b);x0,y0,x1,y1=roi[w];z=d[y0:y1,x0:x1];return dict(changed=int((d.max(2)>0).sum()),gt3=int((d.max(2)>3).sum()),max=int(d.max()),mean=float(d.mean()),controlsMAE=float(z.mean()),controlsGT3=int((z.max(2)>3).sum()))
out=[]
for w in [1000,390]:
 for mode in ['continuous','demand']:
  for time in ['day','night']:
   ar={a:next(r for r in rows if r['w']==w and r['mode']==mode and r['time']==time and r['arm']==a) for a in ['original','candidate']}
   initial={a:pix(w,mode,time,a,'before') for a in ar}
   before=metric(initial['original'],initial['candidate'],w);cycles=[]
   for n in range(1,3 if time=='day' else 2):
    m={a:metric(initial[a],pix(w,mode,time,a,'restore'+str(n)),w) for a in ar}
    old=m['original']['gt3'];new=m['candidate']['gt3'];reduction=(old-new)/old if old else float(new==0)
    # Initial baseline must actually show the historical defect; if original
    # doesn't reproduce it in a case, that case proves only no added defect.
    target=old==0 and new==0 or old>0 and reduction>=.95
    warnings={a:Counter(re.match(r'WebGL: (INVALID_[A-Z_]+|OUT_OF_MEMORY|CONTEXT_LOST_WEBGL)(?:: ([^:]+))?',v).group(0) for v in ar[a]['cycles'][n-1]['warnings'] if re.match(r'WebGL: (INVALID_[A-Z_]+|OUT_OF_MEMORY|CONTEXT_LOST_WEBGL)',v)) for a in ar}
    lifecycle=all(count<=warnings['original'].get(kind,0) for kind,count in warnings['candidate'].items())
    cycles.append(dict(cycle=n,metrics=m,reduction=reduction,glWarnings=warnings,lifecyclePassed=lifecycle,passed=target and m['candidate']['controlsMAE']<=1 and lifecycle))
   out.append(dict(width=w,mode=mode,time=time,before=before,cycles=cycles,passed=before['changed']==0 and all(c['passed'] for c in cycles)))
reproduced=any(r['time']=='day' and any(c['metrics']['original']['gt3']>=10000 for c in r['cycles']) for r in out)
print(json.dumps(dict(reproducedMeaningfulBaseline=reproduced,cases=out),indent=2));sys.exit(0 if reproduced and all(r['passed'] for r in out) else 1)
