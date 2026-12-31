"""Bounded native software-WebGL pass diagnostic for one production tree.
Specify PERF_MOTIONS=reduce,no-preference or no-preference. No app runtime edits.
Counts GL submissions by active viewport; 1024x1024 is the candidate's fixed shadow map in steady state.
"""
import os,json,pathlib,statistics,time
from playwright.sync_api import sync_playwright
BASE=os.environ.get('PIPBOY_BASE','http://127.0.0.1:3225')
OUT=pathlib.Path(os.environ.get('PIPBOY_PERF_OUT','/tmp/pipboy-perf-v2'))
MOTIONS=os.environ.get('PERF_MOTIONS','reduce,no-preference').split(',')
LOCALE=os.environ.get('PIPBOY_PERF_LOCALE','en')
assert LOCALE in ('en','es')
OUT.mkdir(parents=True,exist_ok=True)
INIT="""(() => {
 const stats=window.__pipPassStats={calls:0,groups:{}};
 const C=window.WebGL2RenderingContext;if(!C)return;
 const p=C.prototype, sizes=new WeakMap();
 const old=p.viewport;
 p.viewport=function(x,y,w,h){sizes.set(this,w+'x'+h);return old.apply(this,arguments)};
 for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
  const fn=p[name];if(!fn)continue;p[name]=function(...args){
   const k=sizes.get(this)||(this.drawingBufferWidth+'x'+this.drawingBufferHeight);
   stats.calls++;stats.groups[k]=(stats.groups[k]||0)+1;
   return fn.apply(this,args);
  };
 }
})()"""
MEASURE="""async()=>{
 const rows=[];let prev;
 for(let i=0;i<9;i++)await new Promise(resolve=>requestAnimationFrame(t=>{
  const stats=window.__pipPassStats,s={t,calls:stats.calls,groups:{...stats.groups}};
  if(prev){const groups={};for(const k in s.groups){let n=s.groups[k]-(prev.groups[k]||0);if(n)groups[k]=n;}rows.push({ms:t-prev.t,calls:s.calls-prev.calls,groups});}
  prev=s;resolve();
 }));
 return rows;
}"""
def cache_witness(page,w,h):
 # Short pass checks are not timing benchmarks. Color/camera events must not
 # invalidate the cached directional depth map; returning to motion must.
 short=MEASURE.replace('i<9','i<5')
 def check(label,expect):
  frames=page.evaluate(short)
  shadow=[v['groups'].get('1024x1024',0) for v in frames]
  assert all(n==expect for n in shadow[-2:]),(label,shadow)
  return dict(label=label,expected=expect,actual=shadow)
 checks=[]
 page.get_by_role('button',name='NIGHT',exact=True).click();page.wait_for_timeout(1200)
 checks.append(check('time-night',0))
 page.get_by_role('button',name='DAY',exact=True).click();page.wait_for_timeout(1200)
 c=page.locator('canvas[data-fit-distance]').bounding_box();x=c['x']+c['width']*.78;y=c['y']+c['height']*.5
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-90,y+26,steps=8);page.mouse.up();page.wait_for_timeout(300)
 checks.append(check('orbit',0))
 page.get_by_role('button',name='Reset view',exact=True).click();page.wait_for_timeout(300)
 checks.append(check('reset',0))
 page.emulate_media(reduced_motion='no-preference');page.wait_for_timeout(1200)
 checks.append(check('restored-normal-motion',3))
 page.emulate_media(reduced_motion='reduce');page.wait_for_timeout(1500)
 checks.append(check('reduced-motion-again',0))
 return checks
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for motion in MOTIONS:
  for w,h in [(1440,900),(390,844)]:
   page=b.new_page(viewport={'width':w,'height':h},reduced_motion=motion);page.add_init_script(INIT)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(BASE+f'/{LOCALE}/pipboy',wait_until='domcontentloaded',timeout=30000)
   page.wait_for_selector('canvas[data-fit-distance][data-screen-ready=true]',timeout=45000)
   page.wait_for_timeout(3000)
   data=page.locator('canvas[data-fit-distance]').evaluate('(c)=>({...c.dataset})')
   frames=page.evaluate(MEASURE)
   keys=set().union(*(v['groups'] for v in frames))
   med=statistics.median
   row={'motion':motion,'width':w,'height':h,'canvas':data,'frames':frames,'median_ms':med(v['ms'] for v in frames),'median_calls':med(v['calls'] for v in frames),'viewport_counts':{k:med(v['groups'].get(k,0) for v in frames) for k in sorted(keys)},'errors':errors}
   assert not errors,errors
   if motion=='reduce':
    page.screenshot(path=str(OUT/f'{w}-day.png'),timeout=25000)
    if os.environ.get('PERF_CACHE_WITNESS')=='1':
     assert row['viewport_counts'].get('1024x1024',0)==0
     row['cache_witness']=cache_witness(page,w,h)
   elif os.environ.get('PERF_CACHE_WITNESS')=='1':
    assert row['viewport_counts'].get('1024x1024',0)==3
   rows.append(row);print(json.dumps(row),flush=True);(OUT/'results.json').write_text(json.dumps(rows,indent=2))
   page.close()
 b.close()
