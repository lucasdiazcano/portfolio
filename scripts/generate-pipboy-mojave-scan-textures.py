#!/usr/bin/env python3
"""Offline CC0 asset color/alpha conversion; coverage-preserving foliage mip chain."""
import pathlib,sys,json,hashlib
from PIL import Image
import numpy as np
root=pathlib.Path(__file__).resolve().parents[1]
src=pathlib.Path(sys.argv[1]);out=root/'public/pipboy/mojave-materials'
m=json.loads((out/'scans-manifest.json').read_text())
folder=src/'wild_rooibos_bush'/'textures'
rgb=Image.open(folder/'wild_rooibos_bush_diff_1k.jpg').convert('RGB');alpha=Image.open(folder/'wild_rooibos_bush_alpha_1k.jpg').convert('L')
assert rgb.size==alpha.size
rgba=rgb.copy();rgba.putalpha(alpha)
# Standard GL local UV (v=1-sourceV) with texture rows bottom-first.
base=rgba.resize((512,512),Image.Resampling.LANCZOS);cutoff=.45;coverage=float(np.mean(np.array(base)[:,:,3]>=round(255*cutoff)))
chunks=[];levels=[]
for i in range(10):
 size=512//(2**i);x=np.array(base.resize((size,size),Image.Resampling.LANCZOS),dtype=np.uint8)
 if i:
  al=x[:,:,3].astype(np.float32);lo,hi=.1,5.
  for _ in range(20):
   mid=(lo+hi)/2;cov=np.mean(np.clip(al*mid,0,255)>=round(255*cutoff))
   if cov<coverage:lo=mid
   else:hi=mid
  # Choose closer coverage from discrete values. Very small mips inherently quantized.
  k=min([lo,hi],key=lambda v:abs(np.mean(np.clip(al*v,0,255)>=round(255*cutoff))-coverage))
  x[:,:,3]=np.rint(np.clip(al*k,0,255)).astype(np.uint8)
 else:k=1.
 y=x[::-1,:,:].copy();chunks.append(y.tobytes());levels.append(dict(size=size,alpha_scale=float(k),coverage=float(np.mean(x[:,:,3]>=round(255*cutoff)))))
p=out/'shrub-atlas-mips.rgba';p.write_bytes(b''.join(chunks));sha=lambda a:hashlib.sha256(a).hexdigest()
rock=Image.open(src/'namaqualand_boulder_05/textures/namaqualand_boulder_05_diff_1k.jpg').convert('RGB')
q=out/'scan-rock-albedo.webp';rock.resize((512,512),Image.Resampling.LANCZOS).save(q,'WEBP',quality=88,method=6)
m['shrub']['texture']=dict(file=p.name,bytes=p.stat().st_size,sha256=sha(p.read_bytes()),size=512,format='RGBA8 sRGB RGB, linear alpha, row0 bottom, 10 full mip levels concatenated',cutoff=cutoff,levels=levels)
m['rock']['texture']=dict(file=q.name,bytes=q.stat().st_size,sha256=sha(q.read_bytes()),dimensions=[512,512],format='sRGB WebP q88 original 1K diffuse Lanczos512')
(out/'scans-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
print('shrub atlas bytes',p.stat().st_size,'base coverage',coverage,'mips',levels)
print('rock texture',q.stat().st_size)
