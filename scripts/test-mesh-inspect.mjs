import {test} from 'node:test';
import assert from 'node:assert/strict';
import {INSPECT_WIDTH,INSPECT_HEIGHT,INSPECT_SIZES,INSPECT_PRESETS,inspectCrop,inspectPercent,inspectDelta} from '../src/features/observable/meshInspect.ts';
test('centered and clamped integer crop never leaves the native witness',()=>{
 for(const size of INSPECT_SIZES){
  assert.deepEqual(inspectCrop({x:280,y:235},size),{x:280-size/2,y:235-size/2,size});
  assert.deepEqual(inspectCrop({x:0,y:0},size),{x:0,y:0,size});
  assert.deepEqual(inspectCrop({x:INSPECT_WIDTH,y:INSPECT_HEIGHT},size),{x:INSPECT_WIDTH-size,y:INSPECT_HEIGHT-size,size});
  for(const p of INSPECT_PRESETS){const r=inspectCrop(p,size);assert.ok(r.x>=0&&r.y>=0&&r.x+size<=560&&r.y+size<=470);assert.ok(p.x>=r.x&&p.x<=r.x+size&&p.y>=r.y&&p.y<=r.y+size)}
 }
 assert.throws(()=>inspectCrop({x:NaN,y:0},80),RangeError);
});
test('CSS crop maps equal native source rectangle for both witnesses',()=>{
 for(const size of INSPECT_SIZES){
  const r=inspectCrop({x:500,y:292},size);const s=inspectPercent(r);
  assert.ok(Math.abs(-s.left/s.width-r.x/560)<1e-12);assert.ok(Math.abs(-s.top/s.height-r.y/470)<1e-12);
  assert.ok(Math.abs(100/s.width-size/560)<1e-12);assert.ok(Math.abs(100/s.height-size/470)<1e-12);
 }
});
test('local delta measures only exact pixels inside crop, inclusive threshold',()=>{
 const a=new Uint8ClampedArray(560*470*4),b=new Uint8ClampedArray(a.length);
 for(let i=3;i<a.length;i+=4)a[i]=b[i]=255;
 const r=inspectCrop({x:200,y:200},80);
 b[4*(r.y*560+r.x)]=24;
 b[4*((r.y+79)*560+r.x+79)+2]=255;
 b[4*(r.y*560+r.x-1)]=255;
 b[4*(r.y*560+r.x+1)]=23;
 assert.deepEqual(inspectDelta(a,b,r),{count:2,total:6400});
 assert.throws(()=>inspectDelta(a,b,{...r,x:-1}),RangeError);
 b[4*(r.y*560+r.x)+3]=0;assert.throws(()=>inspectDelta(a,b,r),RangeError);
});
