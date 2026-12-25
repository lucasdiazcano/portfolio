from pathlib import Path
import numpy as np
from PIL import Image
P=Path(__file__).resolve().parent
def read_hdr(path):
 with open(path,'rb') as f:
  assert f.readline().startswith(b'#?RADIANCE')
  while f.readline().strip():pass
  t=f.readline().split();assert t[0]==b'-Y' and t[2]==b'+X';h,w=int(t[1]),int(t[3])
  arr=np.zeros((h,w,4),np.uint8)
  for y in range(h):
   p=f.read(4);assert p[0:2]==b'\x02\x02' and ((p[2]<<8)|p[3])==w
   for c in range(4):
    x=0
    while x<w:
     n=f.read(1)[0]
     if n>128:
      arr[y,x:x+n-128,c]=f.read(1)[0];x+=n-128
     else:
      arr[y,x:x+n,c]=np.frombuffer(f.read(n),np.uint8);x+=n
 e=arr[:,:,3].astype(np.int32)-136
 rgb=arr[:,:,:3].astype(np.float32)*np.exp2(e[:,:,None])
 rgb[arr[:,:,3]==0]=0
 return rgb.astype(np.float32)
if __name__=='__main__':
 a=read_hdr(P/'ref/studio_small_08_1k.hdr')
 print(a.shape,np.quantile(a,[.05,.5,.95,.99,.999,1]))
 q=a*.4;q=q/(1+q);q=np.where(q<.0031308,q*12.92,1.055*q**(1/2.4)-.055)
 Image.fromarray(np.uint8(np.clip(q,0,1)*255)).save(P/'hdri.png')
