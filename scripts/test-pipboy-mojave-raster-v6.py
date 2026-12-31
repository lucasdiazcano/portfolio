import os,pathlib,json,numpy as np
from PIL import Image
root=pathlib.Path(os.environ.get('PIPBOY_MOJAVE_V6_NATIVE','/tmp/pipboy-mojave-v6-native'));mobile=pathlib.Path(os.environ.get('PIPBOY_MOJAVE_V6_MOBILE','/tmp/pipboy-mojave-v6-mobile'));v5prefix=os.environ.get('PIPBOY_MOJAVE_V5_PREFIX','/tmp/pipboy-mojave-v5-');refs={'en-1440-day-front':('native','en-1440-day-front'),'en-1440-night-front':('native','en-1440-night-front'),'en-1440-day-side':('native','en-1440-day-side'),'en-1440-day-rear':('native','en-1440-day-rear'),'en-1440-day-reset':('native','en-1440-day-reset'),'en-1440-day-focus':('focus','en-1440-day-focus'),'en-1440-night-focus':('focus','en-1440-night-focus')}
for prefix,w in [('es',390),('en',320)]:
 for suffix in ['day-front','day-focus','night-focus','day-restored']:
  n=f'{prefix}-{w}-{suffix}';refs[n]=('mobile',n)
rows=[]
for n,(d,ref) in refs.items():
 p=(root if '1440' in n else mobile)/(n+'.png');q=pathlib.Path(v5prefix+d)/(ref+'.png')
 if not p.exists():continue
 a=np.asarray(Image.open(p).convert('RGB'),dtype=np.int16);b=np.asarray(Image.open(q).convert('RGB'),dtype=np.int16);w=a.shape[1];y0,y1=(113,868) if w==1440 else (180,798 if w==390 else 594);delta=np.abs(a[y0:y1]-b[y0:y1]);px=np.max(delta,axis=-1)
 # All actual canvas pixels, including transparent glass and sky/geometry silhouettes.
 r=dict(name=n,pixels=int(px.size),mae=float(delta.mean()),p99=float(np.percentile(delta,99)),p99max=float(np.percentile(px,99)),max=int(delta.max()),different=int((px>0).sum()),gt2=int((px>2).sum()),gt16=int((px>16).sum()),within_1=float((px<=1).mean()));r['pass']=r['mae']<=.1 and r['p99']<=1 and r['within_1']>=.99;rows.append(r);print(r,flush=True)
(root/'raster-compare.json').write_text(json.dumps(rows,indent=2))
assert all(r['pass'] for r in rows),'actual same-view raster mismatch; no hidden image quality concession'
