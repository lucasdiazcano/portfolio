import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Mesh} from 'three';
import {SPATIAL_STUDIO_DEFAULT,readSpatialStudio,studioKeyPosition,STUDIO_KEY_RADIUS} from '../src/features/observable/spatialStudio.ts';
import {createSpatialStudioMaterial} from '../src/features/observable/spatialStudioMaterial.ts';
test('only explicit valid material-stage controls are admitted',()=>{
 const state={stage:'0',studioEnabled:'true',studioAzimuth:'-180',studioElevation:'15',studioRoughness:'85'};
 assert.deepEqual(readSpatialStudio(state),{azimuth:-180,elevation:15,roughness:.85});
 for(const [k,values] of Object.entries({stage:['1','2','3',undefined],studioEnabled:['false','1',undefined],studioAzimuth:['181','-181','NaN','1e2',' 0','00',undefined],studioElevation:['14','76','0','45.1','',undefined],studioRoughness:['14','86','0','0.29','',undefined]}))for(const v of values)assert.equal(readSpatialStudio({...state,[k]:v}),undefined,k+': '+v);
});
test('key radius/elevation/relative azimuth exact across admitted controls',()=>{
 for(const a of [-180,-120,-90,-45,0,45,90,120,180])for(const e of [15,30,45,60,75])for(const camera of [[5,8.4],[-8,4],[1,-4]]){
  const [x,y,z]=studioKeyPosition(...camera,{azimuth:a,elevation:e,roughness:.29});
  assert(Math.abs(Math.hypot(x,y,z)-STUDIO_KEY_RADIUS)<1e-12);
  assert(Math.abs(Math.asin(y/STUDIO_KEY_RADIUS)*180/Math.PI-e)<1e-12);
  const expected=Math.atan2(camera[0],camera[1])+a*Math.PI/180;
  assert(Math.abs(Math.sin(Math.atan2(x,z)-expected))<1e-12);assert(Math.cos(Math.atan2(x,z)-expected)>1-1e-12);
 }
});
test('actual public GLB clone owns only titanium shell and restores identical shared refs',async()=>{
 const bytes=readFileSync(new URL('../public/observable/spatial.glb',import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const meshes=[];scene.traverse(o=>{if(o instanceof Mesh)meshes.push(o)});assert.equal(meshes.length,29);
 const old=new Map(meshes.map(m=>[m,m.material])),target=scene.getObjectByName('TopPlate__00'),original=target.material;
 assert.equal(original.name,'Bead-blasted titanium');assert.equal(meshes.filter(m=>m.material===original).length,4);
 const adapter=createSpatialStudioMaterial(scene);adapter.apply(SPATIAL_STUDIO_DEFAULT);const clone=target.material;assert.notEqual(clone,original);assert.equal(clone.roughness,original.roughness);assert.equal(clone.metalness,original.metalness);assert(clone.color.equals(original.color));
 let disposed=0;clone.addEventListener('dispose',()=>disposed++);
 for(const r of [.15,.85,.43,.29]){adapter.apply({...SPATIAL_STUDIO_DEFAULT,roughness:r});assert.equal(target.material,clone);assert.equal(clone.roughness,r===.29?original.roughness:r);for(const m of meshes)if(m!==target)assert.equal(m.material,old.get(m));}
 assert.equal(original.roughness,.28999999165534973);
 adapter.restore();adapter.restore();assert.equal(disposed,1);for(const m of meshes)assert.equal(m.material,old.get(m));
 adapter.apply({...SPATIAL_STUDIO_DEFAULT,roughness:.85});const next=target.material;assert.notEqual(next,clone);let nextDisposed=0;next.addEventListener('dispose',()=>nextDisposed++);adapter.apply(undefined);assert.equal(nextDisposed,1);assert.equal(target.material,original);assert.equal(original.roughness,.28999999165534973);
});
