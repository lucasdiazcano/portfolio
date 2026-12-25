"""Create compact public dataset and verified lossless WebP from this
standalone experiment only."""
from pathlib import Path
import numpy as np,json
from PIL import Image
HERE=Path(__file__).resolve().parent
q=np.load(HERE/'radial.npz');m=json.loads((HERE/'metrics.json').read_text())
out={'wavelengthNm':532,'diskRadiusMm':.5,'cases':[]}
r=q['r_m'];ids=np.flatnonzero(r<=150.00001e-6)[::2]
assert len(ids)==301
for j,z in enumerate(q['z_m']):
    name=f'poisson-{int(z*1000)}'
    for suffix in ('full','macro'):
        p=HERE/f'{name}-{suffix}.png';dst=p.with_suffix('.webp')
        im=Image.open(p).convert('RGB');im.save(dst,lossless=True,method=6)
        assert np.array_equal(np.asarray(im),np.asarray(Image.open(dst).convert('RGB')))
    out['cases'].append({'distanceMm':int(z*1000),'image':name+'-full.webp','macroImage':name+'-macro.webp','extentMm':2.4,'macroExtentMm':.3,'centerIntensity':float(m['spot'][j]['center_intensity']),'halfMaxWidthUm':m['spot'][j]['central_spot_FWHM_m']*1e6,'firstMinimumRadiusUm':m['spot'][j]['first_minimum_radius_m']*1e6,'radial':[{'radiusUm':round(float(r[i]*1e6),6),'intensity':round(float(q['intensity'][j,i]),8)} for i in ids]})
(HERE/'poissonData.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
