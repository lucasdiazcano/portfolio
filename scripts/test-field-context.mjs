import assert from 'node:assert/strict';
import {test} from 'node:test';
import {acquireFieldContext,fieldContextAttributes,releaseFieldContext} from '../src/features/observable/fieldContext.ts';
import {readGraphicsAvailability,serverGraphicsAvailability,subscribeGraphicsAvailability,reportGraphicsAvailability} from '../src/features/observable/graphicsAvailability.ts';
test('same actual canvas context acquired once, with exact prior Three r182 settings',()=>{
 for(const width of [320,679,680,1280]){
  let calls=0;const context={};const canvas={getContext(type,attrs){calls++;assert.equal(type,'webgl2');assert.deepEqual(attrs,{alpha:true,depth:true,stencil:false,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:width<680?'low-power':'high-performance',failIfMajorPerformanceCaveat:false});assert.equal(this,canvas);return context;}};
  assert.equal(acquireFieldContext(canvas,width),context);assert.equal(calls,1);
 }
 let calls=0;assert.equal(acquireFieldContext({getContext(){calls++;return null}},390),null);assert.equal(calls,1);
 assert.equal(acquireFieldContext({getContext(){throw new Error('blocked')}},1280),null);
 assert.equal(fieldContextAttributes(680).powerPreference,'high-performance');
});
test('only orphan preflight context release; lost or unavailable extension safe',()=>{
 let count=0;const ctx={isContextLost:()=>false,getExtension(name){assert.equal(name,'WEBGL_lose_context');return {loseContext(){count++}}}};
 releaseFieldContext(ctx);assert.equal(count,1);
 releaseFieldContext({isContextLost:()=>true,getExtension(){throw Error('must not called')}});
 releaseFieldContext({isContextLost:()=>false,getExtension:()=>null});
 releaseFieldContext({isContextLost(){throw Error('context gone')}});
 assert.equal(count,1);
});
test('runtime capability is separate from persistent preference and reports actual lifecycle',()=>{
 assert.equal(readGraphicsAvailability(),'idle');assert.equal(serverGraphicsAvailability(),'idle');
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('capability must not touch preferences')}});
 const observed=[],stop=subscribeGraphicsAvailability(()=>observed.push(readGraphicsAvailability()));
 try{
  for(const s of ['starting','available','recovering','available','idle','unavailable','unavailable'])reportGraphicsAvailability(s);
  assert.deepEqual(observed,['starting','available','recovering','available','idle','unavailable']);
  assert.equal(serverGraphicsAvailability(),'idle');
  stop();reportGraphicsAvailability('idle');assert.equal(observed.length,6);
 }finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;}
});
