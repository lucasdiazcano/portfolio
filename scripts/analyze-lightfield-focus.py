"""Native scene-linear pupil shift-and-sum, fixed display map, independent native holdout comparison."""
import json,math,os
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
from PIL import Image
root=Path(os.environ.get('LIGHTFIELD_OUTPUT','/tmp/lightfield-focus-pilot'))
m=json.loads((root/'lightfield.json').read_text())
W,H=m['retained'];WP,HP=m['overscan'];px,py=m['pad'];F0=m['reference_focus_m'];K=W*m['source_lens_mm']/m['sensor_width_mm']
channels=[.2126,.7152,.0722]
def show(x):
    a=np.maximum(0,x*.6);Y=a@np.array(channels);a=np.clip(a/(1+Y[...,None]),0,1);return np.rint(255*np.where(a<=.0031308,12.92*a,1.055*a**(1/2.4)-.055)).astype('uint8')
Y,X=np.mgrid[:H,:W].astype('float64')
views=[np.load(root/(r['name']+'.npy')) for r in m['rays']]
def refocus(F):
    acc=np.zeros((H,W,3),np.float64)
    for r,a in zip(m['rays'],views):
        dx=K*r['dx_m']*(1/F0-1/F);dy=-K*r['dy_m']*(1/F0-1/F)
        assert X.min()+px+dx>=0 and X.max()+px+dx<=WP-1 and Y.min()+py+dy>=0 and Y.max()+py+dy<=HP-1
        for c in range(3):acc[...,c]+=map_coordinates(a[...,c],np.stack((Y+py+dy,X+px+dx)),order=1,mode='nearest',prefilter=False)
    return (acc/len(views)).astype('float32')
def error(a,b):
    d=a.astype('float64')-b.astype('float64');return {'rmse':float(np.sqrt(np.mean(d*d))),'mae':float(np.mean(abs(d))),'max':float(np.max(abs(d)))}
def luma(a):return a@np.array(channels)
summary={}
targets={k:m['base']['focus'][k]['distance_m'] for k in ('lens','grip','dial')}|{k:r['focus_distance_m'] for k,r in m['reference'].items()}
for k,F in targets.items():
    mix=refocus(F);np.save(root/('mix-'+k+'.npy'),mix);display=show(mix);Image.fromarray(display).save(root/('mix-'+k+'.png'))
    if k not in m['reference']:continue
    direct=np.load(root/('native-'+k+'.npy'));native=show(direct);Image.fromarray(native).save(root/('native-'+k+'.png'))
    mlin=error(mix,direct);dlin=error(gaussian_filter(mix,(1.2,1.2,0)),gaussian_filter(direct,(1.2,1.2,0)));ds=error(display,native)
    # same actual coordinates scaled from original 1280x880 metadata into current retained image
    rois={}
    for j in ['lens','grip','dial']:
        q=m['base']['focus'][j]['projected_pixel'];x=round(q[0]*W/m['base']['resolution'][0]);y=round(q[1]*H/m['base']['resolution'][1]);r=max(10,W//25)
        a=display[max(0,y-r):y+r+1,max(0,x-r):x+r+1];b=native[max(0,y-r):y+r+1,max(0,x-r):x+r+1];rois[j]=error(a,b)
    summary[k]={'scene_linear':mlin,'lowpass_scene_linear':dlin,'display_rgb':ds,'rois':rois,'native_mean':float(direct.mean())}
    # same retained output, direct vs reconstruction, difference visual scaled fixed ×4 in code space
    dif=np.minimum(255,np.abs(display.astype('int16')-native.astype('int16'))*4).astype('uint8')
    Image.fromarray(np.concatenate([native,display,dif],axis=1)).save(root/('compare-'+k+'.png'))
(root/'analysis.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
