import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pipBoyDemandRequested,pipBoyReferenceCRT,pipBoyStaticReady,pipBoyFrameLoop} from './pipBoyFramePolicy';
import {CrtInvalidation} from './crtInvalidation';
test('demand eligibility still requires reduced-motion, completely dry, ready, cached CRT only',()=>{
 const values=[false,true];let n=0;for(const requested of values)for(const reducedMotion of values)for(const isRaining of values)for(const ready of values)for(const referenceCrt of values)for(const rainIntensity of [0,.000001,.5,1]){const p={requested,reducedMotion,isRaining,ready,referenceCrt,rainIntensity};const expected=requested&&reducedMotion&&!isRaining&&ready&&!referenceCrt&&rainIntensity===0;assert.equal(pipBoyFrameLoop(p),expected?'demand':'always');n++;}assert.equal(n,128);
 assert.equal(pipBoyReferenceCRT('?crtPass=drei'),true);assert.equal(pipBoyReferenceCRT('?crtPass=continuous'),true);assert.equal(pipBoyReferenceCRT(''),false);
});
test('no-query default eligibility, explicit alias and escape, malformed modes fail continuous',()=>{
 const cases:Array<[string,boolean]>=[
  ['',true],['?',true],['?foo=bar',true],['?crtPass=continuous',true],['?crtPass=drei',true],
  ['?renderMode=demand',true],['?renderMode=%64emand',true],['?foo=bar&renderMode=demand',true],
  ['?renderMode=continuous',false],['?renderMode=',false],['?renderMode',false],['?renderMode=unknown',false],['?renderMode=Demand',false],['?renderMode=%20demand',false],
  ['?renderMode=demand&renderMode=continuous',false],['?renderMode=continuous&renderMode=demand',false],['?renderMode=demand&renderMode=demand',false],['?renderMode=continuous&renderMode=continuous',false],['?renderMode=demand&renderMode=',false],
 ];
 for(const [query,requested] of cases){
  assert.equal(pipBoyDemandRequested(query),requested,query);
  for(const reducedMotion of [false,true])for(const isRaining of [false,true])for(const ready of [false,true])for(const rainIntensity of [0,.000001,.5,1]){
   const referenceCrt=pipBoyReferenceCRT(query),expected=requested&&reducedMotion&&!isRaining&&ready&&rainIntensity===0&&!referenceCrt;
   assert.equal(pipBoyFrameLoop({requested:pipBoyDemandRequested(query),reducedMotion,isRaining,ready,rainIntensity,referenceCrt}),expected?'demand':'always',query);
  }
 }
});
test('actual boot/resource status and direct fallback readiness gate, no timer guesses',()=>{
 const d={screenReady:'true',mojaveReady:'true',mojaveMode:'cached-3d',mojaveClouds:'volume'};assert.equal(pipBoyStaticReady(d),true);
 for(const k of ['screenReady','mojaveReady'] as const)assert.equal(pipBoyStaticReady({...d,[k]:undefined}),false);
 for(const cloud of ['loading','validated',undefined])assert.equal(pipBoyStaticReady({...d,mojaveClouds:cloud}),false);
 for(const cloud of ['fallback-original','off'])assert.equal(pipBoyStaticReady({...d,mojaveClouds:cloud}),true);
 assert.equal(pipBoyStaticReady({...d,mojaveMode:'direct',mojaveClouds:undefined}),true);assert.equal(pipBoyStaticReady({...d,mojaveMode:undefined}),false);
});
test('CRT async dirty revision wakes root exactly, active animation continues and static paint stops',()=>{
 let wakes=0;const r=new CrtInvalidation(()=>{wakes++;});assert.equal(r.snapshot(),1);r.didPaint(1);assert.equal(wakes,0);assert.equal(r.snapshot(),null);r.mark();assert.equal(wakes,1);const q=r.snapshot()!;r.didPaint(q);assert.equal(wakes,1);assert.equal(r.snapshot(),null);
 const release=r.beginAnimation();assert.equal(wakes,2);r.didPaint(r.snapshot()!);assert.equal(wakes,3);r.didPaint(r.snapshot()!);assert.equal(wakes,4);release();assert.equal(wakes,5);release();assert.equal(wakes,5);r.didPaint(r.snapshot()!);assert.equal(wakes,5);assert.equal(r.snapshot(),null);
 // A revision arriving during a render cannot be acknowledged by the old paint.
 r.mark();const old=r.snapshot()!;r.mark();r.didPaint(old);assert.equal(wakes,8);assert.notEqual(r.snapshot(),null);r.didPaint(r.snapshot()!);assert.equal(wakes,8);assert.equal(r.snapshot(),null);
});
test('actual installed renderer integration wakes async root, explicit rainy/normal paths unchanged',()=>{
 const root='src/app/[locale]/components/',read=(f:string)=>readFileSync(root+f,'utf8');
 const page=read('Scene3DFullscreen.tsx'),crt=read('3d/render/CrtRenderTexture.tsx'),scene=read('3d/scenery/MojaveScenery.tsx'),direct=read('3d/scenery/MojaveDirectScenery.tsx'),lights=read('3d/effects/DynamicLighting.tsx'),terminal=read('3d/ui/PipBoyTerminal.tsx');
 assert.match(page,/if\(context\?\.isContextLost\(\)\)return;setStaticReady/);assert.match(page,/surface.addEventListener\('webglcontextrestored',sync\)/);assert.match(page,/surface.removeEventListener\('webglcontextrestored',sync\)/);
 assert.match(page,/frameloop=\{frameloop\}/);assert.match(page,/attributeFilter:\['data-screen-ready','data-mojave-ready','data-mojave-mode','data-mojave-clouds'\]/);assert.match(crt,/new CrtInvalidation\(invalidate\)/);assert.match(scene,/mapsReady.current=true;data.revision.invalidate\(\);invalidate\(\)/);assert.match(scene,/cloudReady.current=true;data.revision.invalidate\(\);invalidate\(\)/);assert.match(direct,/mapsReady.current=true;last.current='';invalidate\(\)/);assert.match(lights,/pendingShadow.current = 2; invalidate\(\)/);assert.match(lights,/pendingShadow.current--;if\(pendingShadow.current>0\)invalidate\(\)/);assert.match(terminal,/screenFocused,reducedMotion\]\);/);
});
