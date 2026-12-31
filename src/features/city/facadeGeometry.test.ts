import test from 'node:test';
import assert from 'node:assert/strict';
import {buildingFaces,buildDistrictFacades,facePoint,signBand,type FacadeMesh,type FacadeView,type Vec3} from './facadeGeometry';
import {BUILDINGS,OBSTACLES,WORLD_BOUNDS,canWalk} from './world';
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
  for(const w of f.openings){assert.ok(w.u0>=-f.length/2+.5&&w.u1<=f.length/2-.5&&w.y0>2.6&&w.y1<=height-.55+1e-8);close(w.depth,.16);assert.ok(f.face==='front'||f.face===(b.x<0?'right':'left'));if(f.face==='front'){const band=signBand(f.building,view);if(band)assert.ok(w.y1<=band[0]||w.y0>=band[1]);}for(const v of f.openings){if(w===v)continue;assert.ok(w.u1<=v.u0||v.u1<=w.u0||w.y1<=v.y0||v.y1<=w.y0,'apertures overlap');}}
  if(f.face===(b.x<0?'right':'left'))assert.ok(f.openings.length>=3,'blank street-facing facade');
 }
});
test('actual independent ray intersections pass wall aperture then meet recessed pane and shallower frame, not an opaque overlay',()=>{
 for(const {view,data} of results)for(const proof of data.proof){if(!proof.openings.length)continue;const b=BUILDINGS[proof.building],height=view==='isometric'?Math.min(6,b.height):b.height,f=buildingFaces({...b,height}).find(x=>x.id===proof.face)!,dir=f.normal.map(x=>-x) as unknown as Vec3;
  for(const w of proof.openings){const u=w.u0+.28*(w.u1-w.u0),y=w.y0+.34*(w.y1-w.y0),origin=facePoint(f,u,y,-.10),wallDistance=ray(data.walls[proof.building],origin,dir);assert.ok(wallDistance>.26+1e-5,'solid wall blocks glazing');close(ray(data.panes,origin,dir),.26,2e-6);assert.ok(ray(data.frames,origin,dir)>.26,'frame covers clear pane');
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
 const iso=results[0].data,third=results[1].data;assert.equal(iso.openingCount,40);assert.equal(third.openingCount,229);assert.ok(iso.triangleDelta<=900);assert.ok(third.triangleDelta<=5200);assert.equal(iso.walls.length,6);assert.equal(third.walls.length,6);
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
