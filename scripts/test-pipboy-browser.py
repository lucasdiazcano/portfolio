from playwright.sync_api import sync_playwright
import time, json, os, pathlib, re
base=os.environ.get('PIPBOY_BASE','http://127.0.0.1:3220')
out=pathlib.Path(os.environ.get('PIPBOY_OUT','/tmp/pipboy-fit-qa'));out.mkdir(parents=True,exist_ok=True)
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 for locale in ['es','en']:
  for w,h in [(390,844),(320,640),(1440,900)]:
   page=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce' if w==320 else 'no-preference')
   errors=[];failed=[];external=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.on('requestfailed',lambda r:failed.append([r.url,r.failure]))
   page.on('request',lambda r:external.append(r.url) if r.url.startswith('http') and not r.url.startswith(base) else None)
   t=time.perf_counter()
   try:
    page.goto(f'{base}/{locale}/pipboy',wait_until='domcontentloaded',timeout=30000)
    page.wait_for_selector('canvas[data-fit-distance]',timeout=30000)
    print('FIT',locale,w,time.perf_counter()-t,flush=True)
    page.wait_for_selector('canvas[data-screen-ready=true]',timeout=45000)
    page.wait_for_timeout(3500 if w!=320 else 1800)
    data=page.evaluate("""() => { const c=document.querySelector('canvas[data-fit-distance]'),s=document.querySelector('[data-pipboy-stage]'),hdr=document.querySelector('header[aria-label]'); const r=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]}; return {canvas:r(c),stage:r(s),toolbar:r(hdr),bounds:c.dataset.deviceBounds,fit:+c.dataset.fitDistance,aspect:+c.dataset.fitAspect,buttons:[...hdr.querySelectorAll('button,a,input')].map(x=>({text:x.innerText||x.getAttribute('aria-label'),rect:r(x)})),body:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],loader:document.body.innerText.includes('LOADING...')}; }""")
    data.update(locale=locale,width=w,height=h,errors=errors,failed=failed,external=external,seconds=time.perf_counter()-t)
    print(json.dumps(data,ensure_ascii=False),flush=True)
    if locale=='es' or w==390: page.screenshot(path=str(out/f'{locale}-{w}.png'),timeout=25000)
    assert not data['loader']
    assert data['body'][0]<=w and data['body'][1]<=h
    assert abs(data['canvas'][2]/data['canvas'][3]-data['aspect'])<1e-4
    bs=data['buttons']
    assert all(x['rect'][0]>=0 and x['rect'][0]+x['rect'][2]<=w+.001 and x['rect'][1]+x['rect'][3]<=data['stage'][1]+.001 for x in bs)
    for i,x in enumerate(bs):
     for y in bs[i+1:]:
      a,c=x['rect'],y['rect']
      assert min(a[0]+a[2],c[0]+c[2])-max(a[0],c[0])<=.1 or min(a[1]+a[3],c[1]+c[3])-max(a[1],c[1])<=.1,(x,y)
    assert not errors,errors
    assert not external,external
    hits=page.evaluate("""() => [...document.querySelectorAll('header[aria-label] button,header[aria-label] a,header[aria-label] input,button[aria-label="Toggle theme"]')].map(e=>{let b=e.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return [e.innerText||e.getAttribute('aria-label'),e.contains(hit)]})""")
    assert all(x[1] for x in hits),hits
    data['hit_tests']=hits
    assert page.evaluate("""() => [...document.querySelectorAll('.gradual-blur-page')].every(e=>getComputedStyle(e).display==='none')""")
    data['footer_blur_hidden']=True
    if w==320:
     assert page.locator('canvas[data-screen-ready=true]').count()==1
     data['reduced_motion_ready']=True
    if w==390:
     rain=page.get_by_role('button',name=re.compile('^LLUVIA (NO|SÍ)$' if locale=='es' else '^RAIN (ON|OFF)$'))
     rain.focus();rain.press('Enter');assert rain.get_attribute('aria-pressed')=='true'
     rain.press('Space');assert rain.get_attribute('aria-pressed')=='false'
     night=page.get_by_role('button',name='NOCHE' if locale=='es' else 'NIGHT',exact=True)
     night.focus();night.press('Enter');assert night.get_attribute('aria-pressed')=='true'
     day=page.get_by_role('button',name='DÍA' if locale=='es' else 'DAY',exact=True)
     day.click();assert day.get_attribute('aria-pressed')=='true'
     page.wait_for_timeout(1000)
     page.screenshot(path=str(out/f'{locale}-controls.png'),timeout=25000)
     canvas=page.locator('canvas[data-fit-distance]');bb=canvas.bounding_box()
     page.evaluate('document.activeElement?.blur()')
     page.keyboard.press('e')
     page.wait_for_selector('canvas[data-terminal-tab=PROJECTS]',timeout=10000)
     page.wait_for_timeout(250)
     page.keyboard.press('ArrowDown')
     page.wait_for_selector('canvas[data-terminal-index="1"]',timeout=10000)
     page.keyboard.press('Enter')
     page.wait_for_selector('canvas[data-terminal-detail=true]',timeout=10000)
     page.keyboard.press('Escape')
     page.wait_for_selector('canvas[data-terminal-detail=false]',timeout=10000)
     page.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']/2)
     page.mouse.wheel(0,-500);page.wait_for_timeout(350)
     assert canvas.get_attribute('data-terminal-index')=='1'
     page.mouse.down();page.mouse.move(bb['x']+bb['width']/2+70,bb['y']+bb['height']/2+20,steps=5);page.mouse.up()
     page.wait_for_timeout(350)
     page.screenshot(path=str(out/f'{locale}-orbit.png'),timeout=25000)
     page.set_viewport_size({'width':700,'height':500});page.wait_for_timeout(1000)
     hits=page.evaluate("""() => [...document.querySelectorAll('header[aria-label] button,header[aria-label] a,header[aria-label] input,button[aria-label="Toggle theme"]')].map(e=>{let b=e.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return [e.innerText||e.getAttribute('aria-label'),e.contains(hit)]})""")
     assert all(x[1] for x in hits),hits
     data['resized_hit_tests']=hits
     page.screenshot(path=str(out/f'{locale}-resized.png'),timeout=25000)
     page.get_by_role('button',name='Recentrar dispositivo' if locale=='es' else 'Reset view',exact=True).click();page.wait_for_timeout(500)
     page.screenshot(path=str(out/f'{locale}-reset.png'),timeout=25000)
     data['keyboard_controls']='pass'
    rows.append(data)
   except Exception as e:
    print('FAIL',locale,w,repr(e),errors,failed,external,flush=True)
    try:page.screenshot(path=str(out/f'{locale}-{w}-failed.png'),timeout=5000)
    except:pass
    rows.append(dict(locale=locale,width=w,failed=True,error=repr(e),page_errors=errors,requests_failed=failed,external=external))
   finally:page.close()
 b.close()
(out/'results.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False))
assert all(not isinstance(x.get('failed'),bool) for x in rows)
