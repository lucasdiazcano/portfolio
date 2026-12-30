"""Compare actual matched browser witnesses; does not modify source screenshots."""
import json, pathlib, statistics, sys, math
from PIL import Image, ImageDraw
from statistics import median

before,after=map(pathlib.Path,sys.argv[1:3])
out=pathlib.Path(sys.argv[3] if len(sys.argv)>3 else str(after/'comparison'))
out.mkdir(parents=True,exist_ok=True)
a={r['width']:r for r in json.loads((before/'results.json').read_text())}
b={r['width']:r for r in json.loads((after/'results.json').read_text())}
results=[]
for w in sorted(a):
 old,new=a[w],b[w]
 x,y=old['day_metrics'],new['day_metrics']
 oldRms=x['empty_green_row_rms'];newRms=y['empty_green_row_rms']
 body0=x['body_display_luma_q10_50_90'][1];body1=y['body_display_luma_q10_50_90'][1]
 def med(row,key):
  values=[v[key] for v in row['frame_samples'] if isinstance(v.get(key),(int,float)) and math.isfinite(v[key])]
  return median(values) if values else None
 d={'width':w,'stripe_rms_before':oldRms,'stripe_rms_after':newRms,
    'stripe_reduction':1-newRms/max(oldRms,1e-9),'body_mid_before':body0,'body_mid_after':body1,
    'body_p90_after':y['body_display_luma_q10_50_90'][2],
    'body_ratio':body1/max(body0,1e-9),'screen_px_before':x['screen_width_px'],'screen_px_after':y['screen_width_px'],
    'draw_calls_median_before':med(old,'calls'),'draw_calls_median_after':med(new,'calls'),
    'triangles_median_before':med(old,'triangles'),'triangles_median_after':med(new,'triangles'),
    'software_raf_median_ms_before':med(old,'ms'),'software_raf_median_ms_after':med(new,'ms'),
    'old_texture_requests':sum('/texture-pipboy.png' in v['url'] for v in old['resources']),
    'old_texture_transfer_before':sum(v['bytes'] for v in old['resources'] if '/texture-pipboy.png' in v['url']),
    'old_texture_requests_after':sum('/texture-pipboy.png' in v['url'] for v in new['resources']),
    'candidate_pointers':new['pointer_tabs'],'device_meshes':new['meshCount'],'device_triangles':new['triangles']}
 d['stripe_gate']=d['stripe_reduction']>=.50
 d['body_gate']=35<=body1<=170 and d['body_ratio']>=1.4 and d['body_p90_after']<230
 d['call_budget_gate']=d['draw_calls_median_after']<=2.2*max(1,d['draw_calls_median_before'])
 results.append(d)
 for phase in ['day','night','orbit']:
  left=Image.open(before/f'{w}-{phase}.png').convert('RGB')
  right=Image.open(after/f'{w}-{phase}.png').convert('RGB')
  assert left.size==right.size
  W,H=left.size
  canvas=Image.new('RGB',(2*W,H+30),'#07120f');canvas.paste(left,(0,30));canvas.paste(right,(W,30))
  draw=ImageDraw.Draw(canvas);draw.text((10,9),'FIT BASELINE',fill='white');draw.text((W+10,9),'MATERIAL CANDIDATE',fill='white')
  canvas.save(out/f'{w}-{phase}-comparison.png')
(out/'metrics.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
