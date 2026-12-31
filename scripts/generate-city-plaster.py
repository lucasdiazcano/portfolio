#!/usr/bin/env python3
"""Derive metric City wall textures from the three pinned CC0 1K JPG files."""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from PIL import Image
SRC={
'diff':('15ba8c1f63a5ab412b1eabe31728540a','440310f05af089f2c93353167573403cbc3f805948203237b5d26431eeb9e19c',686726),
'nor_gl':('43fff290583dbdfc9bfa088a2750e840','8eb01647d126eb5341e2c325821ad48c8ca11349dbef53447c95422c5d91cc9d',900461),
'rough':('e076a6360329a2bc18c7397dc50c074a','e0564c297b22ab1cf4ef02a82157b84ce3b92eb4fd49d9c64b7256a8b300af82',354762)}
SOURCE='https://polyhaven.com/a/painted_plaster_wall'
BASE='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/painted_plaster_wall/painted_plaster_wall_'
W=np.array([.2126,.7152,.0722])
def decode(a):
 x=a.astype(np.float64)/255
 return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
def encode(x):
 return np.rint(255*np.where(x<=.0031308,x*12.92,1.055*x**(1/2.4)-.055)).clip(0,255).astype(np.uint8)
def derive(data):
 d=decode(data['diff']);y=d@W
 # A neutral scalar material modulator retains the scan's actual relative
 # reflectance variation; tint is the original City building paint.
 g=np.clip(y/y.mean()*.65,0,1)
 im=Image.fromarray(encode(g)).resize((512,512),Image.Resampling.LANCZOS)
 albedo=np.asarray(im)
 normal=data['nor_gl'].astype(np.float64)/127.5-1
 # Resample vector components in linear space and renormalize, not colors.
 normal=np.stack([np.asarray(Image.fromarray(normal[:,:,i].astype(np.float32)).resize((512,512),Image.Resampling.LANCZOS)) for i in range(3)],-1)
 normal/=np.maximum(1e-9,np.linalg.norm(normal,axis=-1,keepdims=True))
 n=np.rint((normal+1)*127.5).clip(0,255).astype(np.uint8)
 r=np.asarray(Image.fromarray(data['rough'][:,:,1]).resize((512,512),Image.Resampling.LANCZOS))
 return albedo,n,r
def generate(src,out):
 out.mkdir(parents=True,exist_ok=True);data={}
 for k,(md,sha,size) in SRC.items():
  p=src/f'city-plaster-{k}.jpg';raw=p.read_bytes()
  assert len(raw)==size and hashlib.md5(raw).hexdigest()==md and hashlib.sha256(raw).hexdigest()==sha
  a=np.asarray(Image.open(p).convert('RGB'));assert a.shape==(1024,1024,3);data[k]=a
 a,n,r=derive(data);files={}
 for name,x in [('albedo',a),('normal',n),('roughness',r)]:
  p=out/f'{name}.webp';Image.fromarray(x).save(p,'WEBP',lossless=True,method=6)
  raw=p.read_bytes();files[name]={'file':p.name,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'dimensions':[512,512]}
 stats={'albedo_linear_mean':float(decode(a).mean()),'albedo_linear_std':float(decode(a).std()),'roughness_mean':float(r.mean()/255),'roughness_range':[float(r.min()/255),float(r.max()/255)],'normal_vector_error_max':float(np.max(np.abs(np.linalg.norm(n/127.5-1,axis=-1)-1)))}
 manifest={'source':SOURCE,'author':'Amal Kumar','license':'CC0','license_url':'https://polyhaven.com/license','asset_api':'https://api.polyhaven.com/files/painted_plaster_wall','tile_m':2,'source_files':{k:{'md5':v[0],'sha256':v[1],'bytes':v[2],'url':BASE+k+'_1k.jpg'} for k,v in SRC.items()},'transform':'Neutral linear luminance modulator normalized to mean .65; 512 Lanczos; normal linear vector resample and renormalize; roughness linear scalar; lossless WebP. Not calibrated measured paint reflectance.','files':files,'statistics':stats}
 (out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps(stats,indent=2))
if __name__=='__main__':generate(Path(sys.argv[1]),Path(sys.argv[2]))
