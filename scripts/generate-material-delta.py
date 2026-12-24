"""Derive signed output-code difference maps from already public WebP renders.
No colorimetry on scene-linear radiance; fixed visual palette +/-64 code units.
"""
from pathlib import Path
from PIL import Image
import numpy as np,json,hashlib
ROOT=Path(__file__).resolve().parents[1];P=ROOT/'public/observable/material-light'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def rgb(p):return np.asarray(Image.open(p).convert('RGB'),dtype=np.float64)
mask=np.asarray(Image.open(P/'shell-mask.webp').convert('L'))>127
record={'source':'Decoded published WebP output codes; matte minus original, weighted Rec.709 after AgX','maskPixels':int(mask.sum()),'scale':64,'threshold':8,'weight':[.2126,.7152,.0722],'maskSha256':sha(P/'shell-mask.webp'),'directions':{}}
for direction in ('left','center','right'):
 a,b=[P/f'{f}-{direction}.webp' for f in ('original','matte')]
 x,y=rgb(a),rgb(b);d=(y-x)@np.array(record['weight'])
 assert d.shape==mask.shape
 # Neutral grey inside the measured mask around zero; cool negative and warm positive.
 m=np.clip(d/record['scale'],-1,1);neutral=np.array([111,128,138]);cold=np.array([57,183,248]);warm=np.array([255,162,68])
 paint=neutral+abs(m[...,None])*(np.where(m[...,None]<0,cold,warm)-neutral)
 # Original scene context outside the mask, desaturated and darkened.
 context=np.repeat((x@np.array(record['weight']))[...,None],3,axis=-1)*.40+np.array([4,9,14])
 image=Image.fromarray(np.uint8(np.rint(np.clip(np.where(mask[...,None],paint,context),0,255))))
 path=P/f'delta-{direction}.webp';image.save(path,format='WEBP',lossless=True,method=6)
 region=d[mask]
 record['directions'][direction]={'originalSha256':sha(a),'matteSha256':sha(b),'imageSha256':sha(path),'meanCodeDelta':float(region.mean()),'brighterFraction':float(np.mean(region>8)),'darkerFraction':float(np.mean(region< -8))}
out=ROOT/'src/features/observable/generated/materialDelta.json';out.write_text(json.dumps(record,indent=2)+'\n')
