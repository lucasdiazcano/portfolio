"""Native legacy vs continuous CRT compare; exact same projected aperture.
The witness intentionally evaluates actual screenshots, not shader math alone.
Retain failures; never label unmatched or missing raster data as equivalent.
"""
import json,os,pathlib
import numpy as np
from PIL import Image

root=pathlib.Path(os.environ.get('PIPBOY_CRT_OUT','/tmp/pipboy-crt-continuous'))
rows=json.loads((root/'results.json').read_text())
assert len(rows)==6
pairs={}
for row in rows:
    pairs.setdefault((row['locale'],row['w']),{})[row['arm']]=row
report=[]
for (locale,w),arms in pairs.items():
    old,new=(arms['continuous'],arms['cached']) if 'cached' in arms else (arms['drei'],arms['continuous'])
    cached='cached' in arms
    assert not old['errors'] and not new['errors'] and not old['external'] and not new['external']
    assert old['shots'].keys()==new['shots'].keys()
    assert old['passes'].keys()==new['passes'].keys()
    for name in old['passes']:
        a,b=old['passes'][name][-2:],new['passes'][name][-2:]
        assert len(a)==len(b)==2
        # Matching, settled, actual draw count in the exact same viewport.
        assert a[0]==a[1] and b[0]==b[1],(locale,w,name,a,b)
        assert a[0]['1024x696']>0
        if cached:
            expected={k:v for k,v in a[0].items() if k!='1024x696'}
            assert b[0]==expected and b[1]==expected,(locale,w,name,a,b)
            assert len(new['passes'][name])>=(24 if name=='device' else 4)
            assert all(f.get('1024x696',0)==0 for f in new['passes'][name])
            assert new['updates'][name]>0,(locale,w,name,new['updates'])
        else:
            assert a[0]==b[0],(locale,w,name,a,b)
    assert old['checks']==new['checks'] and all(old['checks'].values())
    # Numeric WebGL object IDs differ between independent sessions; each must
    # retain one actual offscreen draw target and an identical allocation signature.
    assert len(old['fbo']['targets'])==len(new['fbo']['targets'])==1
    assert old['fbo']['allocations']==new['fbo']['allocations'],(locale,w,old['fbo'],new['fbo'])
    for name,meta in old['shots'].items():
        assert meta==new['shots'][name],(locale,w,name,meta,new['shots'][name])
        x0,y0,x1,y1=meta['rect']
        a=np.asarray(Image.open(root/f'{old["arm"]}-{locale}-{w}-{name}.png').convert('RGB'),dtype=np.int16)[y0:y1,x0:x1]
        b=np.asarray(Image.open(root/f'{new["arm"]}-{locale}-{w}-{name}.png').convert('RGB'),dtype=np.int16)[y0:y1,x0:x1]
        assert a.shape==b.shape and a.size>0
        # Positive actual content witness: image agreement alone could pass
        # two equally blank textures. Count a conservative green glyph mask
        # above the known dark screen background. Also require actual portrait
        # local contrast and color diversity in standard focused Stats.
        glyph=(a[:,:,1]>75)&(a[:,:,1]>a[:,:,0]+20)&(a[:,:,1]>a[:,:,2]+10)
        assert glyph.sum()>max(20,.002*a.shape[0]*a.shape[1]),(locale,w,name,int(glyph.sum()))
        if 'portrait' in meta:
            px0,py0,px1,py1=meta['portrait']
            portrait=np.asarray(Image.open(root/f'{old["arm"]}-{locale}-{w}-{name}.png').convert('RGB'))[py0:py1,px0:px1]
            assert portrait.shape[0]>20 and portrait.shape[1]>20
            assert np.std(portrait[:,:,1])>8 and len(np.unique(portrait.reshape(-1,3),axis=0))>50
        diff=np.abs(a-b)
        rec=dict(locale=locale,width=w,name=name,roi=meta['rect'],pixels=a.shape[0]*a.shape[1],max=int(diff.max()),mae=float(diff.mean()))
        report.append(rec)
        print(rec,flush=True)
        # Previous exact stable CRT comparisons allowed one RGB count only.
        assert rec['max']<=1 and rec['mae']<=.001,rec
(root/'raster-equivalence.json').write_text(json.dumps(report,indent=2))
print('CRT continuous raster and actual GL count PASS',len(report))
