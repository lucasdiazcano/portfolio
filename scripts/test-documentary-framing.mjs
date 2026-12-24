import {test} from 'node:test';
import assert from 'node:assert/strict';
import {frameCrop,areaKept,STILL,RATIOS} from '../src/app/[locale]/components/demos/documentaryFraming.ts';
test('crop is the largest exact integer aspect ratio in this source',()=>{
 assert.deepEqual(frameCrop('9:16',480,270),{x:332,y:6,width:297,height:528});
 assert.deepEqual(frameCrop('16:9',0,0),{x:0,y:0,width:960,height:540});
 assert.deepEqual(frameCrop('4:5',480,270),{x:264,y:0,width:432,height:540});
 assert.equal(areaKept(frameCrop('16:9',500,700)),100);
 for(const ratio of Object.keys(RATIOS)){
  const [rw,rh]=RATIOS[ratio], c=frameCrop(ratio,0,0);
  assert.equal(c.width*rh,c.height*rw);
  assert.ok(c.width+rw>STILL.width||c.height+rh>STILL.height);
 }
});
test('bounds and area are invariant under pan',()=>{
 for(const ratio of Object.keys(RATIOS))for(const x of [-20,0,128.9,480,959,1030])for(const y of [-20,0,270,539,900]){
  const c=frameCrop(ratio,x,y);
  assert.ok([c.x,c.y,c.width,c.height].every(Number.isInteger));
  assert.ok(c.x>=0&&c.y>=0&&c.x+c.width<=STILL.width&&c.y+c.height<=STILL.height);
  assert.equal(areaKept(c),areaKept(frameCrop(ratio,480,270)));
 }
 assert.throws(()=>frameCrop('9:16',NaN,0));assert.throws(()=>frameCrop('no',0,0));
});
