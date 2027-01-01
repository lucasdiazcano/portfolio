"""Fixed pooled actual input→observable state/final compositor submission upper-bound latency.
Never treat zero-idle-frame demand as FPS or compare idle RAF intervals.
"""
import json,math,statistics as st,sys
from pathlib import Path
rows=json.loads(Path(sys.argv[1]).read_text());assert len(rows)==8
names=['night','day','projects','stats','focus','leave-focus','amber','green','orbit'];out=[]
for width in (1000,390):
 r=[x for x in rows if x['w']==width];assert [(x['arm'],x['rep']) for x in r]==[('A',1),('B',1),('B',2),('A',2)];assert all(x['pass'] and [e['name'] for e in x['events']]==names for x in r)
 values={a:[e for x in r if x['arm']==a for e in x['events']] for a in ['A','B']}
 def metrics(es):
  x=sorted(e['latency'] for e in es);return dict(n=len(x),p50=st.median(x),mean=st.mean(x),p95=x[math.ceil(len(x)*.95)-1],outputs=sum(e['outputs'] for e in es),calls=sum(e['calls'] for e in es),scene=sum(e['scene'] for e in es),outputAfterState=sum(e['outputWasAfterState'] for e in es))
 m={a:metrics(es) for a,es in values.items()};d={k:(m['B'][k]/m['A'][k]-1)*100 for k in ['p50','mean','p95']};gate={'p50':20,'mean':20,'p95':30};out.append(dict(width=width,metrics=m,delta_pct=d,gate=gate,passed=all(d[k]<=v for k,v in gate.items()),by_event={n:{a:metrics([e for e in es if e['name']==n]) for a,es in values.items()} for n in names}))
print(json.dumps(out,indent=2));sys.exit(0 if all(x['passed'] for x in out) else 1)
