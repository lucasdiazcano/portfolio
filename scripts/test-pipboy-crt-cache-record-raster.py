"""Check all real bilingual selected record screenshots, not just store state."""
import pathlib,json,os
import numpy as np
from PIL import Image
root=pathlib.Path(os.environ.get('PIPBOY_CRT_RECORD_OUT','/tmp/pipboy-crt-cache-records'))
rows={r['arm']:r for r in json.loads((root/'results.json').read_text())}
assert set(rows)=={'cached','continuous'}
a,b=rows['cached']['shots'],rows['continuous']['shots']
assert len(a)==len(b) and len(a)>=31
report=[];prior={}
for x,y in zip(a,b):
    assert x['name']==y['name'] and x['rect']==y['rect'] and x['state']==y['state']
    assert x['updates']>0
    assert x['raw']==y['raw'] and x['raw']['bytes']==5701632,(x['name'],x['raw'],y['raw'])
    n=x['name'];im=np.asarray(Image.open(root/f'cached-{n}.png').convert('RGB'),dtype=np.int16);ref=np.asarray(Image.open(root/f'continuous-{n}.png').convert('RGB'),dtype=np.int16)
    d=np.abs(im-ref)
    assert d.max()<=1 and d.mean()<=.001,(n,int(d.max()),float(d.mean()))
    category=n.split('-')[0]
    if category in ('STATS','PROJECTS','SKILLS','DATA') and category in prior:
        assert np.any(im!=prior[category]),('stale selected record',n)
    prior[category]=im
    report.append(dict(name=n,updates=x['updates'],raw=x['raw'],pixels=im.shape[0]*im.shape[1],max=int(d.max()),mae=float(d.mean())))
(root/'raster.json').write_text(json.dumps(report,indent=2))
print('all actual record cache equality PASS',len(report))
