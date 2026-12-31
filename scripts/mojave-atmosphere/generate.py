"""Generate compact original atmosphere half-float atlas from actual presets.
Run later only in authorized isolated V11 bake slot; no network or renderer.
"""
from pathlib import Path
import sys,re,json,hashlib,time,ast,resource
from atmosphere import *

W,H,LAYERS,GUTTER=128,64,4,1
def sha(b):return hashlib.sha256(b).hexdigest()
def srgb_f(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
def main(root,output):
    start=time.monotonic();root=Path(root);output=Path(output)
    scene=root/'src/app/[locale]/components/3d/scenery'
    lights=(scene/'mojaveLighting.ts').read_text();mat=(scene/'mojaveMaterials.ts').read_text()
    s=lights.split('SCENIC_LIGHT_DIRS=')[1].split(' as const')[0];dirs=np.array(ast.literal_eval(s),float)
    assert dirs.shape==(4,3);dirs/=np.linalg.norm(dirs,axis=1)[:,None]
    presets=mat.split('const PRESETS=[')[1].split('] as const;')[0];tops=re.findall(r"top:'(#[0-9a-fA-F]{6})'",presets);assert len(tops)==4
    day_top=tops[1];rgb=np.array([srgb_f(int(day_top[j:j+2],16)/255) for j in (1,3,5)])
    luma=np.array([.2126,.7152,.0722])
    # Fixed display exposure anchored once to existing day zenith luminance;
    # no per-time automatic brightness or measured camera calibration.
    reference,_=exact_sky(EYE_ALT,1.,float(dirs[1,1]),0.,192,192)
    display_scale=float((rgb@luma)/(reference@luma))
    trans=build_trans_lut(W,H,128)
    sky=[build_sky_lut(trans,float(dirs[i,1]),W,H,96) for i in range(3)]
    atlas=np.zeros((LAYERS*(H+2),W,4),dtype='<f2')
    for i,layer in enumerate([*sky,trans]):
        assert np.all(np.isfinite(layer)) and np.all(layer>=0)
        k=i*(H+2);atlas[k+1:k+1+H,:,:3]=layer;atlas[k,:,:3]=layer[0];atlas[k+H+1,:,:3]=layer[-1];atlas[k:k+H+2,:,3]=1
    raw=atlas.tobytes();output.parent.mkdir(parents=True,exist_ok=True);output.with_suffix('.rgba16f').write_bytes(raw)
    m=dict(version=1,width=W,height=H,layers=LAYERS,gutter=GUTTER,skySteps=96,transSteps=128,format='RGBA16F little endian, linear; dawn/day/sunset raw single scattering and solar transmittance; one copied edge row at top/bottom of each layer',sha256=sha(raw),sunDirections=dirs.tolist(),dayTop=day_top,dayReferenceRadiance=reference.tolist(),dayTargetLuminance=float(rgb@luma),displayScale=display_scale,observerAltitude=EYE_ALT,earthRadius=R,topAltitude=TOP,rayleighScale=H_R,aerosolScale=H_M,betaR=BETA_R.tolist(),betaMExt=BETA_M_EXT,betaMScat=BETA_M_SCAT,visualRange=VISUAL_RANGE,g=G,demScale=DEM_SCALE,lightSourceSHA256=sha(lights.encode()),materialSourceSHA256=sha(mat.encode()),minSky=float(min(np.min(x) for x in sky)),maxSky=float(max(np.max(x) for x in sky)),elapsed=time.monotonic()-start,peakRSSKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,limits='Illustrative aerosol VISUAL_RANGE, three-band RGB, no ozone, no multiple scattering, no observed weather, no ground reflection, observer altitude tied to uniform DEM scenic scale; fictional near-road foreground.')
    output.with_suffix('.json').write_text(json.dumps(m,indent=2)+'\n');print(json.dumps(m,indent=2))
if __name__=='__main__':main(*sys.argv[1:])
