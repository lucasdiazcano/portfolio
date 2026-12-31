"""Predeclared screen/body ROIs for unmodified same-pose actual browser PNGs."""
import json,pathlib,sys
import numpy as np
from PIL import Image,ImageDraw
base,candidate,out=map(pathlib.Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
a={x['width']:x for x in json.loads((base/'results.json').read_text())};b={x['width']:x for x in json.loads((candidate/'results.json').read_text())}
rows=[]
for w in (1440,390):
    for label in a[w]['frames']:
        x,y=a[w]['frames'][label],b[w]['frames'][label]
        assert x['position'] and y['position']
        assert np.max(np.abs(np.array(x['position'].split(','),float)-np.array(y['position'].split(','),float)))<1e-5,(w,label,x,y)
        assert x['tab']==y['tab']=='PROJECTS' and x['index']==y['index']=='0'
        i=np.array(Image.open(base/f'{w}-{label}.png').convert('RGB')).astype(np.int16);j=np.array(Image.open(candidate/f'{w}-{label}.png').convert('RGB')).astype(np.int16);assert i.shape==j.shape
        d=np.abs(i-j);row={'width':w,'label':label,'wholeMAE':float(d.mean()),'wholeChangedPixels':int(np.count_nonzero(np.max(d,axis=2)>8))}
        if w==1440 and label=='day-front':
            # Fixed ROIs predeclared from published physical-control front capture;
            # border rectangles omit knob centers and the CRT. Small shifts rejected above.
            edge=np.zeros(i.shape[:2],bool)
            for x0,y0,x1,y1,thick in [(354,308,417,679,9),(1023,308,1086,679,9),(424,263,1017,286,6),(424,699,1017,723,6)]:
                edge[y0:y1,x0:x1]=True;edge[y0+thick:y1-thick,x0+thick:x1-thick]=False
            flat=d[409:438,372:396];pixels=d[edge]
            row.update(edgePixels=int(edge.sum()),edgeChangedGt8=float(np.mean(np.max(pixels,axis=1)>8)),edgeMAE=float(pixels.mean()),flatMAE=float(flat.mean()),flatP99=float(np.percentile(flat,99)))
        if w==1440 and label=='focus':
            screen=d[160:761,195:1245];row.update(crtPixels=screen.shape[0]*screen.shape[1],crtMAE=float(screen.mean()),crtP99=float(np.percentile(screen,99)),crtMax=int(screen.max()))
        rows.append(row)
        if label in ('day-front','day-oblique-left','night-oblique-left'):
            h,ww=i.shape[:2];plate=Image.new('RGB',(ww*2,h+28),'#0b151d');plate.paste(Image.fromarray(i.astype(np.uint8)),(0,28));plate.paste(Image.fromarray(j.astype(np.uint8)),(ww,28));dr=ImageDraw.Draw(plate);dr.text((8,7),'Baseline',fill='white');dr.text((ww+8,7),'Selective enamel wear',fill='#a4f5c0');plate.save(out/f'{w}-{label}-comparison.png')
(out/'results.json').write_text(json.dumps(rows,indent=2));print(json.dumps(rows,indent=2))
