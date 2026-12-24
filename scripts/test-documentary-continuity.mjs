import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {test} from 'node:test';
const data=JSON.parse(readFileSync(new URL('../src/app/[locale]/components/demos/continuityEvidence.json',import.meta.url)));
const source=JSON.parse(readFileSync(new URL('../media/perception/manifest.json',import.meta.url)));
test('continuity evidence is bound to the exact public film, decoded adjacent 24fps samples',()=>{
 assert.equal(data.filmSha256,source.sha256);assert.equal(data.fps,24);
 assert.deepEqual([data.width,data.height],[640,360]);assert.deepEqual([data.displayWidth,data.displayHeight],[1280,720]);
 assert.equal(data.pairs.length,3);
 for(const p of data.pairs){assert.equal(p.frame,p.seconds*24);assert.ok(p.mean>=0&&p.mean<=255);assert.ok(p.changed>=0&&p.changed<=100);}
});
test('fixture distinguishes selected cut, motion and held-image cases without classifier',()=>{
 const [cut,motion,hold]=data.pairs;
 assert.equal(cut.id,'cut'); assert.ok(cut.mean>50&&cut.changed>50);
 assert.equal(motion.id,'motion'); assert.ok(motion.mean>0&&motion.mean<3&&motion.changed<1);
 assert.equal(hold.id,'hold'); assert.equal(hold.mean,0);assert.equal(hold.changed,0);
});
test('all nine stills are deployable WebPs under tight budget',()=>{
 let total=0;
 for(const p of data.pairs)for(const tag of ['before','after','difference']){
  const u=new URL('../public/observable/continuity/'+p.id+'-'+tag+'.webp',import.meta.url);
  assert.equal(readFileSync(u).subarray(8,12).toString(),'WEBP');total+=statSync(u).size;
 }
 assert.ok(total<1000000,total);
});
