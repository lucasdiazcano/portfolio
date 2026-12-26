from pathlib import Path
import argparse,numpy as np,time,json,hashlib,statistics
from scipy.ndimage import convolve1d
from scipy.signal import convolve2d
from PIL import Image
SOURCES=[('eye',582),('forest',365)];SIGMAS=[2,8,24];DETAIL_RANGE=.20;LUMA=np.array([.2126,.7152,.0722])
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def decode(u):return np.where(u<=.04045,u/12.92,((u+.055)/1.055)**2.4)
def encode(u):return np.clip(np.rint(255*np.where(u<=.0031308,12.92*u,1.055*np.maximum(u,0)**(1/2.4)-.055)),0,255).astype(np.uint8)
def gaussian(sigma):
 r=int(np.ceil(4*sigma));x=np.arange(-r,r+1,dtype=float);k=np.exp(-.5*(x/sigma)**2);k/=k.sum();return r,k
def separable(a,k):return convolve1d(convolve1d(a,k,axis=1,mode='reflect'),k,axis=0,mode='reflect')
def save(arr,p):
 image=Image.fromarray(arr).convert('RGB');image.save(p,lossless=True,method=6);assert np.array_equal(np.asarray(Image.open(p).convert('RGB')),np.asarray(image));return {'sha256':sha(p),'bytes':p.stat().st_size}
def heldout(a,b,r,k):
 h,w=a.shape[:2];pad=np.pad(a,((r,r),(r,r),(0,0)),mode='symmetric');outer=np.outer(k,k);rng=np.random.default_rng(33);positions=np.r_[np.array([[0,0],[0,w-1],[h-1,0],[h-1,w-1],[0,w//2],[h-1,w//2],[h//2,0],[h//2,w-1]]),rng.integers([0,0],[h,w],size=(16,2))]
 return max(float(abs(np.einsum('ij,ijc->c',outer,pad[y:y+len(k),x:x+len(k)])-b[y,x]).max())for y,x in positions)
def bench(a,k):
 crop=a[180:212,350:382];outer=np.outer(k,k);tim={'direct2D':[],'separable':[]};err=0.
 for j in range(3):
  vals={}
  for mode in (['direct2D','separable'] if j%2==0 else ['separable','direct2D']):
   st=time.perf_counter();vals[mode]=np.stack([convolve2d(crop[:,:,c],outer,mode='same',boundary='symm')for c in range(3)],-1)if mode=='direct2D' else separable(crop,k);tim[mode].append(time.perf_counter()-st)
  err=max(err,float(abs(vals['direct2D']-vals['separable']).max()))
 return {'cropWidth':32,'cropHeight':32,'medianSeconds':{k:statistics.median(v)for k,v in tim.items()},'maxError':err}
def run(public,out):
 out.mkdir(parents=True,exist_ok=True);frames=[];start=time.perf_counter()
 for ident,sec in SOURCES:
  source=public/'demos/editor'/f'shot-{sec}.webp';a=np.array(Image.open(source).convert('RGB'));h,w=a.shape[:2];assert (w,h)==(960,540);I=decode(a.astype(float)/255);Y=I@LUMA;sourceEnergy=float(np.mean(I*I));scales=[]
  for sigma in SIGMAS:
   r,k=gaussian(sigma);st=time.perf_counter();B=separable(I,k);elapsed=time.perf_counter()-st;D=I-B;DY=D@LUMA;reconstruction=float(abs(B+D-I).max());eBase=float(np.mean(B*B));eDetail=float(np.mean(D*D));cross=float(2*np.mean(B*D));eErr=abs(sourceEnergy-eBase-eDetail-cross)
   detail=np.clip(np.rint(128+127*DY/DETAIL_RANGE),1,255).astype(np.uint8);base=encode(B);approxY=decode(base.astype(float)/255)@LUMA+(detail.astype(float)-128)*DETAIL_RANGE/127
   bname=f'{ident}-{sigma}-base.webp';dname=f'{ident}-{sigma}-detail.webp';bm=save(base,out/bname);dm=save(detail,out/dname);oracle=heldout(I,B,r,k)
   record={'sigma':sigma,'kernelRadius':r,'base':'/observable/film-scale/'+bname,'detail':'/observable/film-scale/'+dname,'baseBytes':bm['bytes'],'detailBytes':dm['bytes'],'baseSha256':bm['sha256'],'detailSha256':dm['sha256'],'rmsLuminance':float(np.sqrt(np.mean(DY*DY))),'clippedFraction':float(np.mean(abs(DY)>DETAIL_RANGE)),'meanSignedLuminance':float(np.mean(DY)),'reconstructionMax':reconstruction,'independent2DMaxError':oracle,'energyOriginalRGB':sourceEnergy,'energyBaseRGB':eBase,'energyDetailRGB':eDetail,'energyCrossRGB':cross,'energyClosureError':eErr,'residualEnergyRatioRGB':eDetail/sourceEnergy,'displayLuminanceApproxReconstructionRMSE':float(np.sqrt(np.mean((approxY-Y)**2))),'displayLuminanceApproxReconstructionMax':float(abs(approxY-Y).max()),'fullFrameSeparableSeconds':elapsed}
   if ident=='forest':record['benchmark32x32']=bench(I,k)
   assert reconstruction<1e-12 and oracle<1e-11 and eErr<1e-12
   scales.append(record);print(record,flush=True)
  frames.append({'id':ident,'source':f'/demos/editor/shot-{sec}.webp','seconds':sec,'sourceSha256':sha(source),'sourceBytes':source.stat().st_size,'scales':scales})
 meta={'width':960,'height':540,'sigmas':SIGMAS,'detailRange':DETAIL_RANGE,'frames':frames,'boundary':'reflect (half-sample symmetric), independently checked symmetric pad','kernel':'normalized discrete Gaussian truncated at 4 sigma; separable in source pixel units','sourceDecode':'piecewise sRGB OETF inverse to linear RGB; luma Rec.709 weights','detailEncoding':'grayscale 128 + 127 * signed relative linear-luminance residual / 0.20, rounded and clipped to 1…255','exactReconstructionScope':'Full linear RGB base+unclipped RGB residual; displayed grayscale detail loses chroma and clips; display assets do not exactly reconstruct RGB source. Residual and base are not orthogonal.','generationSeconds':time.perf_counter()-start};(out/'film-scale.json').write_text(json.dumps(meta,indent=2)+'\n');print('total new asset bytes',sum(r['baseBytes']+r['detailBytes'] for f in frames for r in f['scales']),flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--public',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();run(a.public,a.out)
