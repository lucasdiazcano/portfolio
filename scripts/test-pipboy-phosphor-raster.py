"""Actual raster witness, not analytical phosphor spectra or WCAG certification.
Compare same-pose default green CRT pixels, measure alternate text hue and
foreground/background luminance on the known Stats name row and panel."""
import json,os,pathlib
import numpy as np
from PIL import Image
base=pathlib.Path(os.environ.get('PIPBOY_PHOSPHOR_BASELINE','/tmp/pipboy-phosphor-baseline'))
out=pathlib.Path(os.environ.get('PIPBOY_PHOSPHOR_OUT','/tmp/pipboy-phosphor-native'))
def read(p):return np.asarray(Image.open(p).convert('RGB'),dtype=np.float64)
def lin(c):c=c/255.;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def luma(c):return lin(c)@np.array([.2126,.7152,.0722])
a=read(base/'en-1440-green.png');b=read(out/'en-1440-green.png')
assert a.shape==b.shape
# Actual focus center, inside physical CRT; excludes UI and casing.
roi=(285,365,895,590);x0,y0,x1,y1=roi
crop=lambda x:x[y0:y1,x0:x1]
diff=np.abs(crop(a)-crop(b));print('green CRT',{'pixels':diff.shape[0]*diff.shape[1],'max':float(diff.max()),'mae':float(diff.mean())})
assert diff.max()<=1 and diff.mean()<=.001
# Same fixed actual pixel registration, known selected first name glyphs.
# Use bright green foreground mask, excluding tinted selected row background.
name=(460,369,690,399);x0,y0,x1,y1=name
ref=crop(b);mask=(ref[:,:,1]>140)&(ref[:,:,1]-ref[:,:,0]>45)
assert mask.sum()>120
x0,y0,x1,y1=(460,369,690,399)
rows=[]
for theme in ['green','amber','ice','white']:
 im=read(out/f'en-1440-{theme}.png');region=crop(im)
 fg=np.median(region[mask],axis=0);bg=np.median(region[~mask],axis=0)
 assert np.isfinite(fg).all();ratio=float((luma(fg)+.05)/(luma(bg)+.05))
 # Compare actual foreground display to local selected interaction highlight.
 # Selected bands are brighter than ordinary background; require useful contrast.
 assert ratio>=3.0 and (theme=='green' or ratio>=.80*rows[0]['contrast']),(theme,ratio)
 if theme=='amber':assert fg[0]>fg[1]>fg[2]+20,fg
 if theme=='ice':assert fg[2]>=fg[1]>fg[0]+20,fg
 if theme=='white':assert fg.max()-fg.min()<30,fg
 rows.append({'theme':theme,'fgRGB':fg.tolist(),'bgRGB':bg.tolist(),'contrast':ratio,'pixels':int(mask.sum())})
print(rows)
# Conservative broad anti-aliased glyph mask; not a WCAG compliance result.
body=[]
for roi in [(282,578,1130,605),(282,645,1100,663)]:
 x0,y0,x1,y1=roi;reference=crop(b);mask=(reference[:,:,1]>120)&(reference[:,:,1]-reference[:,:,0]>40)&(reference[:,:,1]-reference[:,:,2]>10);assert mask.sum()>1000
 reports=[]
 for theme in ['green','amber','ice','white']:
  region=crop(read(out/f'en-1440-{theme}.png'));fg=np.median(region[mask],axis=0);bg=np.median(region[~mask],axis=0)
  ratio=float((luma(fg)+.05)/(luma(bg)+.05));reports.append({'theme':theme,'ratio':ratio})
  if os.environ.get('PIPBOY_PHOSPHOR_V2')=='1' and theme in ('amber','ice'):
   assert ratio>=4.4 and ratio>=.95*reports[0]['ratio'],(roi,theme,ratio,reports[0])
 body.append({'roi':roi,'ratios':reports})
print('body',body);(out/'raster.json').write_text(json.dumps({'selected':rows,'body':body},indent=2))
