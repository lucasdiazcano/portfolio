"""Bounded native active-drag witness: accepted CSS H, direct live3D V6, cached live3D V7.
Actual Playwright pointer events at the same 1000×700 desktop pose; whole-frame
SwiftShader/compositor rAF intervals, not GPU hardware timings or repeated ABBA.
Idle protocol is separately fixed; screenshot capture outside timed movements.
"""
import json,os,pathlib,statistics,math
import numpy as np
from playwright.sync_api import sync_playwright
OUT=pathlib.Path(os.environ.get('PIPBOY_ACTIVE_OUT','/tmp/pipboy-mojave-v7-active'));OUT.mkdir(parents=True,exist_ok=True)
ARMS=[('A-photo',os.environ.get('PIPBOY_ACTIVE_A','http://127.0.0.1:3455')),('D-direct3D',os.environ.get('PIPBOY_ACTIVE_D','http://127.0.0.1:3457')),('B-cache3D',os.environ.get('PIPBOY_ACTIVE_B','http://127.0.0.1:3456'))]
INIT="""(() => { const stats=window.__activeStats={scene:0,quads:0,calls:0,points:0,rows:[],running:false};const G=WebGL2RenderingContext.prototype,types=new WeakMap(),active=new WeakMap();const loc=G.getUniformLocation;G.getUniformLocation=function(p,n){if(n==='uEye'||n==='uHorizon')types.set(p,'scene');if(n==='uScenicColor'||n==='uScenicDepth')types.set(p,'quad');return loc.apply(this,arguments)};const use=G.useProgram;G.useProgram=function(p){active.set(this,p);return use.apply(this,arguments)};for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=G[k];G[k]=function(...a){const kind=types.get(active.get(this));stats.calls++;if(a[0]===this.POINTS)stats.points++;if(kind==='scene')stats.scene++;if(kind==='quad')stats.quads++;return f.apply(this,a)}};window.__startDrag=()=>{stats.rows=[];stats.running=true;stats.start=performance.now();stats.inputEnd=0;let prev;const tick=t=>{const now={t,scene:stats.scene,quads:stats.quads,calls:stats.calls};if(prev)stats.rows.push({ms:t-prev.t,scene:now.scene-prev.scene,quads:now.quads-prev.quads,calls:now.calls-prev.calls});prev=now;if(stats.running)requestAnimationFrame(tick)};requestAnimationFrame(tick)};window.__endDrag=()=>{stats.running=false;return{wall:performance.now()-stats.start,input:stats.inputEnd-stats.start,rows:stats.rows}};})()"""
SETTLE="""n=>new Promise(r=>{let i=0;function tick(){if(++i>=n)r();else requestAnimationFrame(tick)}requestAnimationFrame(tick)})"""
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for name,url in ARMS:
  page=b.new_page(viewport={'width':1000,'height':700},device_scale_factor=1,reduced_motion='reduce');errors=[];external=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:external.append(r.url) if r.url.startswith('http') and not r.url.startswith(url) else None)
  page.add_init_script(INIT);page.goto(url+'/en/pipboy',wait_until='domcontentloaded',timeout=60000)
  c=page.locator('canvas[data-fit-distance][data-screen-ready=true]');c.wait_for(timeout=90000)
  if name!='A-photo':page.wait_for_function("document.querySelector('canvas')?.dataset.mojaveReady==='true'",timeout=90000)
  page.get_by_role('button',name='DAY',exact=True).click();page.evaluate(SETTLE,6)
  r=c.bounding_box();x=r['x']+.07*r['width'];y=r['y']+.66*r['height'];step=.25*r['height'];base=c.evaluate('(e)=>({...e.dataset})');target=list(map(float,base['viewTarget'].split(',')))
  def gesture(label,start,end,expected):
   page.mouse.move(start,y);page.evaluate('window.__startDrag()');page.mouse.down();page.mouse.move(end,y,steps=8);page.mouse.up();page.evaluate('window.__activeStats.inputEnd=performance.now()');page.evaluate(SETTLE,4);rec=page.evaluate('window.__endDrag()');d=c.evaluate('(e)=>({...e.dataset})');v=np.array(list(map(float,d['orbitEndPosition'].split(','))))-np.array(target);v=v/np.linalg.norm(v);assert float(np.dot(v,np.array(expected)))>.97,(label,v,d)
   intervals=[f['ms'] for f in rec['rows']];assert intervals,rec;row=dict(arm=name,gesture=label,wall_ms=rec['wall'],input_wall_ms=rec['input'],frames=rec['rows'],count=len(intervals),p50=statistics.median(intervals),p95=float(np.percentile(intervals,95)),mean=statistics.mean(intervals),scene_draws=sum(f['scene'] for f in rec['rows']),quad_draws=sum(f['quads'] for f in rec['rows']),pose=v.tolist(),dataset=d)
   rows.append(row);(OUT/'results.json').write_text(json.dumps(rows,indent=2));print({k:row[k] for k in ('arm','gesture','wall_ms','input_wall_ms','count','p50','p95','mean','scene_draws','quad_draws','pose')},flush=True);page.screenshot(path=str(OUT/f'{name}-{label}.png'),timeout=60000)
  gesture('side',x,x+step,[-1,0,0]);page.evaluate(SETTLE,6);gesture('reversal',x+step,x,[0,0,1]);
  page.evaluate(SETTLE,6);before=page.evaluate('window.__activeStats.scene');page.evaluate(SETTLE,8);after=page.evaluate('window.__activeStats.scene');print(name,'settled scene calls over8',after-before,flush=True)
  if name!='B-cache3D':
   before=page.evaluate('window.__activeStats.points');page.get_by_role('button',name='RAIN OFF',exact=True).click();page.wait_for_timeout(1800);page.evaluate(SETTLE,8);after=page.evaluate('window.__activeStats.points');rain={'arm':name,'baseline_rain_points':after-before};rows.append(rain);(OUT/'results.json').write_text(json.dumps(rows,indent=2));print(rain,flush=True)
  assert not errors and not external,(errors,external);page.close()
 b.close()
