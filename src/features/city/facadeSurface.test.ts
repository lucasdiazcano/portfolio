import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BUILDINGS} from './world';
import {buildDistrictFacades} from './facadeGeometry';
import {metricFacadeUV,FACADE_TILE_M,FACADE_MAP_MEAN,FACADE_ROUGHNESS_MEAN,configureFacadeTexture,facadeSurfaceTint} from './facadeSurface';
const close=(a:number,b:number,t=3e-6)=>assert.ok(Math.abs(a-b)<=t,`${a} vs ${b}`);
const vec=(a:Float32Array,i:number)=>new THREE.Vector3(...a.slice(i*3,i*3+3) as unknown as [number,number,number]);
test('all six real perspective walls keep exact geometry and right-handed metric UV on every triangle',()=>{
 const f=buildDistrictFacades(BUILDINGS,'third-person');
 let checks=0;
 for(const [k,w] of f.walls.entries()){
  const before=Buffer.from(Buffer.concat([Buffer.from(w.positions.buffer),Buffer.from(w.normals.buffer),Buffer.from(w.indices.buffer)]));
  const {uv,colors}=metricFacadeUV(w,k);
  assert.deepEqual(metricFacadeUV(w,k),{uv,colors});assert.equal(uv.length,w.positions.length/3*2);
  for(let i=0;i<w.indices.length;i+=3){
   const [a,b,c]=w.indices.slice(i,i+3),p=vec(w.positions,a),q=vec(w.positions,b).sub(p),r=vec(w.positions,c).sub(p),n=vec(w.normals,a);
   const du=uv[b*2]-uv[a*2],dv=uv[b*2+1]-uv[a*2+1],eu=uv[c*2]-uv[a*2],ev=uv[c*2+1]-uv[a*2+1];
   close(Math.hypot(du,dv)*FACADE_TILE_M,q.length());close(Math.hypot(eu,ev)*FACADE_TILE_M,r.length());
   close((du*ev-dv*eu)*FACADE_TILE_M**2,q.cross(r).dot(n),1e-4);
   assert(du*ev-dv*eu>0);checks++;
  }
  assert.deepEqual(Buffer.concat([Buffer.from(w.positions.buffer),Buffer.from(w.normals.buffer),Buffer.from(w.indices.buffer)]),before);
  for(let i=0;i<colors.length;i+=3){assert(colors[i]>=.82&&colors[i]<=1);assert(colors[i+1]>=.79&&colors[i+1]<=1);assert(colors[i+2]>=.76&&colors[i+2]<=1);if(w.positions[i+1]>=3.35)assert.deepEqual([...colors.slice(i,i+3)],[1,1,1]);}
 }
 assert(checks>1000);console.log('Actual triangles with metric/handedness proof',checks);
});
test('chart phase differs by building but scale and contact color are consistent',()=>{
 const w=buildDistrictFacades(BUILDINGS,'third-person').walls[0],a=metricFacadeUV(w,0),b=metricFacadeUV(w,1);
 assert.notDeepEqual(a.uv,b.uv);assert.deepEqual(a.colors,b.colors);
 close(b.uv[0]-a.uv[0],b.uv[2]-a.uv[2]);
 const seen=new Map<string,[number,number,number]>();
 for(let i=0;i<w.positions.length;i+=3){const key=[...w.positions.slice(i,i+3)].join(',');const value=[...a.colors.slice(i,i+3)] as [number,number,number],old=seen.get(key);if(old)assert.deepEqual(value,old);else seen.set(key,value);}
});
test('map identity, color space, linear paint compensation and roughness are physically consistent',()=>{
 for(const k of ['albedo','normal'] as const){const t=configureFacadeTexture(new THREE.Texture(),k);assert.equal(t.colorSpace,k==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace);assert.equal(t.wrapS,THREE.RepeatWrapping);assert.equal(t.wrapT,THREE.RepeatWrapping);assert.equal(t.generateMipmaps,true);assert.equal(t.minFilter,THREE.LinearMipmapLinearFilter);t.dispose();}
 for(const b of BUILDINGS){const c=new THREE.Color(b.color),old=facadeSurfaceTint(b.color,false),lit=facadeSurfaceTint(b.color,true);assert.deepEqual(old.toArray(),c.toArray());close(lit.r*FACADE_MAP_MEAN,c.r);close(lit.g*FACADE_MAP_MEAN,c.g);close(lit.b*FACADE_MAP_MEAN,c.b);}
 assert(FACADE_ROUGHNESS_MEAN>.89&&FACADE_ROUGHNESS_MEAN<.98);
});
test('all actual local map hashes and measured metadata remain pinned',()=>{
 const root='public/city/textures/plaster/',m=JSON.parse(readFileSync(root+'manifest.json','utf8'));
 assert.equal(m.tile_m,FACADE_TILE_M);assert.equal(m.license,'CC0');assert.equal(m.statistics.albedo_linear_mean,FACADE_MAP_MEAN);assert.equal(m.statistics.roughness_mean,FACADE_ROUGHNESS_MEAN);assert(m.statistics.normal_vector_error_max<.006);
 for(const f of Object.values(m.files) as {file:string;sha256:string;bytes:number;dimensions:number[]}[]){const raw=readFileSync(root+f.file);assert.equal(raw.length,f.bytes);assert.equal(createHash('sha256').update(raw).digest('hex'),f.sha256);assert.deepEqual(f.dimensions,[512,512]);}
});
