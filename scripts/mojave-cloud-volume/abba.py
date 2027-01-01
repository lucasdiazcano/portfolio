"""Mojave stage: actual A/B fixed-duration software-render comparison, no GPU claims."""
import json,os,pathlib,statistics,time
from playwright.sync_api import sync_playwright
import numpy as np
A=os.environ.get('PIPBOY_BASELINE','http://127.0.0.1:3455'); B=os.environ.get('PIPBOY_CANDIDATE','http://127.0.0.1:3456')
OUT=pathlib.Path(os.environ.get('PIPBOY_ABBA_OUT','/tmp/pipboy-mkiv-abba'));OUT.mkdir(parents=True,exist_ok=True)
SECONDS=float(os.environ.get('PIPBOY_ABBA_SECONDS','12'))
A_QUERY=os.environ.get('PIPBOY_A_QUERY','');B_QUERY=os.environ.get('PIPBOY_B_QUERY','?mojaveClouds=volume')
MIN_FRAMES=int(os.environ.get('PIPBOY_ABBA_MIN_FRAMES','8'))
assert MIN_FRAMES>=8
MOTIONS=os.environ.get('PIPBOY_ABBA_MOTIONS','reduce').split(',')
assert set(MOTIONS)<=set(['reduce','no-preference']) and MOTIONS
INIT="""(() => {
 const stats=window.__pipStats={calls:0,groups:{},sceneDraws:0,cacheQuads:0};
 const C=window.WebGL2RenderingContext;if(!C)return;
 const p=C.prototype,sizes=new WeakMap(),types=new WeakMap(),active=new WeakMap();const loc=p.getUniformLocation;p.getUniformLocation=function(program,name){if(name==='uEye'||name==='uHorizon')types.set(program,'scene');if(name==='uScenicColor'||name==='uScenicDepth')types.set(program,'cache');return loc.apply(this,arguments)};const use=p.useProgram;p.useProgram=function(program){active.set(this,program);return use.apply(this,arguments)};const old=p.viewport;
 p.viewport=function(x,y,w,h){sizes.set(this,w+'x'+h);return old.apply(this,arguments)};
 for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
 const f=p[n];if(!f)continue;p[n]=function(...a){const k=sizes.get(this)||(this.drawingBufferWidth+'x'+this.drawingBufferHeight);stats.calls++;stats.groups[k]=(stats.groups[k]||0)+1;const type=types.get(active.get(this));if(type==='scene')stats.sceneDraws++;if(type==='cache')stats.cacheQuads++;return f.apply(this,a)}
 }
})()"""
MEASURE="""([duration,minFrames])=>new Promise(resolve=>{
 let first,prev;const rows=[];
 function frame(t){
 const stats=window.__pipStats,s={t,calls:stats.calls,groups:{...stats.groups},scene:stats.sceneDraws,quad:stats.cacheQuads};
 if(first===undefined)first=t;
 if(prev){let groups={};for(const k in s.groups){let n=s.groups[k]-(prev.groups[k]||0);if(n)groups[k]=n;}rows.push({ms:t-prev.t,calls:s.calls-prev.calls,groups,scene:s.scene-prev.scene,quad:s.quad-prev.quad})}
 prev=s;if(t-first>=duration&&rows.length>=minFrames)resolve(rows);else requestAnimationFrame(frame);
 }requestAnimationFrame(frame)
})"""
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for width,height in [(1000,700),(390,844)]:
  for motion in MOTIONS:
   # Warm each fresh page, never run two active canvases.
   for arm,rep in [('A',1),('B',1),('B',2),('A',2)]:
    page=b.new_page(viewport={'width':width,'height':height},device_scale_factor=1,reduced_motion=motion)
    errors=[];external=[];url=A if arm=='A' else B;page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:external.append(r.url) if r.url.startswith('http') and not r.url.startswith(url) else None)
    page.add_init_script(INIT);page.goto(url+'/en/pipboy'+(A_QUERY if arm=='A' else B_QUERY),wait_until='domcontentloaded',timeout=60000)
    canvas=page.locator('canvas[data-fit-distance][data-screen-ready=true]');canvas.wait_for(timeout=60000)
    if arm in ('A','B'):
     page.wait_for_function("document.querySelector('canvas')?.dataset.mojaveReady==='true'",timeout=90000)
     if arm=='B':page.wait_for_function("document.querySelector('canvas')?.dataset.mojaveClouds==='volume'",timeout=90000)
     else:page.wait_for_function("!document.querySelector('canvas')?.dataset.mojaveClouds||document.querySelector('canvas')?.dataset.mojaveClouds==='off'",timeout=90000)
    button=page.get_by_role('button',name='DAY',exact=True);button.click()
    page.wait_for_timeout(4000)
    page.evaluate('()=>new Promise(r=>{let n=0;function f(){if(++n>=6)r();else requestAnimationFrame(f)};requestAnimationFrame(f)})')
    data=canvas.evaluate('(c)=>({...c.dataset,rect:c.getBoundingClientRect().toJSON(),renderer:c.getContext("webgl2")?.getParameter(c.getContext("webgl2").getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL)})');assert data.get('mojaveReady')=='true',data
    assert data.get('mojaveMode')=='cached-3d' and not data.get('mojaveFallback'),data
    assert int(data.get('mojaveTriangles'))==26210,data
    if arm=='B':assert data.get('mojaveAtmosphere')=='physical-day' and data.get('mojaveClouds')=='volume',data
    else:assert data.get('mojaveClouds') in (None,'off'),data
    frames=page.evaluate(MEASURE,[SECONDS*1000,MIN_FRAMES]);post=canvas.evaluate('(c)=>({...c.dataset})')
    if arm in ('A','B'):
     assert post.get('mojavePaints')==data.get('mojavePaints'),(data,post)
     assert all(f['scene']==0 for f in frames),frames
     assert statistics.median(f['quad'] for f in frames)==1,frames

    keys=set().union(*(v['groups'] for v in frames));med=statistics.median
    intervals=[v['ms'] for v in frames];row=dict(arm=arm,rep=rep,motion=motion,width=width,height=height,frames=frames,dataset=data,post_dataset=post,median_cached_quad=med(f['quad'] for f in frames),scenic_draws=sum(f['scene'] for f in frames),total_ms=sum(intervals),p50=med(intervals),p95=float(np.percentile(intervals,95)),mean=statistics.mean(intervals),count=len(intervals),median_calls=med(v['calls'] for v in frames),viewport_counts={k:med(v['groups'].get(k,0) for v in frames) for k in keys},errors=errors,external=external)
    assert not errors and not external,(errors,external)
    if A_QUERY=='?crtPass=continuous' and B_QUERY=='?crtPass=cached':
     assert data.get('crtPass')==('continuous' if arm=='A' else 'cached')
     assert row['viewport_counts'].get('1024x696',0)>0 if arm=='A' else row['viewport_counts'].get('1024x696',0)==0
    if motion=='reduce' and rep==1:page.screenshot(path=str(OUT/f'{arm}-{width}-day.png'),timeout=30000)
    if str(width) in os.environ.get('PIPBOY_ACTIVE_WIDTHS','1000,390').split(',') and os.environ.get('PIPBOY_ATMO_ACTIVE','1')=='1':
     # Same actual native pointer gesture from the same initial fit; timing
     # includes input/event/compositor/renderer, not isolated GPU.
     r=canvas.bounding_box();x=r['x']+.07*r['width'];y=r['y']+.66*r['height'];step=.25*r['height']
     page.mouse.move(x,y)
     page.evaluate('''()=>{let prev;const q=window.__activeRuin={running:true,rows:[],start:performance.now()};function tick(t){const s=window.__pipStats,v={t,scene:s.sceneDraws,quad:s.cacheQuads,calls:s.calls};if(prev)q.rows.push({ms:t-prev.t,scene:v.scene-prev.scene,quad:v.quad-prev.quad,calls:v.calls-prev.calls});prev=v;if(q.running)requestAnimationFrame(tick)}requestAnimationFrame(tick)}''')
     page.mouse.down();page.mouse.move(x+step,y,steps=8);page.mouse.up()
     page.evaluate('()=>new Promise(r=>{let n=0;function f(){if(++n>=4)r();else requestAnimationFrame(f)}requestAnimationFrame(f)})')
     rec=page.evaluate('''()=>{const q=window.__activeRuin;q.running=false;return{wall:performance.now()-q.start,rows:q.rows}}''')
     vals=[f['ms'] for f in rec['rows']];assert vals and sum(f['scene'] for f in rec['rows'])>0
     d=canvas.evaluate('(c)=>({...c.dataset})');target=np.array(list(map(float,data['viewTarget'].split(','))));pos=np.array(list(map(float,d['orbitEndPosition'].split(','))));direction=(pos-target)/np.linalg.norm(pos-target);assert float(np.dot(direction,[-1,0,0]))>.97
     row['active']=dict(wall_ms=rec['wall'],count=len(vals),p50=statistics.median(vals),p95=float(np.percentile(vals,95)),mean=statistics.mean(vals),scene_draws=sum(f['scene'] for f in rec['rows']),rows=rec['rows'],pose=direction.tolist())
     page.evaluate('()=>new Promise(r=>{let n=0;function f(){if(++n>=6)r();else requestAnimationFrame(f)}requestAnimationFrame(f)})')
     before=int(canvas.get_attribute('data-mojave-paints'));page.evaluate('()=>new Promise(r=>{let n=0;function f(){if(++n>=6)r();else requestAnimationFrame(f)}requestAnimationFrame(f)})');assert int(canvas.get_attribute('data-mojave-paints'))==before
    rows.append(row);(OUT/'results.json').write_text(json.dumps(rows,indent=2));print({k:row[k] for k in ('arm','rep','motion','width','count','total_ms','p50','p95','mean','median_calls')},flush=True);page.close()
 b.close()
print('FIXED ABBA COMPLETE (acceptance external)')
