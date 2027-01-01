import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {BufferGeometry,Vector3,Raycaster,Mesh,MeshBasicMaterial,DoubleSide} from 'three';
import {authoredRoadEdge,makeDistressedRoad,roadDistressEnabled} from './mojaveRoadDistress';
import {makeMojaveGeometry,ROAD_ROWS,sampleTerrainSurface,roadCenter} from './mojaveGeometry';
import {createMojaveMaterials} from './mojaveMaterials';
const bounds=(g:BufferGeometry)=>{const h=createHash('sha256');for(const a of Object.values(g.attributes))h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));if(g.index)h.update(Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength));return h.digest('hex');};
test('authored actual edge widths and plausible localized erosion',()=>{
 let min=Infinity,max=-Infinity;
 for(let i=0;i<=3500;i++){const d=2.8+i*.01;for(const side of [-1,1] as const){const v=authoredRoadEdge(d,side);assert.ok(v>=2.70&&v<=3.13);min=Math.min(min,v);max=Math.max(max,v);}}
 assert.ok(min<2.75&&max>3.10);assert.notEqual(authoredRoadEdge(11,-1),authoredRoadEdge(11,1));assert.equal(roadDistressEnabled(''),true);assert.equal(roadDistressEnabled('?mojaveRoad=distress'),true);assert.equal(roadDistressEnabled('?mojaveRoad=original'),false);
});
test('clip exact original geometry, deterministic hash, bounded triangle delta and one surface',()=>{
 const g=makeMojaveGeometry(),before=bounds(g.road),terrainBefore=bounds(g.terrain),candidate=makeDistressedRoad(g.road),again=makeDistressedRoad(g.road);
 assert.equal(bounds(g.road),before);assert.equal(bounds(g.terrain),terrainBefore);assert.equal(bounds(candidate),bounds(again));const old=g.road.index!.count/3,now=candidate.index!.count/3;
 console.log('road triangles',old,now,'vertices',g.road.attributes.position.count,candidate.attributes.position.count,'hash',bounds(candidate));
 assert.ok(now>=old-54&&now<=old+54);
 const p=candidate.attributes.position,n=candidate.attributes.normal,uv=candidate.attributes.uv,m=candidate.attributes.aMaterial,idx=candidate.index!;
 let yerr=0,maxNormal=0,area=0;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i);assert.ok(Math.abs(x-roadCenter(z)-uv.getX(i))<.004);assert.ok(m.getX(i)>=0);
  yerr=Math.max(yerr,Math.abs(y-sampleTerrainSurface(x,z)-.018));maxNormal=Math.max(maxNormal,Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1));
 }
 for(let i=0;i<idx.count;i+=3){
  const a=new Vector3().fromBufferAttribute(p,idx.getX(i)),b=new Vector3().fromBufferAttribute(p,idx.getX(i+1)),c=new Vector3().fromBufferAttribute(p,idx.getX(i+2));
  const cross=b.sub(a).cross(c.sub(a));assert.ok(cross.y>1e-9);area+=cross.y/2;
 }
 console.log('surface height error',yerr,'unit normal error',maxNormal,'plan area',area);assert.ok(yerr<2e-5&&maxNormal<1e-6);
 assert.ok(area<6.3*(36.5-2.8)&&area>5.4*(36.5-2.8));
 Object.values(g).forEach(q=>q.dispose());candidate.dispose();again.dispose();
});
test('conforming welded boundary and real native surface ray intersections',()=>{
 const g=makeMojaveGeometry(),candidate=makeDistressedRoad(g.road),idx=candidate.index!,p=candidate.attributes.position,uv=candidate.attributes.uv;
 const edges=new Map<string,number>();for(let i=0;i<idx.count;i+=3)for(let j=0;j<3;j++){const a=idx.getX(i+j),b=idx.getX(i+(j+1)%3),k=[a,b].sort((x,y)=>x-y).join(':');edges.set(k,(edges.get(k)||0)+1);}
 let boundary=0;
 for(const [k,n] of edges){assert.ok(n===1||n===2);if(n===1){boundary++;const [a,b]=k.split(':').map(Number),z0=uv.getY(a),z1=uv.getY(b),edge=candidate.attributes.aMaterial;assert.ok((edge.getX(a)<1e-6&&edge.getX(b)<1e-6)||(Math.abs(z0-ROAD_ROWS[0])<1e-5&&Math.abs(z1-ROAD_ROWS[0])<1e-5)||(Math.abs(z0-ROAD_ROWS.at(-1)!)<1e-5&&Math.abs(z1-ROAD_ROWS.at(-1)!)<1e-5),k);}}
 assert.ok(boundary>50);
 const mat=new MeshBasicMaterial({side:DoubleSide}),old=new Mesh(g.road,mat),fresh=new Mesh(candidate,mat),ground=new Mesh(g.terrain,mat),ray=new Raycaster();
 let inside=0,missing=0,max=0;
 for(let row=0;row<ROAD_ROWS.length-1;row++){
  const a=ROAD_ROWS[row],b=ROAD_ROWS[row+1],z=.37*a+.63*b,center=.37*roadCenter(a)+.63*roadCenter(b);
  for(const side of [-1,1] as const){
   const width=.37*authoredRoadEdge(-a,side)+.63*authoredRoadEdge(-b,side);
   for(const off of [width-.011,Math.min(3.14,width+.011)]){
    const x=center+off*side;ray.set(new Vector3(x,10,z),new Vector3(0,-1,0));
    const baseline=ray.intersectObject(old,false)[0],test=ray.intersectObject(fresh,false)[0],earth=ray.intersectObject(ground,false)[0];assert.ok(baseline&&earth);
    if(off<width){assert.ok(test);inside++;max=Math.max(max,Math.abs(test.point.y-baseline.point.y));assert.ok(test.point.y-earth.point.y>.01798);}
    else{assert.equal(test,undefined);missing++;}
   }
  }
 }
 console.log('native rays inside',inside,'missing asphalt',missing,'height difference',max,'boundary edges',boundary);assert.equal(inside,54);assert.equal(missing,54);assert.ok(max<2e-6);
 assert.equal(p.count,candidate.attributes.aMaterial.count);mat.dispose();Object.values(g).forEach(q=>q.dispose());candidate.dispose();
});
test('shader opt-in road only same material slots and original other definitions',()=>{
 const a=createMojaveMaterials(true,true,false),b=createMojaveMaterials(true,true,true);
 assert.equal(a.road.defines.MOJAVE_ROAD_DISTRESS,undefined);assert.equal(b.road.defines.MOJAVE_ROAD_DISTRESS,1);
 for(const m of ['terrain','solid','vegetation','scanShrub','scanRock','sky'] as const)assert.deepEqual(a[m].defines,b[m].defines);
 assert.deepEqual(Object.keys(a.road.uniforms),Object.keys(b.road.uniforms));a.dispose();b.dispose();
 const src=readFileSync('src/app/[locale]/components/3d/scenery/mojaveMaterials.ts','utf8');assert.match(src,/min\(halfWidth,signedDistance\+aa\)-max\(-halfWidth,signedDistance-aa\)/);assert.match(src,/edge=1.-smoothstep\(\.018,\.095,vMaterial\)/);
});

test('metric crack pixel coverage agrees independent interval sampling and preserves thin-crack area',()=>{
 // CPU reference of the shader's analytic one-dimensional footprint.
 const coverage=(x:number,w:number,aa:number)=>Math.max(0,Math.min(1,(Math.min(w,x+aa)-Math.max(-w,x-aa))/(2*aa)));
 for(const w of [.006,.0065,.0075,.0095])for(const aa of [.001,.003,.010,.05]){
  let integrated=0;const pixel=2*aa;
  for(let j=-100;j<=100;j++){
   const x=j*pixel+.37*pixel,v=coverage(x,w,aa);integrated+=v*pixel;
   let n=0;for(let k=0;k<2000;k++){const s=x-aa+(k+.5)*pixel/2000;if(Math.abs(s)<=w)n++;}
   assert.ok(Math.abs(v-n/2000)<=.0011);assert.ok(v>=0&&v<=1);
  }
  assert.ok(Math.abs(integrated-2*w)<1e-12);
  if(aa>w)assert.ok(Math.abs(coverage(0,w,aa)-w/aa)<1e-12);
 }
});
