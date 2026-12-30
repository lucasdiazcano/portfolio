"""Verify actual screen-readiness can never leave a decorative loader blocking input."""
from playwright.sync_api import sync_playwright
import os,json,pathlib
BASE=os.environ.get('PIPBOY_BASE','http://127.0.0.1:3225')
OUT=pathlib.Path(os.environ.get('PIPBOY_LOADER_OUT','/tmp/pipboy-loader-final'))
OUT.mkdir(parents=True,exist_ok=True)
INIT="""(() => {
 const observations=window.__readyGateEvidence={before:null,atReady:null};
 const observer=new MutationObserver(()=>{
   const canvas=document.querySelector('canvas[data-fit-distance][data-screen-ready="true"]');
   const loader=document.querySelector('[data-pipboy-loader]');
   const display=loader?getComputedStyle(loader).display:'absent';
   if(!canvas&&loader&&display!=='none'&&!observations.before) observations.before={t:performance.now(),display};
   if(canvas&&!observations.atReady){
     observations.atReady={t:performance.now(),display,loaderPresent:!!loader};
     observer.disconnect();
   }
 });
 observer.observe(document,{attributes:true,childList:true,subtree:true});
})()"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':1440,'height':900},reduced_motion='no-preference')
 page.add_init_script(INIT);errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:external.append(r.url) if r.url.startswith('http') and not r.url.startswith(BASE) else None)
 page.goto(BASE+'/en/pipboy',wait_until='domcontentloaded',timeout=30000)
 page.wait_for_selector('canvas[data-fit-distance][data-screen-ready=true]',timeout=45000)
 data=page.evaluate("""() => {
   const loader=document.querySelector('[data-pipboy-loader]');
   const hits=[...document.querySelectorAll('header[aria-label] button,header[aria-label] a,header[aria-label] input,button[aria-label="Toggle theme"]')].map(e=>{
      const b=e.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
      return [e.innerText||e.getAttribute('aria-label'),e.contains(hit)];
   });
   return {gate:window.__readyGateEvidence,display:loader?getComputedStyle(loader).display:'absent',hits,
      screenReady:document.querySelector('canvas[data-fit-distance]').dataset.screenReady};
 }""")
 data.update(errors=errors,external=external)
 print(json.dumps(data,indent=2),flush=True);(OUT/'results.json').write_text(json.dumps(data,indent=2))
 page.screenshot(path=str(OUT/'view.png'),timeout=25000)
 assert data['gate']['atReady'] is not None
 assert data['gate']['atReady']['display'] in ('none','absent')
 assert data['display'] in ('none','absent')
 assert all(v[1] for v in data['hits']) and not errors and not external
 b.close()
