import assert from 'node:assert/strict';
import {MATTER_DURATION,matterAt,seededMatter} from '../../../src/features/observable/matter/cycle';
const film=matterAt(.5),tear=matterAt(3.2),drops=matterAt(4.7),cloud=matterAt(8.9),arc=matterAt(11.9);
assert.deepEqual(film,{t:.5,film:1,tear:0,drops:0,granulize:0,cloud:0,charge:0});
assert.ok(tear.tear>.45&&tear.tear<.85&&tear.film>.98);
assert.deepEqual([drops.film,drops.tear,drops.drops,drops.cloud],[0,1,1,0]);
assert.ok(cloud.cloud>.98&&cloud.granulize>.98&&cloud.charge===0);
assert.ok(arc.cloud>.98&&arc.charge>.98&&arc.film===0);
const hold=(t:number)=>{const v=matterAt(t);return [v.film,v.tear,v.drops,v.granulize,v.cloud,v.charge]};
for(let i=0;i<=1580;i++){
 const t=i/100,a=hold(t),b=hold(t+MATTER_DURATION);
 assert.ok(a.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 assert.ok(a.every((x,k)=>Math.abs(x-b[k])<1e-10));
 assert.ok(Math.max(a[0]*(1-a[1]),a[2],a[4],a[5])>.12,'No blank phase');
}
const r=seededMatter(96),q=seededMatter(96);
for(let i=0;i<512;i++)assert.equal(r(),q());
console.log('Four stage witnesses, 1,581 continuous/periodic cues, seeded particles reproducible');
