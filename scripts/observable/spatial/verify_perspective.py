"""Verify actual native perspective reference faces by separate RGB ID masks.

Run after render_perspective.py, using the face-only emission pass. Requires
NumPy and Pillow; no assets or network. Geometry and optics oracle is independent
of the rendered RGB stills.
"""
from pathlib import Path
import json,math,sys
import numpy as np
from PIL import Image
root=Path(sys.argv[1]);meta=json.loads((root/'projection.json').read_text())
W,H=meta['width'],meta['height'];sensor=meta['sensor_mm'];plane=meta['ref_plane_width_m'];diam=meta['marker_diameter_m']
Y,X=np.indices((H,W));report={}
for f,state in meta['states'].items():
    D=float(f)*plane/sensor
    assert abs(state['distanceM']-D)<1e-10
    rgb=np.array(Image.open(root/f'{int(f):02d}-mask.png').convert('RGB'))/255.
    assert rgb.shape==(H,W,3)
    rgb=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
    report[f]={}
    for name,ch in [('Near',0),('Plane',1),('Rear',2)]:
        marker=state['mark'][name];cx,cy=marker['center'][:2];w=marker['width']
        expected=W*diam/plane*D/(D-meta['marker_depth_m'][name]);assert abs(w-expected)<.001
        assert cx-w/2>0 and cx+w/2<W and cy-w/2>0 and cy+w/2<H
        roi=(abs(X+.5-cx)<w/2+5)&(abs(Y+.5-cy)<w/2+5)
        coverage=rgb[:,:,ch]*roi;area=coverage.sum();assert area>0
        actual=2*math.sqrt(area/math.pi)
        centroid=[float(((X+.5)*coverage).sum()/area),float(((Y+.5)*coverage).sum()/area)]
        error=[centroid[i]-[cx,cy][i] for i in range(2)]
        assert abs(actual-w)<1.0 and max(abs(x) for x in error)<1.0
        report[f][name]={'areaEquivalentDiameterPx':actual,'diameterErrorPx':actual-w,'centroidErrorPx':error}
print(json.dumps(report,indent=2))
