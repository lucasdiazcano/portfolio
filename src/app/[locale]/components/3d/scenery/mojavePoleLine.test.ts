import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {makeMojaveGeometry,roadCenter,sampleTerrainSurface} from './mojaveGeometry';
import {makeDetailedPoleLine,poleLineLayout,poleCablePoint,poleCable,poleSag,POLE_SPANS,POLE_OLD_TRIANGLES,POLE_SHADOW_SHA256,poleLineEnabled} from './mojavePoleLine';
import {updateVirtualCamera,virtualPose} from './mojaveStage';
const layout=()=>poleLineLayout(roadCenter,sampleTerrainSurface);
const tri=(g:THREE.BufferGeometry)=>g.index!.count/3;
const digest=(g:THREE.BufferGeometry)=>{const h=createHash('sha256');for(const q of [...Object.values(g.attributes),g.index!])h.update(Buffer.from(q.array.buffer,q.array.byteOffset,q.array.byteLength));return h.digest('hex');};
const dispose=(g:Record<string,THREE.BufferGeometry>)=>Object.values(g).forEach(q=>q.dispose());
test('exact deterministic original geometry except bounded replacement pole prefix; no extra triangles',()=>{
 const old=makeMojaveGeometry(),a=makeMojaveGeometry(undefined,true),b=makeMojaveGeometry(undefined,true),parts=makeDetailedPoleLine(layout());
 const poleT=parts.reduce((n,p)=>n+tri(p.g),0);assert.equal(poleT,570);assert.ok(poleT<=POLE_OLD_TRIANGLES);assert.equal(tri(a.props)-tri(old.props),poleT-POLE_OLD_TRIANGLES);
 for(const k of ['terrain','road','architecture'] as const)assert.equal(digest(a[k]),digest(old[k]));assert.equal(digest(a.props),digest(b.props));
 // The last 20 old non-indexed 20-face mineral fragments remain byte-identical.
 for(const k of Object.keys(old.props.attributes)){const x=old.props.attributes[k],y=a.props.attributes[k],count=1200*x.itemSize;assert.deepEqual(Array.from(x.array.slice(-count)),Array.from(y.array.slice(-count)));}
 const normalIndex=(g:THREE.BufferGeometry)=>Array.from(g.index!.array.slice(-1200)).map(x=>x-(g.attributes.position.count-1200));assert.deepEqual(normalIndex(a.props),normalIndex(old.props));
 console.log('pole triangles',POLE_OLD_TRIANGLES,poleT,'old/new props',tri(old.props),tri(a.props),'props SHA',digest(a.props));
 parts.forEach(p=>p.g.dispose());dispose(old);dispose(a);dispose(b);
});
test('original locations, grounded trunks, seated ceramic, actual embedded wire endpoints and tube topology',()=>{
 const p=layout(),parts=makeDetailedPoleLine(p);assert.equal(parts.filter(q=>q.role==='timber').length,5);assert.equal(parts.filter(q=>q.role==='brace').length,4);assert.equal(parts.filter(q=>q.role==='ceramic').length,10);assert.equal(parts.filter(q=>q.role==='cable').length,8);
 const timber=parts.filter(q=>q.role==='timber'),ceramics=parts.filter(q=>q.role==='ceramic');
 for(let i=0;i<p.length;i++){const a=p[i],g=timber[i].g;g.computeBoundingBox();assert.ok(g.boundingBox!.min.y<a.base[1]-.06);assert.ok(Math.abs(g.boundingBox!.max.y-a.top[1])<1e-5);assert.equal(a.base[1],sampleTerrainSurface(a.base[0],a.base[2]));for(let j=0;j<6;j++){const v=g.attributes.position;assert.ok(v.getY(j)<sampleTerrainSurface(v.getX(j),v.getZ(j))-.035);}
  for(let s=0;s<2;s++){const c=ceramics[i*2+s].g;c.computeBoundingBox();assert.ok(c.boundingBox!.min.y<a.arm[1]+.065);assert.ok(c.boundingBox!.max.y>a.ends[s][1]+.022);assert.ok(c.boundingBox!.containsPoint(new THREE.Vector3(...a.ends[s])));}}
 for(let i=0;i<p.length-1;i++)for(const s of [0,1] as const){const a=p[i].ends[s],b=p[i+1].ends[s],n=POLE_SPANS[i],g=poleCable(a,b,n),v=g.attributes.position,edge=new Map<string,number>();assert.equal(v.count,(n+1)*3);assert.equal(tri(g),6*n);
  for(const k of [0,n]){const center=new THREE.Vector3();for(let j=0;j<3;j++)center.add(new THREE.Vector3().fromBufferAttribute(v,k*3+j));center.divideScalar(3);assert.ok(center.distanceTo(new THREE.Vector3(...(k===0?a:b)))<1e-5);}
  for(let j=0;j<g.index!.count;j+=3){const ids=[g.index!.getX(j),g.index!.getX(j+1),g.index!.getX(j+2)];for(let k=0;k<3;k++){const key=ids[k]<ids[(k+1)%3]?`${ids[k]}:${ids[(k+1)%3]}`:`${ids[(k+1)%3]}:${ids[k]}`;edge.set(key,(edge.get(key)??0)+1);}const u=ids.map(x=>new THREE.Vector3().fromBufferAttribute(v,x));assert.ok(u[1].clone().sub(u[0]).cross(u[2].clone().sub(u[0])).lengthSq()>0);}
  assert.equal([...edge.values()].filter(x=>x===1).length,6);assert.ok([...edge.values()].every(x=>x===1||x===2));g.dispose();}
 for(const {g} of parts){for(const a of Object.values(g.attributes))assert.ok(Array.from(a.array).every(Number.isFinite));g.dispose();}
});
test('actual virtual cameras: projected parabolic centreline chord error below 0.5 CSS px',()=>{
 const p=layout(),cam=new THREE.PerspectiveCamera(45,1,.1,500),actual=new THREE.PerspectiveCamera(45,1,.1,500),eye=new THREE.Vector3(),target=new THREE.Vector3();let max=0;
 for(const [w,h,fit] of [[1000,555,9.665540],[390,618,20.381646]] as const){actual.aspect=w/h;for(const direction of [new THREE.Vector3(0,0,1),new THREE.Vector3(-1,0,0),new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,-1)])for(const zoom of [fit,fit*2.5]){virtualPose(direction,zoom,eye);updateVirtualCamera(cam,actual,eye,target);const project=(q:number[])=>{const x=new THREE.Vector3(...q as [number,number,number]).project(cam);return new THREE.Vector2(x.x*w/2,x.y*h/2);};
  for(let i=0;i<p.length-1;i++)for(const s of [0,1] as const){const a=p[i].ends[s],b=p[i+1].ends[s],n=POLE_SPANS[i];for(let k=0;k<n;k++){const x=project(poleCablePoint(a,b,k/n)),y=project(poleCablePoint(a,b,(k+1)/n)),d=y.clone().sub(x);for(let j=1;j<32;j++){const z=project(poleCablePoint(a,b,(k+j/32)/n));const t=THREE.MathUtils.clamp(z.clone().sub(x).dot(d)/d.lengthSq(),0,1);max=Math.max(max,z.distanceTo(x.clone().addScaledVector(d,t)));}}}
 }}console.log('max actual projected sampled chord deviation CSS px',max);assert.ok(max<.5);
});
test('conservative projection derivative bound throughout actual virtual-eye envelope',()=>{
 const p=layout(),S=Math.sin(.07),C=Math.cos(.07),f=618/(2*Math.tan(Math.PI/8));let max=0;
 // All actual virtual eye values fall inside x±1.8, y[1.68,2.12], z≥−.13.
 // A parabola segment differs from its 3D straight chord vertically by
 // at most sag/N². The projected chord is a line; bound perspective's
 // derivative with respect to world Y over the curve-to-chord displacement.
 for(let i=0;i<p.length-1;i++)for(const s of [0,1] as const){const a=p[i].ends[s],b=p[i+1].ends[s],n=POLE_SPANS[i],zNear=Math.max(a[2],b[2]),yMax=Math.max(a[1],b[1])-1.68,xMax=Math.max(Math.abs(a[0]),Math.abs(b[0]))+1.8,dMin=C*(-.13-zNear)-S*yMax;assert.ok(dMin>0);const dP=f/dMin*Math.hypot(S*xMax/dMin,(1+S*Math.max(0,yMax)/dMin)/C);max=Math.max(max,dP*poleSag(a,b)/(n*n));}
 console.log('conservative all actual virtual-eye envelope chord error CSS px',max);assert.ok(max<.5);
});
test('optional selected geometry and actual baked props provenance, original fallback unchanged',()=>{
 assert.equal(poleLineEnabled(''),true);assert.equal(poleLineEnabled('?mojavePoles=detail'),true);assert.equal(poleLineEnabled('?mojavePoles=original'),false);
 // This deliberately cannot pass before the actual offline caster bake is completed.
 assert.match(POLE_SHADOW_SHA256,/^[a-f0-9]{64}$/);const dir='public/pipboy/mojave-materials/',manifest=JSON.parse(readFileSync(dir+'shadow-manifest-v18.json','utf8')),bytes=readFileSync(dir+manifest.file),g=makeMojaveGeometry(undefined,true);assert.equal(bytes.length,512*512*4);assert.equal(createHash('sha256').update(bytes).digest('hex'),POLE_SHADOW_SHA256);assert.equal(manifest.sha256,POLE_SHADOW_SHA256);assert.equal(manifest.propsSHA256,digest(g.props));assert.equal(manifest.architectureSHA256,digest(g.architecture));dispose(g);
 for(const f of ['MojaveScenery.tsx','MojaveDirectScenery.tsx']){const s=readFileSync('src/app/[locale]/components/3d/scenery/'+f,'utf8');assert.match(s,/makeMojaveGeometry\(undefined,poleDetail\)/);assert.match(s,/data\.poleDetail\?fetchVerifiedPoleShadow/);}
});
