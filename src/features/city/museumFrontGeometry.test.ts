import test from 'node:test';
import assert from 'node:assert/strict';
import {canWalk,groundHeight,MUSEUM_WALLS} from './world';
import {isMuseumFrontWall,makeMuseumFrontGeometry,type FrontMesh,type FrontFinish} from './museumFrontGeometry';
type V=readonly[number,number,number];
const vec=(a:Float32Array,i:number):V=>[a[3*i],a[3*i+1],a[3*i+2]];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const near=(a:number,b:number,tol=3e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const data=makeMuseumFrontGeometry(MUSEUM_WALLS),finishes=Object.keys(data) as FrontFinish[];
const tri=(m:FrontMesh,i:number)=>Array.from(m.indices.slice(i,i+3),j=>vec(m.positions,j)) as [V,V,V];
const key=(v:V)=>v.map(x=>Math.round(x*1e5)).join(',');
function hits(origin:V,direction:V){
 const result:{t:number;finish:FrontFinish}[]=[];
 for(const finish of finishes){const m=data[finish];for(let i=0;i<m.indices.length;i+=3){
  const [a,b,c]=tri(m,i),e=sub(b,a),f=sub(c,a),p=cross(direction,f),det=dot(e,p);
  if(Math.abs(det)<1e-12)continue;
  const inv=1/det,q=sub(origin,a),u=dot(q,p)*inv,v=dot(direction,cross(q,e))*inv;
  if(u<0||v<0||u+v>1)continue;
  const t=dot(f,cross(q,e))*inv;if(t>=0)result.push({t,finish});
 }}
 return result.sort((a,b)=>a.t-b.t);
}
test('exact deterministic front wall union has no hidden faces, duplicate triangles, unmatched edges or incorrect normals',()=>{
 const edges=new Map<string,{count:number;direction:number}>(),triangles=new Set<string>();let volume=0,area=0;
 for(const finish of finishes){const m=data[finish];
  assert.equal(m.positions.length,m.normals.length);assert.equal(m.uv.length,m.positions.length/3*2);assert.equal(m.indices.length,m.triangles*3);
  for(let i=0;i<m.indices.length;i+=3){
   const [a,b,c]=tri(m,i),normal=vec(m.normals,m.indices[i]),n=cross(sub(b,a),sub(c,a)),length=Math.hypot(...n);
   assert.ok(length>1e-8);near(dot(n,normal)/length,1);near(Math.hypot(...normal),1);
   const ids=[a,b,c].map(key),tk=[...ids].sort().join('|');assert.ok(!triangles.has(tk),'duplicate triangle');triangles.add(tk);
   for(let j=0;j<3;j++){const l=ids[j],r=ids[(j+1)%3],k=l<r?`${l}|${r}`:`${r}|${l}`,v=edges.get(k)??{count:0,direction:0};v.count++;v.direction+=l<r?1:-1;edges.set(k,v);}
   volume+=dot(a,cross(b,c))/6;area+=length/2;
  }
 }
 for(const [k,e] of edges)assert.deepEqual(e,{count:2,direction:0},`nonconforming boundary ${k}`);
 // Two exact boxes and rear extensions. Difference vs former duplicate interiors is intentional.
 near(volume,2*7.5*(5*.5+4.5*.02),1e-4);
 // Union area = front/rear 2wh + top/bottom 2wd + side 2hd, plus 20mm cladding.
 near(area,2*(2*7.5*5+2*7.5*.5+2*5*.5+2*7.5*.02+2*4.5*.02),2e-4);
 assert.deepEqual(makeMuseumFrontGeometry(MUSEUM_WALLS),data);
});
test('front brick surface exact old extent and original plane UV, no plaster behind or in front on same plane',()=>{
 const b=data.brick;assert.equal(b.triangles,4);let area=0;
 for(let i=0;i<b.positions.length/3;i++){
  const [x,y,z]=vec(b.positions,i),wallX=Math.sign(x)*5.8;near(z,-7.75);
  near(b.uv[2*i],(x-(wallX-3.15))/6.3);near(b.uv[2*i+1],(y-.25)/4.1);
  assert.deepEqual(vec(b.normals,i),[0,0,1]);
 }
 for(let i=0;i<b.indices.length;i+=3){const [a,c,d]=tri(b,i);area+=Math.hypot(...cross(sub(c,a),sub(d,a)))/2;}
 near(area,2*6.3*4.1,1e-4);
 for(const sign of [-1,1])for(let ix=0;ix<19;ix++)for(let iy=0;iy<13;iy++){
  const x=sign*5.8-3.75+(ix+.287)*7.5/19,y=(iy+.371)*5/13,inside=Math.abs(x-sign*5.8)<3.15&&y>.25&&y<4.35;
  const intersections=hits([x,y,-7],[0,0,-1]);assert.equal(intersections.length,2, 'opaque union must have exactly entrance and exit');
  near(intersections[0].t,.75);assert.equal(intersections[0].finish,inside?'brick':'plaster');
  near(intersections[1].t,y<4.5?1.27:1.25);assert.equal(intersections[1].finish,y<4.5?'stone':'plaster');
 }
});
test('old rear stone visual boundary, step and side silhouette preserve exact visible envelope',()=>{
 for(const sign of [-1,1]){
  for(const y of [.173,1.113,2.713,4.413,4.731]){
   const h=hits([sign*5.8+.271,y,-9],[0,0,1]);assert.equal(h.length,2);near(h[0].t,y<4.5?.73:.75);assert.equal(h[0].finish,y<4.5?'stone':'plaster');near(h[1].t,1.25);
  }
  for(const z of [-8.259,-8.193,-7.821])for(const y of [.197,1.881,4.425,4.737]){
   const x=sign*5.8-4.1,h=hits([x,y,z],[1,0,0]).filter(q=>q.t<8);
   if(z<-8.25&&y>4.5){assert.equal(h.length,0);continue;}
   assert.equal(h.length,2);near(h[0].t,.35);near(h[1].t,7.85);assert.equal(h[0].finish,z<-8.25?'stone':'plaster');
  }
  const cap=hits([sign*5.8+.283,5.5,-8.259],[0,-1,0]);assert.equal(cap.length,2);near(cap[0].t,1);assert.equal(cap[0].finish,'stone');near(cap[1].t,5.5);
 }
 const walls=MUSEUM_WALLS.filter(isMuseumFrontWall);assert.equal(walls.length,2);
 assert.deepEqual(walls,[{x:-5.8,z:-8,width:7.5,depth:.5},{x:5.8,z:-8,width:7.5,depth:.5}]);
 assert.equal(canWalk(0,-8),true);assert.equal(canWalk(-5.8,-8),false);assert.equal(canWalk(5.8,-8),false);
 assert.equal(groundHeight(0,-8),.09);
});
