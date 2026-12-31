import test from 'node:test';
import assert from 'node:assert/strict';
import {buildHistoricLamp,LAMP_HEIGHT,LAMP_FOOT_RADIUS,type LampMesh} from './historicLampGeometry';
import {STREET_LAMPS,OBSTACLES,canWalk} from './world';
const at=(a:Float32Array,i:number)=>[a[i*3],a[i*3+1],a[i*3+2]];
const sub=(a:number[],b:number[])=>a.map((x,i)=>x-b[i]);
const dot=(a:number[],b:number[])=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a:number[],b:number[])=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function meshAudit(m:LampMesh){
 assert.ok(m.positions.every(Number.isFinite));assert.ok(m.normals.every(Number.isFinite));assert.ok(m.indices.every(i=>i<m.positions.length/3));
 for(let j=0;j<m.indices.length;j+=3){const [a,b,c]=Array.from(m.indices.slice(j,j+3)),n=cross(sub(at(m.positions,b),at(m.positions,a)),sub(at(m.positions,c),at(m.positions,a)));
  assert.ok(Math.hypot(...n)>1e-9,'degenerate triangle');assert.ok(dot(n,at(m.normals,a))>0,'winding inversion');
 }
}
test('historic metal and opal geometry finite positive winding, metric baseline envelope and shared instancing budget',()=>{
 const m=buildHistoricLamp();assert.deepEqual(m,buildHistoricLamp());
 assert.ok(Math.abs(LAMP_HEIGHT-4.56)<1e-9);assert.ok(LAMP_FOOT_RADIUS<=.25);
 let ymin=Infinity,ymax=-Infinity,rmax=0;
 for(const g of [m.metal,m.glass]){
  meshAudit(g);
  for(let i=0;i<g.positions.length/3;i++){const [x,y,z]=at(g.positions,i),r=Math.hypot(x,z);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);rmax=Math.max(rmax,r);
   assert.ok(r<=.325+1e-6);if(y<3.70)assert.ok(r<=.25+1e-6);}
 }
 assert.ok(Math.abs(ymin)<1e-6&&Math.abs(ymax-4.56)<1e-6&&Math.abs(rmax-.325)<1e-6);
 assert.ok((m.metal.indices.length+m.glass.indices.length)/3<=400);
});
test('eight tapering actual opal side panes, radial normals, fixed bottom/top radii and glass behind rim',()=>{
 const m=buildHistoricLamp(),g=m.glass;
 assert.equal(g.indices.length/3,16);assert.equal(g.positions.length/3,32);
 for(let i=0;i<g.positions.length/3;i++){
  const [x,y,z]=at(g.positions,i),n=at(g.normals,i);assert.ok(dot([x,0,z],n)>0);
  assert.ok(Math.abs(y-3.85)<1e-6||Math.abs(y-4.28)<1e-6);
  assert.ok(Math.abs(Math.hypot(x,z)-(y<4?.187:.255))<1e-6);
 }
});
test('six original lamp centers and 0.5m collider footprints are unchanged, shaft/base fit collision clearance',()=>{
 assert.deepEqual(STREET_LAMPS,[[-7,12],[7,12],[-8.3,-3],[8.3,-3],[-7,20],[7,20]]);
 for(const [x,z] of STREET_LAMPS){
  assert.ok(OBSTACLES.some(o=>o.x===x&&o.z===z&&o.width===.5&&o.depth===.5));
  assert.equal(canWalk(x,z),false);assert.ok(LAMP_FOOT_RADIUS<.25);
 }
});
