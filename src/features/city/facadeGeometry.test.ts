import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildingFaces,buildDistrictFacades,facePoint,signBand,STOREFRONT_Y0,STOREFRONT_Y1,STOREFRONT_BACK_DEPTH,STOREFRONT_BACK_MARGIN,type FacadeMesh,type FacadeView,type Vec3} from './facadeGeometry';
import {BUILDINGS,OBSTACLES,WORLD_BOUNDS,canWalk,groundHeight} from './world';
const close=(a:number,b:number,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const at=(a:Float32Array,i:number):Vec3=>[a[3*i],a[3*i+1],a[3*i+2]];
function ray(mesh:FacadeMesh,origin:Vec3,dir:Vec3){let best=Infinity;for(let i=0;i<mesh.indices.length;i+=3){const a=at(mesh.positions,mesh.indices[i]),b=at(mesh.positions,mesh.indices[i+1]),c=at(mesh.positions,mesh.indices[i+2]),e1=sub(b,a),e2=sub(c,a),p=cross(dir,e2),det=dot(e1,p);if(Math.abs(det)<1e-11)continue;const inv=1/det,t=sub(origin,a),u=dot(t,p)*inv;if(u< -1e-6||u>1+1e-6)continue;const q=cross(t,e1),v=dot(dir,q)*inv;if(v< -1e-6||u+v>1+1e-6)continue;const distance=dot(e2,q)*inv;if(distance>=0)best=Math.min(best,distance);}return best;}
const results=(['isometric','third-person'] as FacadeView[]).map(view=>({view,data:buildDistrictFacades(BUILDINGS,view)}));

test('partitioned façade exterior covers exactly wall area minus actual non-overlapping, sign-safe openings',()=>{
 for(const {view,data} of results)for(const f of data.proof){const b=BUILDINGS[f.building],height=view==='isometric'?Math.min(6,b.height):b.height,frame=buildingFaces({...b,height}).find(x=>x.id===f.face)!;
  close(f.wallArea+f.apertureArea,f.length*f.height,1e-10);const mesh=data.walls[f.building];let actualArea=0;
  // Independent triangle-area oracle: count only exterior triangles on the original face plane, not jambs.
  for(let i=0;i<mesh.indices.length;i+=3){const ids=[mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2]],a=at(mesh.positions,ids[0]),bb=at(mesh.positions,ids[1]),c=at(mesh.positions,ids[2]),n=at(mesh.normals,ids[0]);if(dot(n,frame.normal)>.999&&[a,bb,c].every(v=>Math.abs(dot(sub(v,frame.origin),frame.normal))<2e-6))actualArea+=Math.hypot(...cross(sub(bb,a),sub(c,a)))/2;}
  close(actualArea,f.wallArea,1e-4);
  for(const w of f.openings){const edge=w.kind ? .425 : .5;assert.ok(w.u0>=-f.length/2+edge-1e-8&&w.u1<=f.length/2-edge+1e-8&&w.y1<=height-.55+1e-8);if(w.kind){close(w.y0,STOREFRONT_Y0);close(w.y1,STOREFRONT_Y1);assert.equal(w.row,-1);assert.equal(f.face,b.x<0?'right':'left');}else assert.ok(w.y0>2.6);close(w.depth,.16);assert.ok(f.face==='front'||f.face===(b.x<0?'right':'left'));if(f.face==='front'){const band=signBand(f.building,view);if(band)assert.ok(w.y1<=band[0]||w.y0>=band[1]);}for(const v of f.openings){if(w===v)continue;assert.ok(w.u1<=v.u0||v.u1<=w.u0||w.y1<=v.y0||v.y1<=w.y0,'apertures overlap');}}
  if(f.face===(b.x<0?'right':'left'))assert.ok(f.openings.length>=3,'blank street-facing facade');
 }
});
test('actual independent ray intersections pass wall aperture then meet recessed pane and shallower frame, not an opaque overlay',()=>{
 for(const {view,data} of results)for(const proof of data.proof){if(!proof.openings.length)continue;const b=BUILDINGS[proof.building],height=view==='isometric'?Math.min(6,b.height):b.height,f=buildingFaces({...b,height}).find(x=>x.id===proof.face)!,dir=f.normal.map(x=>-x) as unknown as Vec3;
  for(const w of proof.openings.filter(w=>!w.kind)){const u=w.u0+.28*(w.u1-w.u0),y=w.y0+.34*(w.y1-w.y0),origin=facePoint(f,u,y,-.10),wallDistance=ray(data.walls[proof.building],origin,dir);assert.ok(wallDistance>.26+1e-5,'solid wall blocks glazing');close(ray(data.panes,origin,dir),.26,2e-6);assert.ok(ray(data.frames,origin,dir)>.26,'frame covers clear pane');
   const mid=(w.u0+w.u1)/2,center=facePoint(f,mid,y,-.10);close(ray(data.frames,center,dir),.195,2e-6);assert.ok(ray(data.walls[proof.building],center,dir)>.26);
  }
 }
});
test('all mesh triangles finite, nondegenerate, winding matches declared normal, no envelope expansion or collision modification',()=>{
 for(const {view,data} of results){for(const mesh of [...data.walls,data.frames,data.panes]){assert.equal(mesh.positions.length,mesh.normals.length);assert.ok(mesh.indices.length%6===0);assert.ok(mesh.positions.every(Number.isFinite));if(mesh.colors){assert.equal(mesh.colors.length,mesh.positions.length);assert.ok(mesh.colors.every(x=>x>=0&&x<=1));}for(let i=0;i<mesh.indices.length;i+=3){const ids=[mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2]];assert.ok(ids.every(x=>x<mesh.positions.length/3));const a=at(mesh.positions,ids[0]),b=at(mesh.positions,ids[1]),c=at(mesh.positions,ids[2]),n=at(mesh.normals,ids[0]),v=cross(sub(b,a),sub(c,a)),len=Math.hypot(...v);assert.ok(len>1e-6);close(Math.hypot(...n),1);assert.ok(dot(n,v)/len>.99999);}}
  for(const [i,mesh] of data.walls.entries()){const b=BUILDINGS[i],h=view==='isometric'?Math.min(6,b.height):b.height,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let k=0;k<mesh.positions.length;k++){const q=k%3;lo[q]=Math.min(lo[q],mesh.positions[k]);hi[q]=Math.max(hi[q],mesh.positions[k]);}const wantLo=[b.x-b.width/2,0,b.z-b.depth/2],wantHi=[b.x+b.width/2,h,b.z+b.depth/2];for(let q=0;q<3;q++){close(lo[q],wantLo[q]);close(hi[q],wantHi[q]);}}
  for(const mesh of [data.frames,data.panes])for(let i=0;i<mesh.positions.length/3;i++){const [x,y,z]=at(mesh.positions,i);assert.ok(BUILDINGS.some(b=>x>=b.x-b.width/2-1e-6&&x<=b.x+b.width/2+1e-6&&z>=b.z-b.depth/2-1e-6&&z<=b.z+b.depth/2+1e-6&&y>=0&&y<=(view==='isometric'?6:b.height)+1e-6));}
 }
 assert.equal(OBSTACLES.slice(0,BUILDINGS.length).every((b,i)=>b===BUILDINGS[i]),true);assert.equal(canWalk(0,15),true);for(const b of BUILDINGS)assert.equal(canWalk(b.x,b.z),false);assert.equal(WORLD_BOUNDS.minX,-25);
});
test('deterministic architecture and bounded existing-scene geometry budget with no new textures',()=>{
 const iso=results[0].data,third=results[1].data;assert.equal(iso.openingCount,68);assert.equal(third.openingCount,257);assert.equal(iso.proof.flatMap(f=>f.openings).filter(w=>!w.kind).length,40);assert.equal(third.proof.flatMap(f=>f.openings).filter(w=>!w.kind).length,229);/* New budget relative to exact published baseline, not erased old delta. */assert.ok(iso.newTriangles-1368<=1500);assert.ok(third.newTriangles-7390<=1500);assert.equal(iso.walls.length,6);assert.equal(third.walls.length,6);
 for(const {view,data} of results){const again=buildDistrictFacades(BUILDINGS,view);for(const [a,b] of [...data.walls,data.frames,data.panes].map((m,i)=>[m,[...again.walls,again.frames,again.panes][i]] as const)){assert.deepEqual(a.positions,b.positions);assert.deepEqual(a.normals,b.normals);assert.deepEqual(a.indices,b.indices);assert.deepEqual(a.colors,b.colors);}}
});


test('conforming exterior triangulation contains no intra-face T-junctions and all building corners share vertical cuts',()=>{
 for(const {view,data} of results){for(const [building,wall] of data.walls.entries()){const b=BUILDINGS[building],h=view==='isometric'?Math.min(6,b.height):b.height;let expectedCorners:number[]|null=null;
  for(const face of buildingFaces({...b,height:h})){const points=new Map<string,readonly[number,number]>(),edges:{a:readonly[number,number];b:readonly[number,number]}[]=[];
   for(let i=0;i<wall.indices.length;i+=3){const ids=[wall.indices[i],wall.indices[i+1],wall.indices[i+2]],v=ids.map(j=>at(wall.positions,j));if(dot(at(wall.normals,ids[0]),face.normal)<.999||v.some(p=>Math.abs(dot(sub(p,face.origin),face.normal))>2e-6))continue;const q=v.map(p=>[dot(sub(p,face.origin),face.tangent),p[1]] as const);for(const p of q)points.set(`${p[0]},${p[1]}`,p);for(let k=0;k<3;k++)edges.push({a:q[k],b:q[(k+1)%3]});}
   for(const {a,b} of edges){const du=b[0]-a[0],dy=b[1]-a[1],len2=du*du+dy*dy;for(const p of points.values()){const u=p[0]-a[0],v=p[1]-a[1],t=(u*du+v*dy)/len2;if(t<1e-5||t>1-1e-5)continue;assert.ok(Math.abs(u*dy-v*du)>Math.sqrt(len2)*2e-6,`T-junction building ${building} ${face.id}, edge ${a}→${b}, point ${p}`);}}
   for(const side of [-1,1]){const cuts=[...new Set([...points.values()].filter(p=>Math.abs(p[0]-side*face.length/2)<2e-6).map(p=>p[1]))].sort((a,b)=>a-b);if(!expectedCorners)expectedCorners=cuts;assert.deepEqual(cuts,expectedCorners,`corner mismatch ${building} ${face.id}`);}
  }
 }}
});

test('all 28 ground bays physically recess, close the opaque entry and use a noncoplanar 20mm threshold',()=>{
 for(const {view,data} of results){
  let displays=0,doors=0;const ground=data.proof.flatMap(f=>f.openings.filter(w=>w.kind));
  assert.equal(ground.length,28);assert.equal(ground.filter(w=>w.kind==='closed-entry').length,6);
  for(const proof of data.proof){
   const b=BUILDINGS[proof.building],height=view==='isometric'?Math.min(6,b.height):b.height,f=buildingFaces({...b,height}).find(x=>x.id===proof.face)!;
   const row=proof.openings.filter(w=>w.kind),road=proof.face===(b.x<0?'right':'left');
   if(!road){assert.equal(row.length,0);continue;}
   assert.equal(row.length,Math.floor(f.length/2.5));assert.equal(row.filter(w=>w.kind==='closed-entry').length,1);
   for(let j=1;j<row.length;j++)assert.ok(row[j].u0-row[j-1].u1>=.85-1e-8);
   const dir=f.normal.map(x=>-x) as unknown as Vec3;
   for(const w of row){
    close(w.y0,.15);close(w.y0-.13,.02);close(w.y1,2.65);assert.ok(w.u1-w.u0>=1.65-1e-8&&w.u1-w.u0<=1.92+1e-8);
    const top=w.y1-.48,u=w.u0+.28*(w.u1-w.u0),m=(w.u0+w.u1)/2;
    const at=(x:number,y:number)=>facePoint(f,x,y,-.10);
    for(const y of [w.y0+.24,1.2,top+.18]){
     const origin=at(u,y);close(ray(data.walls[proof.building],origin,dir),.28,3e-6);
     close(ray(data.panes,origin,dir),.26,2e-6);
     const obstruction=ray(data.frames,origin,dir);
     if(y<.72||w.kind==='closed-entry'&&y<top-.035)close(obstruction,.195,2e-6);
     else assert.ok(obstruction>.26);
    }
    close(ray(data.frames,at(m,1.2),dir),.195,2e-6);
    close(ray(data.frames,at(u,top),dir),.195,2e-6);
    // Catch missing return: from inside the reveal shoot down/up/left/right,
    // independent actual facet intersection at its physical boundary.
    const center=(w.u0+w.u1)/2,ym=(w.y0+w.y1)/2,inside=facePoint(f,center,ym,.08);
    close(ray(data.walls[proof.building],inside,[0,-1,0]),ym-w.y0,2e-6);
    close(ray(data.walls[proof.building],inside,[0,1,0]),w.y1-ym,2e-6);
    close(ray(data.walls[proof.building],inside,f.tangent),w.u1-center,3e-6);
    close(ray(data.walls[proof.building],inside,f.tangent.map(x=>-x) as unknown as Vec3),center-w.u0,3e-6);
    if(w.kind==='display')displays++;else doors++;
    assert.equal(canWalk(inside[0],inside[2]),false,'closed storefront stays a building obstacle');close(w.y0-groundHeight(inside[0],inside[2]),.02);
   }
  }
  assert.equal(displays,22);assert.equal(doors,6);
 }
});

test('all existing upper frame/pane vertex coordinates, normals, colors and old order remain byte exact',()=>{
 const expected={
  isometric:{frames:'c6ed5c1cf83d0cdf4370ba87e77422d8308feb7ba6743d712247781ffde2115f',panes:'042e1cfb59497b6f1284d7dd8b55ca694bd64b33041211f8a6462a49a23d0d0d'},
  'third-person':{frames:'8a42baca1865de1009cf72ad8de47e35ad20405c38ce0eaba8044efbad0bb39d',panes:'38493d072cc911b46da240f200c153bace6f928e2335ea867a924429c12888b8'}
 };
 for(const {view,data} of results)for(const kind of ['frames','panes'] as const){
  const mesh=data[kind],hash=createHash('sha256');
  for(const attr of [mesh.positions,mesh.normals,mesh.colors!]){
   const old:number[]=[];for(let i=0;i<mesh.positions.length/3;i++)if(mesh.positions[i*3+1]>3)old.push(...attr.slice(i*3,i*3+3));
   hash.update(Buffer.from(new Float32Array(old).buffer));
  }
  assert.equal(hash.digest('hex'),expected[view][kind],`changed existing upper ${view} ${kind}`);
 }
});

test('the actual ground frame quads have disjoint interiors and exactly one opaque backing quad per bay',()=>{
 for(const {view,data} of results){
  let frames=0,panes=0;
  for(const proof of data.proof){
   const original=BUILDINGS[proof.building],f=buildingFaces({...original,height:view==='isometric'?Math.min(6,original.height):original.height}).find(x=>x.id===proof.face)!;
   for(const w of proof.openings.filter(w=>w.kind)){
    function quads(mesh:FacadeMesh,depth:number){
     const result:{u0:number;u1:number;y0:number;y1:number}[]=[];
     for(let k=0;k<mesh.indices.length;k+=6){
      const ids=[...new Set(mesh.indices.slice(k,k+6))];assert.equal(ids.length,4);
      if(dot(at(mesh.normals,ids[0]),f.normal)<.999)continue;
      const p=ids.map(i=>at(mesh.positions,i));
      if(p.some(v=>Math.abs(dot(sub(v,f.origin),f.normal)+depth)>3e-6))continue;
      const u=p.map(v=>dot(sub(v,f.origin),f.tangent)),y=p.map(v=>v[1]);
      const q={u0:Math.min(...u),u1:Math.max(...u),y0:Math.min(...y),y1:Math.max(...y)};
      if(q.u0>=w.u0-3e-6&&q.u1<=w.u1+3e-6&&q.y0>=w.y0-3e-6&&q.y1<=w.y1+3e-6)result.push(q);
     }
     return result;
    }
    const q=quads(data.frames,.095),p=quads(data.panes,.16);
    assert.equal(q.length,w.kind==='closed-entry'?9:8);assert.equal(p.length,1);
    close(p[0].u0,w.u0,3e-6);close(p[0].u1,w.u1,3e-6);close(p[0].y0,w.y0,3e-6);close(p[0].y1,w.y1,3e-6);
    for(let i=0;i<q.length;i++)for(let j=i+1;j<q.length;j++){
     const du=Math.min(q[i].u1,q[j].u1)-Math.max(q[i].u0,q[j].u0),dy=Math.min(q[i].y1,q[j].y1)-Math.max(q[i].y0,q[j].y0);
     assert.ok(du<=3e-6||dy<=3e-6,'coplanar ground frame parts overlap');
    }
    frames+=q.length;panes+=p.length;
   }
  }
  assert.equal(frames,230);assert.equal(panes,28);
 }
});

test('hidden existing-wall-batch back casters close actual ground apertures at distinct depth and block oblique rays',()=>{
 for(const {view,data} of results){
  let casters=0,samples=0;
  for(const proof of data.proof){
   const b=BUILDINGS[proof.building],f=buildingFaces({...b,height:view==='isometric'?Math.min(6,b.height):b.height}).find(x=>x.id===proof.face)!;
   const mesh=data.walls[proof.building];
   for(const w of proof.openings.filter(w=>w.kind)){
    const u=(w.u0+w.u1)/2,y=(w.y0+w.y1)/2,front=facePoint(f,u,y,-.10),normal=f.normal.map(x=>-x) as unknown as Vec3;
    close(ray(mesh,front,normal),.10+STOREFRONT_BACK_DEPTH,3e-6);
    close(ray(data.panes,front,normal),.10+w.depth,3e-6);
    assert.ok(STOREFRONT_BACK_DEPTH>w.depth);
    // Exact hidden wall quad bounds: separate from visible .16 pane and existing reveals.
    const candidates:number[]=[];
    // Monotone wall strips emit individual triangles; an actual adjacent
    // pair of caster triangles may start at either triangle parity.
    for(let k=0;k<mesh.indices.length-5;k+=3){
     const ids=[...new Set(mesh.indices.slice(k,k+6))];if(ids.length!==4||dot(at(mesh.normals,ids[0]),f.normal)<.999)continue;
     const p=ids.map(i=>at(mesh.positions,i));
     if(p.some(v=>Math.abs(dot(sub(v,f.origin),f.normal)+STOREFRONT_BACK_DEPTH)>3e-6))continue;
     const us=p.map(v=>dot(sub(v,f.origin),f.tangent)),ys=p.map(v=>v[1]);
     if(Math.abs(Math.min(...us)-(w.u0-STOREFRONT_BACK_MARGIN))<3e-6&&Math.abs(Math.max(...us)-(w.u1+STOREFRONT_BACK_MARGIN))<3e-6&&Math.abs(Math.min(...ys)-(w.y0-STOREFRONT_BACK_MARGIN))<3e-6&&Math.abs(Math.max(...ys)-(w.y1+STOREFRONT_BACK_MARGIN))<3e-6)candidates.push(k);
    }
    assert.equal(candidates.length,1);casters++;
    // Ray slopes of the actual key light ±18/15 along the wall and ±25/15 up,
    // sampling every aperture. Returns intercept the rays that exit the aperture,
    // and the expanded back caster blocks rays crossing the former opaque gap.
    for(const sy of [-25/15,0,25/15])for(const su of [-18/15,0,18/15])for(let a=0;a<7;a++)for(let h=0;h<7;h++){
     const p=facePoint(f,w.u0+(a+.37)*(w.u1-w.u0)/7,w.y0+(h+.29)*(w.y1-w.y0)/7,-.001);
     const d=[normal[0]+f.tangent[0]*su,sy,normal[2]+f.tangent[2]*su] as const;
     const t=ray(mesh,p,d);assert.ok(t<=.001+STOREFRONT_BACK_DEPTH+4e-6,`unblocked ground ray ${view} ${proof.building} ${t}`);samples++;
    }
   }
  }
  assert.equal(casters,28);assert.equal(samples,12348);
 }
});
