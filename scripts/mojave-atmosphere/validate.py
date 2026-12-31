"""Full generated atlas fixed held-out numerical validation (authorized slot).
No renderer. Predeclare conservative approximation error bounds; report all.
"""
import sys,json,hashlib,math
from pathlib import Path
from atmosphere import *
W,H=128,64
p=Path(sys.argv[1]);m=json.loads(p.with_suffix('.json').read_text());raw=p.with_suffix('.rgba16f').read_bytes()
assert hashlib.sha256(raw).hexdigest()==m['sha256'] and len(raw)==W*264*8
a=np.frombuffer(raw,dtype='<f2').reshape(264,W,4).astype(float);assert np.all(np.isfinite(a)) and np.min(a)>=0 and np.all(a[...,3]==1)
layers=[a[i*66+1:i*66+65,:,:3] for i in range(4)]
for i,l in enumerate(layers):assert np.array_equal(a[i*66,:,:3],l[0]) and np.array_equal(a[i*66+65,:,:3],l[-1])
T=layers[3];assert np.max(T)<=1.
# Held-out trans queries concentrate near horizon but never interpolate across
# the explicit ground-occluded regime.
terr=[]
for h in (0.,EYE_ALT,5000.,20000.):
 for mu in (0.,.003,.03,.15,.5,1.):
  approx=query_trans_lut(T,h,mu);ref=sun_transmittance(h,mu,512);terr.extend(abs(approx-ref))
assert np.all(query_trans_lut(T,EYE_ALT,-.2)==0)
# Fixed 36 per preset, including shallow near-sun and opposite sky. Relative
# errors not useful at nearly zero; absolute relative irradiance/steradian.
serr=[];near_sun=[]
for i in range(3):
 sm=m['sunDirections'][i][1]
 for mu in (-.01,.003,.025,.13,.33,.65):
  for phi in (.02,.15,.45,1.05,2.1,3.):
   ref,_=exact_sky(EYE_ALT,mu,sm,phi,256,256)
   approx=bilinear(layers[i],phi/PI,uv_from_mu(mu));serr.extend(abs(approx-ref))
   if phi<.2 and abs(mu-sm)<.2:near_sun.extend(abs(approx-ref))
def stats(x):
 a=np.asarray(x);return dict(mean=float(a.mean()),p95=float(np.quantile(a,.95)),max=float(a.max()))
r=dict(transmittance=stats(terr),sky=stats(serr),nearSun=stats(near_sun),displayScale=m['displayScale'],atlasSHA=m['sha256'])
print(json.dumps(r,indent=2));p.with_suffix('.validation.json').write_text(json.dumps(r,indent=2)+'\n')
# Coarse LUT acceptance for single-scatter visual prototype, not full physics.
assert r['transmittance']['p95']<.015 and r['transmittance']['max']<.04
assert r['sky']['mean']<.003 and r['sky']['p95']<.015 and r['sky']['max']<.065
