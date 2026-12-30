"""Compare actual V2/V3 software pass witnesses and stationary exterior pixels."""
import json,pathlib,sys,math
import numpy as np
from PIL import Image,ImageDraw
old,new,out=map(pathlib.Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
a={(r['width'],r['motion']):r for r in json.loads((old/'results.json').read_text())}
b={(r['width'],r['motion']):r for r in json.loads((new/'results.json').read_text())}
rows=[]
visual=json.loads(pathlib.Path(sys.argv[4]).read_text())
byw={r['width']:r for r in visual}
for k in sorted(a):
 x,y=a[k],b[k];w,motion=k
 row={'width':w,'motion':motion,'v2_ms':x['median_ms'],'v3_ms':y['median_ms'],'v2_calls':x['median_calls'],'v3_calls':y['median_calls'],
      'software_median_reduction':1-y['median_ms']/x['median_ms'],'draw_reduction':1-y['median_calls']/x['median_calls'],
      'v2_shadow_draws':x['viewport_counts'].get('1024x1024',0),'v3_shadow_draws':y['viewport_counts'].get('1024x1024',0),
      'v2_main_draws':x['viewport_counts'].get(f"{w}x{int(byw[w]['rect'][3])}",0),
      'v3_main_draws':y['viewport_counts'].get(f"{w}x{int(byw[w]['rect'][3])}",0),
      'v2_geometry':x['canvas'].get('deviceTriangles'),'v3_geometry':y['canvas'].get('deviceTriangles'),'v3_meshes':y['canvas'].get('deviceMeshes')}
 if motion=='reduce':
  i=np.asarray(Image.open(old/f'{w}-day.png').convert('RGB'),dtype=np.int16)
  j=np.asarray(Image.open(new/f'{w}-day.png').convert('RGB'),dtype=np.int16)
  assert i.shape==j.shape
  sx,sy,sw,sh=map(int,byw[w]['rect']);x0,y0,x1,y1=byw[w]['day_metrics']['screen_bbox']
  mask=np.zeros(i.shape[:2],dtype=bool);mask[sy:sy+sh,:]=True
  oldbackground=i[:,5:6,:];newbackground=j[:,5:6,:]
  silhouette=(np.max(np.abs(i-oldbackground),axis=-1)>10)|(np.max(np.abs(j-newbackground),axis=-1)>10)
  mask &= silhouette
  mask[max(0,int(y0)-10):min(i.shape[0],int(math.ceil(y1))+10),max(0,int(x0)-10):min(i.shape[1],int(math.ceil(x1))+10)]=False
  delta=np.abs(i-j)[mask]
  row['body_pixels']=int(mask.sum())
  row['body_mae_rgb']=float(delta.mean())
  row['body_p99_rgb']=float(np.percentile(delta,99))
  row['body_max_rgb']=int(delta.max())
  row['body_fraction_over2']=float(np.mean(delta>2))
  row['body_equivalent']=row['body_mae_rgb']<=.30 and row['body_p99_rgb']<=2
  row['cache_witness']=y.get('cache_witness')
  H,W=i.shape[:2]
  plate=Image.new('RGB',(2*W,H+28),'#07120f');plate.paste(Image.fromarray(i.astype(np.uint8)),(0,28));plate.paste(Image.fromarray(j.astype(np.uint8)),(W,28))
  d=ImageDraw.Draw(plate);d.text((8,7),'V2 MATERIAL',fill='white');d.text((W+8,7),'V3 BATCH/CACHE',fill='white');plate.save(out/f'{w}-stationary-comparison.png')
 rows.append(row)
(out/'metrics.json').write_text(json.dumps(rows,indent=2));print(json.dumps(rows,indent=2))
