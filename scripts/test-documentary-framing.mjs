import {test} from 'node:test';
import assert from 'node:assert/strict';
import {frameCrop,areaKept,STILL,RATIOS,SUBJECTS,regionCoverage,meanCoverage,bestSubjectCrop,fullFramePlacement} from '../src/app/[locale]/components/demos/documentaryFraming.ts';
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

test('annotated regions are nonempty, integer, within the actual reference dimensions',()=>{
 assert.equal(Object.keys(SUBJECTS).length,8);
 for(const rs of Object.values(SUBJECTS)){
  assert.ok(rs.length>=2);assert.equal(new Set(rs.map(r=>r.id)).size,rs.length);
  for(const r of rs){assert.ok([r.x,r.y,r.width,r.height].every(Number.isInteger));assert.ok(r.width>0&&r.height>0&&r.x>=0&&r.y>=0&&r.x+r.width<=960&&r.y+r.height<=540);assert.equal(regionCoverage({x:0,y:0,width:960,height:540},r),1);}
 }
});
test('breakpoint optimizer matches exhaustive integer origins for every subject set and aspect ratio',()=>{
 for(const ratio of Object.keys(RATIOS))for(const [id,rs] of Object.entries(SUBJECTS)){
  const candidate=bestSubjectCrop(ratio,rs);const center=frameCrop(ratio,480,270);let optimum=0;
  for(let x=0;x<=STILL.width-center.width;x++)for(let y=0;y<=STILL.height-center.height;y++)optimum=Math.max(optimum,meanCoverage({...center,x,y},rs));
  assert.ok(Math.abs(meanCoverage(candidate,rs)-optimum)<1e-10,`${id} ${ratio}`);
  assert.ok(candidate.x>=0&&candidate.y>=0&&candidate.x+candidate.width<=960&&candidate.y+candidate.height<=540);
  assert.ok(meanCoverage(candidate,rs)>=meanCoverage(center,rs));
 }
 assert.ok(meanCoverage(bestSubjectCrop('9:16',SUBJECTS.matter),SUBJECTS.matter)<1);
});
test('full frame fit never clips source; integer rounding preserves scale to within one pixel',()=>{
 for(const ratio of Object.keys(RATIOS)){
  const out=frameCrop(ratio,480,270);const place=fullFramePlacement(out);
  assert.ok(place.x>=0&&place.y>=0&&place.x+place.width<=out.width&&place.y+place.height<=out.height);
  assert.ok(Math.abs(place.width*540/960-place.height)<=1);
  assert.ok(Math.abs(out.width-place.width-2*place.x)<=1&&Math.abs(out.height-place.height-2*place.y)<=1);
 }
 assert.deepEqual(fullFramePlacement(frameCrop('9:16',480,270)),{x:0,y:180,width:297,height:167});
});
