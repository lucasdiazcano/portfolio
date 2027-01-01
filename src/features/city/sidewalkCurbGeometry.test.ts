import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeSidewalkCurbGeometry,sidewalkCenter,originalSidewalkUV,curbUV,CURB_TINT,CURB_WIDTH,type CurbMesh} from './sidewalkCurbGeometry';
import {applyMetricGroundUV} from './groundRender';
import {sampleGround} from './surfaceMaterials';
import {groundHeight,canWalk} from './world';
type V=readonly[number,number,number];
const near=(a:number,b:number,tol=2e-5)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const vec=(a:Float32Array,i:number):V=>[a[3*i],a[3*i+1],a[3*i+2]];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const key=(v:V)=>v.map(x=>Math.round(x*1e5)).join(',');
const sides=[-1,1] as const;
function intersections(m:CurbMesh,origin:V,d:V){
 const hits:number[]=[];
 for(let i=0;i<m.indices.length;i+=3){
  const a=vec(m.positions,m.indices[i]),b=vec(m.positions,m.indices[i+1]),c=vec(m.positions,m.indices[i+2]),e=sub(b,a),f=sub(c,a),h=cross(d,f),det=dot(e,h);
  if(Math.abs(det)<1e-10)continue;
  const inv=1/det,t=sub(origin,a),u=dot(t,h)*inv,v=dot(d,cross(t,e))*inv;
  if(u<0||v<0||u+v>1)continue;
  const r=dot(f,cross(t,e))*inv;if(r>=0)hits.push(r);
 }
 return hits.sort((a,b)=>a-b);
}
test('both actual curb sidewalk meshes are closed conforming exact original box boundaries with only 16 added triangles total',()=>{
 for(const side of sides){
  const m=makeSidewalkCurbGeometry(side);assert.deepEqual(m,makeSidewalkCurbGeometry(side));assert.equal(m.triangles,20);
  const edges=new Map<string,{n:number;dir:number}>(),triangles=new Set<string>();let volume=0,area=0;
  for(let i=0;i<m.indices.length;i+=3){
   const [a,b,c]=[0,1,2].map(j=>vec(m.positions,m.indices[i+j])),n=vec(m.normals,m.indices[i]),cr=cross(sub(b,a),sub(c,a)),length=Math.hypot(...cr);
   assert.ok(length>1e-8);near(dot(cr,n)/length,1);near(Math.hypot(...n),1);
   const keys=[a,b,c].map(key),t=[...keys].sort().join('|');assert.ok(!triangles.has(t));triangles.add(t);
   for(let j=0;j<3;j++){const l=keys[j],r=keys[(j+1)%3],k=l<r?`${l}|${r}`:`${r}|${l}`,v=edges.get(k)??{n:0,dir:0};v.n++;v.dir+=l<r?1:-1;edges.set(k,v);}
   volume+=dot(a,cross(b,c))/6;area+=length/2;
  }
  for(const [k,e] of edges)assert.deepEqual(e,{n:2,dir:0},`nonconforming edge ${k}`);
  near(volume,14*.3*70,.001);near(area,2*(14*.3+14*70+.3*70),.001);
  const axes=[0,1,2].map(j=>[...m.positions].filter((_,i)=>i%3===j));
  for(const [j,[lo,hi]] of [[-7,7],[-.15,.15],[-35,35]].entries()){near(Math.min(...axes[j]),lo);near(Math.max(...axes[j]),hi);}
 }
});
test('exact original white box UV on all non-curb faces, continuous right-handed metre-scale rim UV',()=>{
 for(const side of sides){
  const m=makeSidewalkCurbGeometry(side),inner=-side*7,center=sidewalkCenter(side);
  const old=applyMetricGroundUV(new THREE.BoxGeometry(14,.3,70),[14,.3,70],center,4),a=old.attributes.position,n=old.attributes.normal,u=old.attributes.uv;
  for(let i=0;i<a.count;i++){const p=a.array.slice(i*3,i*3+3) as Float32Array,nv=n.array.slice(i*3,i*3+3) as Float32Array,q=originalSidewalkUV(vec(p,0),vec(nv,0),side);near(q[0],u.getX(i));near(q[1],u.getY(i));}
  old.dispose();
  let capArea=0,riserArea=0;
  for(let i=0;i<m.indices.length;i+=3){
   const ids=[...m.indices.slice(i,i+3)],pts=ids.map(j=>vec(m.positions,j)),no=vec(m.normals,ids[0]),c=vec(m.colors,ids[0]),colored=c[0]<.99;
   assert.ok(ids.every(j=>vec(m.colors,j).every((x,k)=>x===c[k])));
   const uv=ids.map(j=>[m.uv[2*j],m.uv[2*j+1]]),du=uv[1][0]-uv[0][0],dv=uv[1][1]-uv[0][1],eu=uv[2][0]-uv[0][0],ev=uv[2][1]-uv[0][1],cr=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));
   near(Math.hypot(du,dv)*4,Math.hypot(...sub(pts[1],pts[0])));near(Math.hypot(eu,ev)*4,Math.hypot(...sub(pts[2],pts[0])));near((du*ev-dv*eu)*16,dot(cr,no),.001);assert.ok(du*ev-dv*eu>0);
   for(let j=0;j<3;j++){let q;if(!colored){assert.deepEqual(c,[1,1,1]);q=originalSidewalkUV(pts[j],no,side);}else{
    CURB_TINT.forEach((v,k)=>near(c[k],v));if(no[1]>.5){assert.ok(Math.abs(pts[j][0]-inner)<=CURB_WIDTH+2e-6);near(pts[j][1],.15);q=curbUV(pts[j],side,'cap');}
    else{near(no[0],-side);near(pts[j][0],inner);assert.ok(pts[j][1]>=0&&pts[j][1]<=.150001);q=curbUV(pts[j],side,'riser');}
   }near(uv[j][0],q[0]);near(uv[j][1],q[1]);}
   if(colored){if(no[1]>.5)capArea+=Math.hypot(...cr)/2;else riserArea+=Math.hypot(...cr)/2;}
  }
  near(capArea,.18*70,.001);near(riserArea,.15*70,.001);
  for(const z of [-35,-.37,7.5,35])assert.deepEqual(curbUV([inner,.15,z],side,'cap'),curbUV([inner,.15,z],side,'riser'));
 }
});
test('real curb contact top remains exact and texture transverse joints align across cap/riser without longitudinal grout',()=>{
 for(const side of sides){
  const m=makeSidewalkCurbGeometry(side),inner=-side*7;
  for(const d of [.007,.072,.174,.223,1.318,7.1,13.992])for(const z of [-34.73,-12.53,3.128,24.79,34.78]){
   const hits=intersections(m,[inner+side*d,.5,z],[0,-1,0]);assert.equal(hits.length,2);near(hits[0],.35);near(hits[1],.65);
  }
  for(const row of [-3,-2,0,1,6,7]){
   const z=5-row-.5,edge=inner;
   for(const d of [0,.045,.09,.135,.18]){
    const cap=curbUV([edge+side*d,.15,z],side,'cap');assert.ok(sampleGround('concrete',...cap).heightM>-.001,'longitudinal cap grout');
   }
   for(const y of [0,.0375,.075,.1125,.15]){
    const fascia=curbUV([edge,y,z],side,'riser');assert.ok(sampleGround('concrete',...fascia).heightM>-.001,'longitudinal riser grout');
   }
   const jointZ=5-row,cap=curbUV([edge+side*.09,.15,jointZ],side,'cap'),fascia=curbUV([edge,.075,jointZ],side,'riser');
   near(cap[1],fascia[1]);near(sampleGround('concrete',...cap).heightM,-.0045);near(sampleGround('concrete',...fascia).heightM,-.0045);
  }
  // Actual world contact & unchanged marking separation.
  near(groundHeight(side*8.8,15),-.02);near(groundHeight(side*9.2,15),.13);near(9-(8.8+.08/2),.16);
  assert.equal(canWalk(side*8.8,15),true);assert.equal(canWalk(side*9.2,15),true);
 }
});
