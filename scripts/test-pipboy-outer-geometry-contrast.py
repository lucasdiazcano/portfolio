"""Independent physical foreground mask, not raw day/night color-difference.
Predeclared 2–5pixel opaque outer band, median>=1.35 and p10>=1.10. Preserve
original proxy union coverage/results separately, never treat internal hue
coincidences as missing geometry. Actual foreground alpha is measured via
transparent capture or black-white compositing pair of the same live canvas."""
import json,os,pathlib
import numpy as np
from PIL import Image
from scipy import ndimage
out=pathlib.Path(os.environ.get('PIPBOY_OUTER_OUT','/tmp/pipboy-h-v3-native'))
records=json.loads((out/'alpha-results.json').read_text());reference=json.loads((out/'results.json').read_text())
def read(p):return np.asarray(Image.open(p).convert('RGB'),dtype=np.float64)
def luma(c):
 c=c/255.;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)@np.array([.2126,.7152,.0722])
def erode(m,n):return ndimage.binary_erosion(m,iterations=n)
stats=[]
for row in records:
 w=row['w'];locale=row['locale'];prefix=f'{locale}-{w}';stage=row['geometry']['stage'];ref=next(r for r in reference if r['width']==w)
 assert stage==ref['geometry']['stage'],'stage mismatch'
 y0=int(np.ceil(stage['top']));y1=int(np.floor(stage['bottom']))
 if row['method']=='transparent':
  rgba=np.asarray(Image.open(out/f'{prefix}-alpha.png').convert('RGBA'),dtype=np.float64)[y0:y1];alpha=rgba[:,:,3]/255
 else:
  black=read(out/f'{prefix}-alpha-black.png')[y0:y1];white=read(out/f'{prefix}-alpha-white.png')[y0:y1];delta=white-black
  agreement=np.max(delta,axis=2)-np.min(delta,axis=2)
  assert np.percentile(agreement,99)<=2,'channel disagreement'
  alpha=np.clip(1-np.median(delta,axis=2)/255,0,1)
 assert np.count_nonzero(alpha<.01)>1000 and np.count_nonzero(alpha>=.98)>1000
 opaqueRegistration=None
 if row['method']=='transparent':
  interior=ndimage.binary_erosion(alpha==1,iterations=3);assert np.count_nonzero(interior)>1000
  actualDay=read(out/f'{prefix}-day.png')[y0:y1]
  delta=np.abs(actualDay[interior]-rgba[:,:,:3][interior])
  opaqueRegistration={'pixels':int(interior.sum()),'max':float(delta.max()),'p99':float(np.percentile(delta,99)),'mae':float(delta.mean())}
  assert opaqueRegistration['max']<=1 or (opaqueRegistration['p99']==0 and opaqueRegistration['mae']<=.05),'opaque foreground mismatch'

 # Largest connected component excludes incidental antialias/screen glow. Fill
 # only enclosed holes so body-internal colors cannot redefine outer contour.
 labeled,n=ndimage.label(alpha>=.98);counts=np.bincount(labeled.ravel());counts[0]=0;mask=ndimage.binary_fill_holes(labeled==counts.argmax());band=erode(mask,2)&~erode(mask,5)
 assert np.count_nonzero(band)>1000
 for t in ('day','night'):
  a=read(out/f'{prefix}-{t}.png')[y0:y1];b=read(out/f'{prefix}-{t}-background.png')[y0:y1];raw=np.max(abs(a-b),axis=2)>12
  outside=~ndimage.binary_dilation(mask,iterations=8)
  assert np.percentile(np.max(abs(a-b),axis=2)[outside],99)<=2,'pose/background registration failed'
  al,bl=luma(a[band]),luma(b[band]);ratio=(np.maximum(al,bl)+.05)/(np.minimum(al,bl)+.05)
  locations=np.argwhere(band);worst=locations[np.argsort(ratio)[:max(1,len(ratio)//10)]]
  rowout={'locale':locale,'width':w,'preset':t,'method':row['method'],'opaqueMaskPixels':int(mask.sum()),'outerBandPixels':int(band.sum()),'rawProxyOverlap':float(np.count_nonzero(raw&mask)/mask.sum()),'median':float(np.median(ratio)),'p10':float(np.percentile(ratio,10)),'opaqueRegistration':opaqueRegistration,'weakEdgeBounds':[int(worst[:,1].min()),int(worst[:,0].min()+y0),int(worst[:,1].max()),int(worst[:,0].max()+y0)]}
  rowout['gate']=rowout['median']>=1.35 and rowout['p10']>=1.10;stats.append(rowout);print(rowout)
(out/'geometry-contrast.json').write_text(json.dumps(stats,indent=2))
assert all(r['gate'] for r in stats),'TRUE outer contrast gate failed; no threshold relaxation'
