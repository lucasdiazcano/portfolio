"""Pack fixed disjoint linear EXR bases as finite RGB binary16, independently verify mixtures.
Paths: Blender render directory, portfolio checkout. No source/private asset mutation."""
from pathlib import Path
import sys, json, hashlib, math
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
root,repo=map(Path,sys.argv[1:]);pub=repo/'public/observable/light-mix';pub.mkdir(parents=True,exist_ok=True)
generated=repo/'src/features/observable/generated';generated.mkdir(parents=True,exist_ok=True)
src=json.loads((root/'source.json').read_text());W,H=src['width'],src['height']
order=['base','left','right'];orig=np.stack([np.load(root/(n+'.npy')) for n in order])
assert orig.shape==(3,H,W,3) and np.all(np.isfinite(orig)) and np.min(orig)>=0 and np.max(orig)<65504
packed=orig.astype('<f2');b=packed.tobytes(order='C');(pub/'bases.bin').write_bytes(b)
decoded=np.frombuffer(b,dtype='<f2').astype(np.float32).reshape(orig.shape)
assert src['clampDirect']==0 and src['clampIndirect']==0
exposure=.6
def display(a):
    c=np.asarray(a,dtype=np.float64)*exposure;Y=c@np.array([.2126,.7152,.0722])
    mapped=c/(1+Y[...,None]);v=np.clip(mapped,0,1)
    srgb=np.where(v<=.0031308,12.92*v,1.055*v**(1/2.4)-.055)
    return srgb*255,float(np.mean((mapped<0)|(mapped>1)))
def mix(arr,w):return arr[0]+w*arr[1]+(1-w)*arr[2]
def rms(a):return float(np.sqrt(np.mean(a*a)))
refstats={};gamut=[]
for w in np.linspace(0,1,101):gamut.append(display(mix(decoded,w))[1])
for w in (.25,.75):
    ref=np.load(root/f'direct{int(w*100)}.npy')
    native=mix(orig,w);quant=mix(decoded,w);e=quant-ref;d,_=display(quant);t,_=display(ref)
    lr=np.array(e,dtype=np.float64);dr=d-t
    refstats[str(w)]={'linearRmse':rms(lr),'relativeLinearRmse':rms(lr)/rms(ref),'signedMeanLinearError':float(np.mean(lr)),
        'linearLowFrequencyRmseSigma2':rms(gaussian_filter(lr,(2,2,0))),'displayRmseCodes':rms(dr),
        'displayMeanAbsCodes':float(np.mean(abs(dr))),'displayP95AbsCodes':float(np.percentile(abs(dr),95)),
        'displayLowFrequencyRmseSigma2':rms(gaussian_filter(dr,(2,2,0))),'quantizationRmse':rms(quant-native)}
preview,_=display(mix(decoded,.5));Image.fromarray(np.round(preview).astype('uint8')).save(pub/'preview.webp',lossless=True)
font=lambda size:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',size)
# Presentation evidence with actual images, independent render and fixed display map.
canvas=Image.new('RGB',(1008,820),'#091422');draw=ImageDraw.Draw(canvas)
draw.text((20,12),'SCENE-LINEAR RELIGHTING / INDEPENDENT RENDER',font=font(20),fill='#87dce8')
for i,w in enumerate((.25,.75)):
    native=mix(decoded,w);ref=np.load(root/f'direct{int(w*100)}.npy');a,_=display(native);b0,_=display(ref)
    y=42+i*386;canvas.paste(Image.fromarray(np.round(a).astype('uint8')),(20,y))
    canvas.paste(Image.fromarray(np.round(b0).astype('uint8')),(508,y))
    draw.text((20,y+360),f'{int(w*100)}% left · combined radiance',font=font(14),fill='#d9e8ef')
    draw.text((508,y+360),f'direct cycles · RMS {refstats[str(w)]["displayRmseCodes"]:.2f} codes',font=font(14),fill='#d9e8ef')
canvas.save(pub/'validation.webp',quality=91,method=6)
u,_=display(mix(decoded,1));v,_=display(mix(decoded,0));endabs=abs(u-v)
metrics={'width':W,'height':H,'order':order,'encoding':'float16le-rgb','sourceSha256':src['sourceSha256'],'assetSha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'exposure':exposure,'samples':src['samples'],
 'reference':refstats,'initialLeftWeight':.5,'maxClippedChannelFraction':float(max(gamut)), 'endpointMeanAbsCodes':float(np.mean(endabs)),'endpointChangedPixelFraction':float(np.mean(np.max(endabs,axis=2)>8)),
 'renderSeconds':src['timeSeconds'],'sceneLinear':True,'keyAngles':[-55,55],'keyEnergyW':10,'directIndirectClamp':[0,0]}
msg=json.dumps(metrics,indent=2)+'\n';(pub/'metrics.json').write_text(msg);(generated/'lightMix.json').write_text(msg)
print(msg)
