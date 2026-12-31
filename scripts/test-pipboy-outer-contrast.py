"""Inspect actual paired canvas-visible/background-only native screenshots.
Not a photorealism or WCAG text metric: estimates silhouette separation on
a 2–5 pixel interior edge band using exact same-screen background data."""
import json,os,pathlib,numpy as np
from PIL import Image
out=pathlib.Path(os.environ.get('PIPBOY_OUTER_OUT','/tmp/pipboy-outer-native'))
records=json.loads((out/'results.json').read_text())
def erode(m,n):
 for _ in range(n):
  p=np.pad(m,1,constant_values=False);m=p[1:-1,1:-1]&p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]
 return m
def luma(rgb):
 c=rgb/255.0;linear=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
 return linear@np.array([.2126,.7152,.0722])
stats=[]
for r in records:
 if r.get('breakpointOnly'):continue
 prefix=f"{r['locale']}-{r['width']}";stage=r['geometry']['stage']
 y0=int(np.ceil(stage['top']));y1=int(np.floor(stage['bottom']))
 poses={}
 for preset in ('day','night'):
  a=np.asarray(Image.open(out/f'{prefix}-{preset}.png').convert('RGB'),dtype=np.int16)[y0:y1]
  b=np.asarray(Image.open(out/f'{prefix}-{preset}-background.png').convert('RGB'),dtype=np.int16)[y0:y1]
  poses[preset]=(a,b,np.max(abs(a-b),axis=2)>12)
 # Combined silhouette reference: a nearly invisible edge in one preset is
 # still measured if the other preset reveals it. Manual inspection remains
 # necessary if an edge is invisible in both (not a geometry oracle).
 union=poses['day'][2]|poses['night'][2]
 band=erode(union,2)&~erode(union,5);assert np.count_nonzero(band)>100
 for preset,(a,b,mask) in poses.items():
  al,bl=luma(a[band]),luma(b[band]);ratio=(np.maximum(al,bl)+.05)/(np.minimum(al,bl)+.05)
  row={'viewport':r['width'],'locale':r['locale'],'preset':preset,'silhouettePixels':int(mask.sum()),'unionPixels':int(union.sum()),'unionCoverage':float(mask.sum()/union.sum()),'edgeBandPixels':int(band.sum()),'edgeMedianContrast':float(np.median(ratio)),'p10Contrast':float(np.percentile(ratio,10)),'fractionAbove1.2':float(np.mean(ratio>=1.2))}
  row['qualityGate']=row['edgeMedianContrast']>=1.35 and row['p10Contrast']>=1.10 and row['unionCoverage']>=.97;stats.append(row);print(row)
(out/'edge-contrast.json').write_text(json.dumps(stats,indent=2))
assert all(r['qualityGate'] for r in stats), 'Actual silhouette contrast below predeclared minimum; independent visual review/adjust palette'
