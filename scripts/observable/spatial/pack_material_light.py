"""Pack actual renders and calculate output code metrics on fixed visible-shell mask.
Run python scripts/observable/spatial/pack_material_light.py scratch/output .
"""
import sys,json
from pathlib import Path
import numpy as np
from PIL import Image
src,root=map(Path,sys.argv[1:])
data=json.loads((src/'source.json').read_text())
out=root/'public/observable/material-light';out.mkdir(parents=True,exist_ok=True)
mask=np.asarray(Image.open(src/'mask.png').convert('RGB'))[:,:,0]>=250
assert mask.shape==(data['height'],data['width']) and mask.sum()>1000 and mask.mean()<.5
data['maskPixels']=int(mask.sum())
data['samplesByState']={}
for finish in data['finishes']:
    for direction in data['directions']:
        key=f'{finish}-{direction}'
        img=Image.open(src/(key+'.png')).convert('RGB')
        arr=np.asarray(img,dtype=np.float64)
        code=(arr@[.2126,.7152,.0722])[mask]
        data['samplesByState'][key]={'meanCode':round(float(np.mean(code)),2),'medianCode':round(float(np.median(code)),2),'p95Code':round(float(np.percentile(code,95)),2),'brightFraction':round(float(np.mean(code>=192)),5)}
        img.save(out/(key+'.webp'),quality=90,method=6)
assert len(data['samplesByState'])==6
assert max(r['p95Code'] for r in data['samplesByState'].values())-min(r['p95Code'] for r in data['samplesByState'].values())>3
Image.fromarray(mask.astype(np.uint8)*255).save(out/'shell-mask.webp',lossless=True)
text=json.dumps(data,indent=2)+'\n'
(out/'metrics.json').write_text(text)
(root/'src/features/observable/generated/materialLight.json').write_text(text)
