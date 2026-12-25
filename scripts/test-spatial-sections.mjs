import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const base='public/observable/spatial-sections/';
const meta=read(base+'meta.json');
const asset=readFileSync('public/observable/spatial.glb');
test('section atlas is bound to original metric GLB',()=>{
 assert.equal(createHash('sha256').update(asset).digest('hex'),meta.sourceSha256);
 assert.equal(meta.triangles,41464);assert.equal(meta.components.length,7);
 for(let i=0;i<3;i++)assert.ok(Math.abs(meta.boundsMm[1][i]-meta.boundsMm[0][i]-[140,95,80.8][i])<.001)
});
for(const [a,k] of ['x','y','z'].entries())test(k+' exact path segments and finite metric bounds',()=>{
 const rows=read(base+k+'.json'),spec=meta.axes[k],[u,v]=spec.projectedAxes;
 assert.equal(rows.length,25);assert.deepEqual(rows[12],spec.defaultSlice);
 let prev=-Infinity;
 for(const row of rows){
  assert.ok(row.positionMm>prev && row.positionMm>meta.boundsMm[0][a] && row.positionMm<meta.boundsMm[1][a]);prev=row.positionMm;
  assert.equal(row.paths.length,7);assert.equal(row.counts.length,7);
  let n=0;
  for(let j=0;j<7;j++){
   const path=row.paths[j];assert.match(path,/^(?:[ML]-?\d+\.\d+,-?\d+\.\d+)*$/);
   let last=null,count=0;
   for(const m of path.matchAll(/([ML])(-?\d+\.\d+),(-?\d+\.\d+)/g)){
    const x=Number(m[2]),y=-Number(m[3]);assert.ok(x>=meta.boundsMm[0][u]-.006&&x<=meta.boundsMm[1][u]+.006);assert.ok(y>=meta.boundsMm[0][v]-.006&&y<=meta.boundsMm[1][v]+.006);
    if(m[1]==='L'){assert.ok(last);assert.notDeepEqual(last,[x,y]);count++}last=[x,y];
   }
   assert.equal(count,row.counts[j]);assert.ok(row.lengthsMm[j]>=0);n+=count;
  }
  assert.ok(n<=row.crossingTriangles&&row.crossingTriangles<=41464);
 }
});
test('public section axis files modest and no new WebGL renderer',()=>{
 for(const k of ['x','y','z'])assert.ok(readFileSync(base+k+'.json').length<260000);
 const s=readFileSync('src/features/observable/SpatialSectionLab.tsx','utf8');
 assert.ok(s.includes('if(!enabled)return;'));assert.ok(s.includes('disabled={!ready}'));assert.ok(!s.includes('WebGLRenderer'));
});
