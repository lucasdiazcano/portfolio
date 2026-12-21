import assert from 'node:assert/strict';
import { Mesh, type BufferGeometry } from 'three';
import { optical } from '../../../src/features/observable/prisma/optical';
import { parametric } from '../../../src/features/observable/prisma/parametric';
import { topology } from '../../../src/features/observable/prisma/topological';
import { fluid } from '../../../src/features/observable/prisma/fluid';
import { architectural } from '../../../src/features/observable/prisma/architectural';
import { createPhaseMaterial, PHASE_MATERIAL_NAMES, releasePhaseMaterial } from '../../../src/features/observable/prisma/materials';
import { createPrisma } from '../../../src/features/observable/prisma/createPrisma';
import { PHASE_NAMES, PHASE_STEP, PHASE_HOLD, docking, phaseAt } from '../../../src/features/observable/prisma/presets';

function validate(g:BufferGeometry){
  const positions=g.getAttribute('position');
  const normals=g.getAttribute('normal');
  assert.equal(positions.count,normals.count);
  const seam=new Map<string,number>();
  const welded=Array.from({length:positions.count},(_,i)=>{
    const tuple=[positions.getX(i),positions.getY(i),positions.getZ(i)];
    const normal=[normals.getX(i),normals.getY(i),normals.getZ(i)];
    assert.ok(tuple.every(Number.isFinite)&&normal.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...normal)-1)<.01);
    const key=tuple.map(x=>Math.round(x*1000000)).join(',');
    if(!seam.has(key))seam.set(key,seam.size);
    return seam.get(key)!;
  });
  const indices=g.index;
  const count=indices?.count??positions.count;
  const v=(i:number)=>[positions.getX(i),positions.getY(i),positions.getZ(i)];
  const edges=new Map<string,number>();
  const indexedEdges=new Map<string,number>();
  let volume=0;
  for(let i=0;i<count;i+=3){
    const ids=[0,1,2].map(j=>indices?indices.getX(i+j):i+j);
    const [p,q,r]=ids.map(v);
    const u=q.map((x,j)=>x-p[j]), w=r.map((x,j)=>x-p[j]);
    const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
    assert.ok(Math.hypot(...n)>1e-11,'no degenerate face');
    volume+=p.reduce((a,x,j)=>a+x*n[j],0)/6;
    for(let k=0;k<3;k++){
      const a=welded[ids[k]],b=welded[ids[(k+1)%3]];
      const key=a<b?`${a}/${b}`:`${b}/${a}`;
      edges.set(key,(edges.get(key)??0)+1);
      const m=ids[k],n=ids[(k+1)%3],raw=m<n?`${m}/${n}`:`${n}/${m}`;
      indexedEdges.set(raw,(indexedEdges.get(raw)??0)+1);
    }
  }
  assert.ok(volume>0,'outward winding');
  assert.ok([...edges.values()].every(n=>n===2)||[...indexedEdges.values()].every(n=>n===2),'closed edge neighborhoods');
  return count/3;
}
assert.equal(PHASE_NAMES.length,20);
assert.equal(new Set(PHASE_MATERIAL_NAMES).size,20);
for(let i=0;i<20;i++){
  const base=i*PHASE_STEP;
  assert.deepEqual(phaseAt(base+.5),{i,next:(i+1)%20,p:0});
  assert.ok(Math.abs(phaseAt(base+PHASE_HOLD+(PHASE_STEP-PHASE_HOLD)*.5).p-.5)<1e-9);
  for(let j=0;j<12;j++){
    assert.deepEqual(docking(0,j,12),{old:1,fresh:0});
    assert.deepEqual(docking(1,j,12),{old:0,fresh:1});
    for(let k=0;k<=100;k++){const d=docking(k/100,j,12);assert.ok(!(d.old>.035&&d.fresh>.035));}
  }
  for(const role of [0,1,2,3])for(const t of [true,false]){
    const m=createPhaseMaterial(i,role,t);
    assert.equal(m.opacity,1);
    assert.equal(m.transmission>0,role===0&&i<4&&t);
    releasePhaseMaterial(m);
  }
}
for(const q of [0,1] as const){
  const engine=createPrisma({quality:q});
  let max=0,min=Infinity;
  for(let i=0;i<20;i++){
    const generate=[optical,parametric,topology,fluid,architectural][Math.floor(i/4)];
    const a=generate(i,q),b=generate(i,q);
    assert.ok(a.length>0);
    const n=a.reduce((t,g,j)=>{
      assert.deepEqual(g.getAttribute('position').array,b[j].getAttribute('position').array);
      try {return t+validate(g);} catch (error) {throw new Error(`Quality ${q}, state ${i}, part ${j}`,{cause:error});}
    },0);
    min=Math.min(min,n);max=Math.max(max,n);
    for(const g of [...a,...b])g.dispose();
    for(const p of [0,.25,.5,.75,1]){
      engine.inspect(i,p);
      assert.ok(engine.metrics().cached<=3);
      assert.ok(engine.metrics().triangles<=(q?80000:25000));
      assert.ok(engine.root.children.some(o=>o instanceof Mesh&&o.visible),'permanent spindle');
    }
  }
  engine.dispose();
  console.log(q?'desktop':'mobile',min,max,'authored state geometry triangles, stable across deterministic reruns');
}
