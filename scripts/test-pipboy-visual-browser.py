"""Actual same-camera, reduced-motion browser witness for two local production servers.
Usage: PIPBOY_BASE=http://127.0.0.1:3224 PIPBOY_OUT=/tmp/pipboy-visual-new python scripts/test-pipboy-visual-browser.py
For previous validated build use another port and PIPBOY_PHASE=baseline.
No external requests allowed. Timing is software-WebGL diagnostic, not GPU benchmark.
"""
import json, math, os, pathlib, statistics, time
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
BASE=os.environ.get('PIPBOY_BASE','http://127.0.0.1:3224')
OUT=pathlib.Path(os.environ.get('PIPBOY_OUT','/tmp/pipboy-visual-new'))
PHASE=os.environ.get('PIPBOY_PHASE','candidate')
OUT.mkdir(parents=True,exist_ok=True)

INIT="""(() => {
 const stats = window.__pipDrawStats = {calls:0, triangles:0, unclassified:0, examples:[]};
 const C = window.WebGL2RenderingContext;
 if (!C) return;
 const p=C.prototype;
 for (const [name, index, instances] of [
   ['drawElements',1,-1], ['drawArrays',2,-1],
   ['drawElementsInstanced',1,4], ['drawArraysInstanced',2,3]
 ]) {
   const original=p[name]; if(!original) continue;
   p[name]=function(...args) {
     stats.calls++;
     if(args[0]===this.TRIANGLES) {
       const count=Number(args[index]), copies=instances<0?1:Number(args[instances]);
       if(Number.isFinite(count)&&Number.isFinite(copies)) stats.triangles += count/3*copies;
       else {stats.unclassified++; if(stats.examples.length<3)stats.examples.push({name,args:args.map(String)});}
     }
     return original.apply(this,args);
   };
 }
})()"""
MEASURE="""async () => {
 const samples=[]; let prior=null;
 for(let i=0;i<10;i++){
  await new Promise(resolve=>requestAnimationFrame(t=>{
    const s={t, calls:window.__pipDrawStats.calls, triangles:window.__pipDrawStats.triangles,unclassified:window.__pipDrawStats.unclassified};
    if(prior)samples.push({ms:t-prior.t,calls:s.calls-prior.calls,triangles:s.triangles-prior.triangles,unclassified:s.unclassified-prior.unclassified});
    prior=s;resolve();
  }));
 }
 return samples;
}"""
def projection(data,x,y,z):
    b=data['bounds']; c=[(b[i]+b[i+3])/2 for i in range(3)]
    sx,sy,w,h=data['rect']; d=c[2]+data['distance']-z
    px=h/(2*math.tan(math.radians(45/2))*d)
    return sx+w/2+(x-c[0])*px,sy+h/2-(y-c[1])*px

def screen_box(data):
    a=projection(data,-3.5*1.5/2,2.2*1.5/2,.15*1.5)
    b=projection(data,3.5*1.5/2,-2.2*1.5/2,.15*1.5)
    return (*a,*b)
def metrics(path,data):
    im=np.asarray(Image.open(path).convert('RGB'),dtype=float)
    x0,y0,x1,y1=screen_box(data);w=x1-x0;h=y1-y0
    def cut(xa,ya,xb,yb):
        return im[max(0,round(ya)):round(yb),max(0,round(xa)):round(xb)]
    # The widest authored UI extent x=-2.8 maps to u=.066 in the
    # tighter view, so .025..060 is outside both layouts before rendering.
    blank=cut(x0+.025*w,y0+.18*h,x0+.060*w,y0+.82*h)
    row=blank[:,:,1].mean(1)
    smooth=np.convolve(row,np.ones(7)/7,mode='valid')
    stripe=float(np.sqrt(np.mean((row[3:-3]-smooth)**2)))
    body=cut(x0+.10*w,y0-.19*h,x0+.34*w,y0-.075*h)
    luma=body@np.array([.2126,.7152,.0722])
    return {'screen_bbox':[x0,y0,x1,y1],'screen_width_px':w,'screen_height_px':h,
            'empty_green_row_rms':stripe,'body_display_luma_q10_50_90':np.quantile(luma,[.1,.5,.9]).tolist()}

rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for w,h in [(1440,900),(390,844)]:
  page=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
  page.add_init_script(INIT)
  external=[];errors=[]
  page.on('request',lambda r:external.append(r.url) if r.url.startswith('http') and not r.url.startswith(BASE) else None)
  page.on('pageerror',lambda e:errors.append(str(e)))
  start=time.perf_counter()
  page.goto(BASE+'/en/pipboy',wait_until='domcontentloaded',timeout=30000)
  page.wait_for_selector('canvas[data-fit-distance][data-screen-ready=true]',timeout=45000)
  ready=time.perf_counter()-start
  page.wait_for_timeout(4500)
  data=page.evaluate("""() => {const c=document.querySelector('canvas[data-screen-ready=true]'),r=c.getBoundingClientRect();return {rect:[r.x,r.y,r.width,r.height],bounds:c.dataset.deviceBounds.split(',').map(Number),distance:+c.dataset.fitDistance,meshCount:c.dataset.deviceMeshes||null,instances:c.dataset.deviceInstances||null,triangles:c.dataset.deviceTriangles||null,resources:performance.getEntriesByType('resource').map(r=>({url:r.name,bytes:r.transferSize}))}}""")
  data.update(width=w,height=h,phase=PHASE,ready_seconds=ready)
  day=OUT/f'{w}-day.png';page.screenshot(path=str(day),timeout=25000)
  data['day_metrics']=metrics(day,data)
  data['frame_samples']=page.evaluate(MEASURE)
  data['draw_invalid_examples']=page.evaluate('window.__pipDrawStats.examples')
  assert not errors and not external,(errors,external)
  if PHASE=='candidate':
   assert data['meshCount'] is not None and int(data['meshCount'])<=65
   assert int(float(data['triangles']))<=30000
   assert not any('/texture-pipboy.png' in r['url'] for r in data['resources'])
  # Actual ray-mapped tab interaction. Device is stationary under reduced motion,
  # so projected positions use the measured camera center and original display plane.
  physicalW,physicalH=3.5,2.2
  virtualH=4.06 if PHASE=='candidate' else 10*math.tan(math.radians(25))
  virtualW=virtualH*physicalW/physicalH
  taps=[]
  for tab,i in [('PROJECTS',1),('SKILLS',2),('DATA',3),('STATS',0)]:
   x=(i-1.5)*.95/virtualW*physicalW*1.5; y=1.5/virtualH*physicalH*1.5
   px,py=projection(data,x,y,.15*1.5)
   page.mouse.click(px,py)
   try:
    page.wait_for_selector('canvas[data-terminal-tab='+tab+']',timeout=5000)
    taps.append([tab,px,py,True])
    page.wait_for_timeout(500)
    if w==1440 and PHASE=='candidate':
     page.screenshot(path=str(OUT/f'{w}-tab-{tab.lower()}.png'),timeout=25000)
   except Exception:
    taps.append([tab,px,py,False])
    break
  data['pointer_tabs']=taps
  if PHASE=='candidate': assert all(x[3] for x in taps) and len(taps)==4,taps
  # If the old pointer sweep stopped on an actual failing tab, match its last
  # successful tab for night/orbit lighting comparisons, without hiding failure.
  match_file=os.environ.get('PIPBOY_MATCH_BASELINE')
  if PHASE=='candidate' and match_file:
   prior=next(r for r in json.loads(pathlib.Path(match_file).read_text()) if r['width']==w)
   target=next((x[0] for x in reversed(prior['pointer_tabs']) if x[3]),'STATS')
   tabs=['STATS','PROJECTS','SKILLS','DATA']
   page.evaluate('document.activeElement?.blur()')
   for _ in range(4):
    current=page.locator('canvas[data-terminal-tab]').get_attribute('data-terminal-tab')
    if current==target:break
    nxt=tabs[(tabs.index(current)+1)%4];page.keyboard.press('e')
    page.wait_for_selector('canvas[data-terminal-tab='+nxt+']',timeout=10000);page.wait_for_timeout(500)
   assert page.locator('canvas[data-terminal-tab]').get_attribute('data-terminal-tab')==target
  data['night_tab']=page.locator('canvas[data-terminal-tab]').get_attribute('data-terminal-tab')
  page.get_by_role('button',name='NIGHT',exact=True).click();page.wait_for_timeout(1800)
  page.screenshot(path=str(OUT/f'{w}-night.png'),timeout=25000)
  page.get_by_role('button',name='DAY',exact=True).click();page.wait_for_timeout(1800)
  sx,sy,sw,sh=data['rect'];page.mouse.move(sx+sw*.78,sy+sh*.5);page.mouse.down()
  page.mouse.move(sx+sw*.78-95,sy+sh*.5+35,steps=12);page.mouse.up();page.wait_for_timeout(900)
  page.screenshot(path=str(OUT/f'{w}-orbit.png'),timeout=25000)
  page.get_by_role('button',name='Reset view',exact=True).click();page.wait_for_timeout(500)
  page.screenshot(path=str(OUT/f'{w}-reset.png'),timeout=25000)
  data['external']=external;data['errors']=errors
  assert not errors and not external,(errors,external)
  rows.append(data);print(json.dumps({k:v for k,v in data.items() if k!='resources'}),flush=True)
  (OUT/'results.json').write_text(json.dumps(rows,indent=2))
  page.close()
 b.close()
