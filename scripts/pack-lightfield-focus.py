"""Pack actual native scene-linear radiance using a fixed global 8-bit log companding,
reversible color decorrelation + Paeth predictor + DEFLATE. Quantization is lossy;
the predictor and DEFLATE are lossless relative to the quantized bank."""
import os,json,hashlib,zlib
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
from PIL import Image
r=Path(os.environ.get('LIGHTFIELD_OUTPUT','/tmp/lightfield-focus-final'));repo=Path(__file__).resolve().parents[1]
m=json.loads((r/'lightfield.json').read_text());analysis=json.loads((r/'analysis.json').read_text());w,h=m['retained'];wp,hp=m['overscan'];px,py=m['pad'];K=w*72/36;F0=m['reference_focus_m']
assert (w,h,wp,hp,px,py,len(m['rays']))==(352,242,386,266,17,12,32)
assert set(m['reference'])=={'near','mid','far'} and set(analysis)=={'near','mid','far'}
digest=lambda b:hashlib.sha256(b).hexdigest()
sha=lambda p:digest(p.read_bytes())
out=repo/'public/observable/lightfield-focus';out.mkdir(parents=True,exist_ok=True)
source=[]
for row in m['rays']:
 p=r/(row['name']+'.npy');assert sha(p)==row['sha256'];a=np.load(p);assert a.shape==(hp,wp,3) and np.isfinite(a).all() and a.min()>=0 and a.max()<=64;source.append(a)
a=np.stack(source);k=.02;maxv=64.;L=np.log1p(maxv/k);levels=255
q=np.rint(np.log1p(a/k)*levels/L).astype(np.uint8);lut=(k*np.expm1(np.arange(levels+1)*L/levels)).astype(np.float32);decoded=lut[q]
# View/channel planar layout with modulo-256 decorrelation: G,R-G,B-G.
z=np.stack([q[...,1],q[...,0]-q[...,1],q[...,2]-q[...,1]],axis=1).astype(np.uint8)
left=np.zeros_like(z);left[...,1:]=z[...,:-1];up=np.zeros_like(z);up[...,1:,:]=z[...,:-1,:];ul=np.zeros_like(z);ul[...,1:,1:]=z[...,:-1,:-1]
aa=left.astype(np.int16);bb=up.astype(np.int16);cc=ul.astype(np.int16);pred=aa+bb-cc;pa=abs(pred-aa);pb=abs(pred-bb);pc=abs(pred-cc)
p=np.where((pa<=pb)&(pa<=pc),aa,np.where(pb<=pc,bb,cc)).astype(np.uint8)
residual=(z-p).astype(np.uint8).tobytes();packed=zlib.compress(residual,6)
assert zlib.decompress(packed)==residual
chunk_size=600_000;chunks=[]
for i,start in enumerate(range(0,len(packed),chunk_size)):
 name=f'pupils-{i:02}.bin';chunk=packed[start:start+chunk_size];(out/name).write_bytes(chunk);chunks.append(dict(file=name,bytes=len(chunk),sha256=digest(chunk)))
manifest=dict(width=w,height=h,paddedWidth=wp,paddedHeight=hp,padX=px,padY=py,referenceM=F0,focalMm=72,sensorMm=36,fStop=2.8,minMm=330,maxMm=400,encoding='log8-g-rg-bg-paeth-planar-deflate',compandK=k,maxRadiance=maxv,levels=levels,bytes=len(packed),rawBytes=len(residual),sha256=digest(packed),residualSha256=digest(residual),codesSha256=digest(q.tobytes(order='C')),chunks=chunks,sourceSha256=m['asset_sha256'],views=[dict(dxM=row['dx_m'],dyM=row['dy_m']) for row in m['rays']])
Y,X=np.mgrid[:h,:w].astype('float64')
def display(x):
 a=np.maximum(0,x*.6);l=a@np.array([.2126,.7152,.0722]);a=np.clip(a/(1+l[...,None]),0,1);return np.floor(255*np.where(a<=.0031308,12.92*a,1.055*a**(1/2.4)-.055)+.5).astype('uint8')
def reconstruct(mm,bank):
 a=np.zeros((h,w,3),np.float64);K1=K*(1/F0-1000/mm)
 for v,x in zip(manifest['views'],bank):
  sx=px+X+K1*v['dxM'];sy=py+Y-K1*v['dyM'];assert sx.min()>=0 and sx.max()<wp-1 and sy.min()>=0 and sy.max()<hp-1
  for c in range(3):a[...,c]+=map_coordinates(x[...,c],np.stack((sy,sx)),order=1,mode='nearest',prefilter=False,output=np.float64)
 return a/len(bank)
def err(a,b):
 d=a.astype('float64')-b.astype('float64');return dict(mae=float(np.mean(abs(d))),rmse=float(np.sqrt(np.mean(d*d))),max=float(np.max(abs(d))))
compare={}
fp16=a.astype('<f2').astype(np.float32)
for name,mm in [('near',330),('mid',365),('far',400)]:
 native=np.load(r/('native-'+name+'.npy'));assert sha(r/('native-'+name+'.npy'))==m['reference'][name]['sha256'];recon=reconstruct(mm,decoded);native_rgb=display(native);mixed=display(recon);raw=display(np.load(r/('mix-'+name+'.npy')));half=reconstruct(mm,fp16)
 compare[name]=dict(focusMm=mm,compandedVsFloat32Display=err(mixed,raw),compandedVsFloat16Display=err(mixed,display(half)),compandedVsFloat16Linear=err(recon,half),nativeDisplay=err(mixed,native_rgb),nativeLinear=err(recon,native),nativeLowpassLinear=err(gaussian_filter(recon,(1.2,1.2,0)),gaussian_filter(native,(1.2,1.2,0))))
 for f,image in [('native-'+name,native_rgb),('mix-'+name,mixed)]:
  Image.fromarray(image).save(out/(f+'.webp'),lossless=True,method=6);compare[name][f+'Sha256']=sha(out/(f+'.webp'))
  if name=='mid' and f=='mix-mid':Image.fromarray(image).save(out/'preview.webp',lossless=True,method=6)
 np.save(r/('packed-display-'+name+'.npy'),mixed)
quant=err(decoded,a)
metrics=dict(manifest=manifest,source=m,fullFloat32Agreement=analysis,compandedAgreement=compare,quantization=quant,display=dict(exposure=.6,tone='linear luminance Reinhard then sRGB',weights=[.2126,.7152,.0722]),note='Lossy globally companded source radiance, then reversible predictor and DEFLATE. Finite equal-area antipodal pupil quadrature; interpolation and MC noise are not eliminated. Not calibrated camera or new native rendering at each focus.')
(out/'metrics.json').write_text(json.dumps(metrics,indent=2));(repo/'src/features/observable/generated/lightfieldFocus.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps(dict(bytes=len(packed),sha=manifest['sha256'],chunks=chunks,compare=compare,quantization=quant),indent=2))
