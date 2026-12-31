/* eslint-disable @typescript-eslint/no-require-imports -- offline geometry contract */
const fs=require('node:fs'),ts=require('typescript'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),THREE=require('three');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,file);
const src=path.resolve(__dirname,'../src/app/[locale]/components/3d/scenery'),{makeCorrugatedSheet,makeShelterWallShell}=require(path.join(src,'mojaveRuin.ts')),{makeMojaveGeometry,foundationRange,sampleTerrainSurface}=require(path.join(src,'mojaveGeometry.ts'));
const digest=q=>{let h=crypto.createHash('sha256');for(const a of [...Object.values(q.attributes),q.index])h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));return h.digest('hex')};
const expected={terrain:'0d21e6591b5681448b6442bd4ab00a9f86988b23b17ad20d38706a1cf9c9d2a0',road:'e6cb1f36f4ffc10222fead65b89fefc261f2e03ad123a568eb875a3389677be5',props:'9f6a9f0606ee403f8e91e141aa6a844386e81eb6449294b83e1a61c41920cd28'};
const scene=makeMojaveGeometry(),again=makeMojaveGeometry(),g=scene.architecture;
for(const k of Object.keys(expected))assert.equal(digest(scene[k]),expected[k],k);
assert.equal(digest(g),digest(again.architecture));assert.ok(g.index.count/3>816&&g.index.count/3-816<=2000);
let triByMaterial={};
const pos=g.attributes.position,norm=g.attributes.normal,mat=g.attributes.aMaterial;
for(let i=0;i<g.index.count;i+=3){
 const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)],m=mat.getX(ids[0]);assert.ok(ids.every(j=>mat.getX(j)===m));triByMaterial[m]=(triByMaterial[m]||0)+1;
 const v=ids.map(j=>new THREE.Vector3().fromBufferAttribute(pos,j)),area=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));assert.ok(area.length()>1e-8);
 for(const j of ids){const n=new THREE.Vector3().fromBufferAttribute(norm,j);assert.ok(Number.isFinite(n.lengthSq())&&n.lengthSq()>.97&&n.lengthSq()<1.03);}
}
assert.ok(triByMaterial[3]>100&&triByMaterial[4]>1000);
for(const spec of [[3.15,6.42,-.11,-.16,.72],[1.72,6.18,-.11,.07,.34],[4.34,5.62,-.035,-.19,.64],[1.19,5.28,-.035,.11,.77]]){
 const q=makeCorrugatedSheet(...spec),p=q.attributes.position,index=q.index,edges=new Map(),tri=index.count/3;let volume=0;
 for(let i=0;i<index.count;i+=3){
  const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)],v=ids.map(j=>new THREE.Vector3().fromBufferAttribute(p,j));
  assert.ok(v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length()>1e-7);
  volume+=v[0].dot(v[1].clone().cross(v[2]))/6;
  for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=[a,b].sort((a,b)=>a-b).join(':');const e=edges.get(k)||[];e.push(a<b?1:-1);edges.set(k,e);}
 }
 assert.ok(volume>0);for(const e of edges.values()){assert.equal(e.length,2);assert.equal(e[0]+e[1],0);}assert.equal(p.count-edges.size+tri,2);
 console.log('closed positive corrugated panel',spec[0],tri,volume,'paired edges',edges.size);
}
const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));mesh.updateMatrixWorld(true);const ray=new THREE.Raycaster();
const probe=(origin,direction)=>{ray.set(new THREE.Vector3(...origin),new THREE.Vector3(...direction));return ray.intersectObject(mesh,false);};
const tile=hit=>mat.getX(hit.face.a);
const x=-15.8,z=-31,base=foundationRange(x,z,8.9,6.4).top-.035,front=z+5.9/2;
// Real front wall material, doorway and upper pane opening: front ray
// must cross into interior (>1m) without an accidental blocking card.
const lower=probe([x-3.7,base+.35,front+1],[0,0,-1])[0];assert.ok(lower&&tile(lower)===3&&lower.distance<1.3);
const upper=probe([x-3.7,base+1.35,front+1],[0,0,-1])[0];assert.ok(upper&&tile(upper)===1&&upper.distance<1.3);
const door=probe([x-8.4*.22,base+1.1,front+1],[0,0,-1]);assert.ok(door[0]&&door[0].distance>1.8);
const window=probe([x+8.4*.19,base+1.8,front+1],[0,0,-1]);assert.ok(window[0]&&window[0].distance>1.8);
// Actual canopy roof: two supported panels and real exposed gap above open bay.
const cx=14.6,cz=-24.2,cy=sampleTerrainSurface(cx,cz);
for(const dx of [-1.5,3.1]){const hits=probe([cx+dx,cy+6,cz],[0,-1,0]);assert.ok(hits[0]&&tile(hits[0])===4);}
const gap=probe([cx+1.6,cy+6,cz],[0,-1,0]);assert.ok(!gap.some(h=>tile(h)===4));
// At a transverse shelter purlin and longitudinal canopy purlin, actual
// nearest metal underside is within thickness/rib tolerance of support top.
let supportProbes=0,maxSupportGap=0;
for(const [px,pz,top] of [
 [x-1.596-1.22,z-5.9*.34,base+3.05+.34+.05+.08*1.22],
 [x-1.596+1.30,z-5.9*.34,base+3.05+.34+.05-.08*1.30],
 [cx-7.7*.42+7.7*.168,cz,cy+3.35+.145-.035*(-7.7*.42+7.7*.168)],
 [cx-7.7*.42+5*7.7*.168,cz,cy+3.35+.145-.035*(-7.7*.42+5*7.7*.168)]
]){
 const metal=probe([px,top-.02,pz],[0,1,0]).find(h=>tile(h)===4);
 assert.ok(metal,'roof above structural support');
 const gap=metal.point.y-top;assert.ok(gap>=-.03&&gap<=.065,JSON.stringify({px,pz,top,gap}));
 maxSupportGap=Math.max(maxSupportGap,gap);supportProbes++;
}
console.log({supportProbes,maxSupportGap});
const roofX=x-1.596,purlinY=base+3.05+.34,slope=-.08;
let eaveProbeCount=0,postProbeCount=0,embeddedRailProbeCount=0,braceProbeCount=0;
const nearY=(hits,y,kind,tol=.018)=>hits.some(h=>tile(h)===kind&&Math.abs(h.point.y-y)<tol);
for(const rel of [-2.5,2.5]){
 const rx=roofX+rel,railY=purlinY+slope*rel-.12;
 const pz=z-5.9*.34;
 const hits=probe([rx,railY-.10,pz],[0,1,0]);
 assert.ok(hits.some(h=>tile(h)===2&&Math.abs(h.point.y-(railY+.07))<.018&&h.face.normal.y>.9)&&hits.some(h=>tile(h)===2&&Math.abs(h.point.y-(purlinY+slope*rel-.05))<.018&&h.face.normal.y<-.9),'purlin underside and rail top share actual contact height');
 eaveProbeCount++;
 for(const qz of [z-5.9/2,z+5.9/2]){
  const hits=probe([rx,base+3.05-.12,qz],[0,1,0]);
  if(railY-.07>base+3.05){
   assert.ok(nearY(hits,base+3.05,1)&&nearY(hits,base+3.05-.04,2)&&nearY(hits,railY-.07,2),'post anchored at actual wall and rail');
   postProbeCount++;
  }else{
   assert.ok(nearY(hits,base+3.05,1)&&nearY(hits,railY-.07,2)&&railY+.07>base+3.05,'low rail bears directly into wall cap');
   embeddedRailProbeCount++;
  }
 }
}
// The lowest roof skin at front/rear remains above the intact wall top.
let clearCount=0,minClearance=Infinity;
for(const rel of [-2.6,-1.5,1.5,2.0])for(const qz of [z-2.95,z+2.95]){
 const hits=probe([roofX+rel,base+3.05+.002,qz],[0,1,0]);
 const metal=hits.find(h=>tile(h)===4);
 if(metal){const clearance=metal.point.y-base-3.05;assert.ok(clearance>.045,'roof does not penetrate intact masonry');clearCount++;minClearance=Math.min(minClearance,clearance);}
}
assert.ok(clearCount>=4);
for(const sx of [-1,1])for(const sz of [-1,1]){
 const rx=cx+sx*(7.7/2-.38),pz=cz+sz*(5.2/2-.22),railY=cy+3.35-.035*(rx-cx);
 // Probe z-direction knee brace just inside its upper endpoint. Raised
 // brace crosses actual rail bottom and ends inside the rail.
 const qz=pz-sz*.64,hits=probe([rx,railY-.30,qz],[0,1,0]);
 assert.ok(hits.some(h=>tile(h)===2&&Math.abs(h.point.y-(railY-.09))<.006&&h.face.normal.y<-.9)&&hits.some(h=>tile(h)===2&&h.point.y>railY-.075&&h.point.y<railY+.035&&Math.abs(h.face.normal.y)<.9),'brace face reaches inside actual eave rail');
 braceProbeCount++;
}
assert.equal(postProbeCount,2);assert.equal(embeddedRailProbeCount,2);
console.log({eaveProbeCount,postProbeCount,embeddedRailProbeCount,braceProbeCount,clearCount,minClearance});
// Independent exact shell edges across both material batches. Every geometric
// triangle edge paired exactly twice with opposite orientation: no
// T-junction, duplicate triangle or hidden coplanar cap.
const shell=makeShelterWallShell(x,base,z,8.4,5.9,3.05),edges=new Map(),faces=new Set();let shellTris=0,volume=0;
const vk=v=>v.map(q=>Object.is(q,-0)?0:q).join(',');
const shellMesh=new THREE.Group();
for(const {g:q} of shell.surfaces){
 const p=q.attributes.position,n=q.attributes.normal,index=q.index;
 shellMesh.add(new THREE.Mesh(q,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})));
 for(let i=0;i<index.count;i+=3){
  const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)],v=ids.map(j=>new THREE.Vector3().fromBufferAttribute(p,j));
  const keys=v.map(a=>vk(a.toArray())),f=keys.slice().sort().join('|');
  assert.ok(!faces.has(f),'duplicate shell triangle');faces.add(f);shellTris++;
  const area=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));assert.ok(area.length()>1e-8&&area.normalize().dot(new THREE.Vector3().fromBufferAttribute(n,ids[0]))>.9999);
  volume+=v[0].dot(v[1].clone().cross(v[2]))/6;
  for(let j=0;j<3;j++){const a=keys[j],b=keys[(j+1)%3],k=[a,b].sort().join('|'),e=edges.get(k)||[];e.push(a<b?1:-1);edges.set(k,e);}
 }
}
for(const [k,e] of edges){assert.equal(e.length,2,'unpaired/nonmanifold '+k);assert.equal(e[0]+e[1],0,'wrong winding shared edge '+k);}
assert.ok(volume>0);
shellMesh.updateMatrixWorld(true);
let joinRays=0,holeRays=0,maxJoinDepthError=0;
const eps=.0005,outer=front+.11;
for(const xx of shell.xs.slice(1,-1))for(const yy of shell.ys.slice(1,-1))for(const dx of [-eps,0,eps])for(const dy of [-eps,0,eps]){
 const sx=xx+dx,sy=yy+dy;
 // Skip true hole boundary ambiguity only; every other grid seam must
 // first hit exact exterior depth, including points directly on joins.
 const nearHole=((Math.abs(sx-shell.doorL)<eps*1.1||Math.abs(sx-shell.doorR)<eps*1.1)&&sy<base+2.15+eps)||((Math.abs(sx-shell.winL)<eps*1.1||Math.abs(sx-shell.winR)<eps*1.1)&&sy>base+.92-eps&&sy<base+2.15+eps)||((Math.abs(sy-base+0-2.15)<eps*1.1)&&(sx>shell.doorL-eps&&sx<shell.doorR+eps||sx>shell.winL-eps&&sx<shell.winR+eps))||((Math.abs(sy-base-.92)<eps*1.1)&&sx>shell.winL-eps&&sx<shell.winR+eps);
 if(nearHole)continue;
 ray.set(new THREE.Vector3(sx,sy,front+1),new THREE.Vector3(0,0,-1));const h=ray.intersectObject(shellMesh,true)[0];assert.ok(h);
 if(shell.solid(sx,sy,outer-.01)){
  const e=Math.abs(h.point.z-outer);assert.ok(e<1e-5,'light leak at actual grid seam '+e);maxJoinDepthError=Math.max(maxJoinDepthError,e);joinRays++;
 }else{assert.ok(h.distance>1.8,'blocked hole');holeRays++;}
}
assert.ok(joinRays>150);
for(const [xa,xb,ya,yb] of [[shell.doorL,shell.doorR,base,base+2.15],[shell.winL,shell.winR,base+.92,base+2.15]])for(let i=1;i<=5;i++)for(let j=1;j<=5;j++){
 const sx=xa+(xb-xa)*i/6,sy=ya+(yb-ya)*j/6;
 ray.set(new THREE.Vector3(sx,sy,front+1),new THREE.Vector3(0,0,-1));const h=ray.intersectObject(shellMesh,true)[0];
 assert.ok(h&&h.distance>1.8,'actual aperture interior must remain open');holeRays++;
}
assert.equal(holeRays,50);
console.log({shellTris,pairedEdges:edges.size,volume,joinRays,holeRays,maxJoinDepthError});
console.log({architectureTriangles:g.index.count/3,net:g.index.count/3-816,triByMaterial,sha:digest(g),doorFirst:door[0].distance,windowFirst:window[0].distance,canopyOpenGap:true});

const shader=fs.readFileSync(path.join(src,'mojaveMaterials.ts'),'utf8');const tag1=shader.slice(shader.indexOf('  }else if(vMaterial>.5){'),shader.indexOf('  }else{',shader.indexOf('  }else if(vMaterial>.5){')+1));assert.equal(crypto.createHash('sha256').update(tag1).digest('hex'),'0bc50fe2d5b9ec30158f60671b7cdc5af197b7937fedae6de76effefaee4ae53');
