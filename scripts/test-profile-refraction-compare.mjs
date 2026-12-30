import {test} from 'node:test';import assert from 'node:assert/strict';
import {createFilamentLab,filamentMode} from '../src/features/observable/matterLabSurfaces.ts';
import {readLabControls,readRefractionComparison} from '../src/features/observable/matterLabControls.ts';
import {refractionGuide,REFRACTION_DEFAULT_IOR} from '../src/features/observable/profileRefraction.ts';
test('strict opt-in only for refraction, preserving old controls for other phases',()=>{
 const d={labPhase:'refraction',labRefractionCompare:'true',labIor:'1.333',labSeed:'26',labTime:'6',labPlaying:'true'};
 assert.deepEqual(readRefractionComparison(d),{ior:1.333});assert.deepEqual(readLabControls(d).refraction,{ior:1.333});
 for(const v of ['.9','1.6001','1.61','NaN','1e0','',undefined,' 1','1.3333'])assert.equal(readRefractionComparison({...d,labIor:v}),undefined);
 for(const p of ['cloud','liquid','crystal','dispersion','cycle'])assert.equal(readLabControls({...d,labPhase:p}).refraction,undefined);
 assert.equal(readLabControls({...d,labRefractionCompare:'false'}).refraction,undefined);
});
test('actual existing material references and backdrop uniforms restore exactly, no geometry changed',()=>{
 const f=createFilamentLab(),mesh=f.root.children[0],drops=f.root.children.slice(1),plane=f.backdrop.children[0],original=mesh.material,dropMat=drops[0].material,geometry=[...f.root.children,plane].map(x=>x.geometry);
 f.update(7.25);const before=drops.map(d=>[...d.position.toArray(),...d.scale.toArray()]);
 assert.equal(original.ior,REFRACTION_DEFAULT_IOR);assert.equal(dropMat.ior,REFRACTION_DEFAULT_IOR);assert.equal(plane.material.uniforms.uCalibration.value,0);
 for(const n of [1,1.333,1.5,1.6]){f.setComparison(n);f.update(7.25);const r=f.reading();assert.equal(r.ior,n);assert.equal(r.dropletIor,n);assert.equal(r.time,7.25);assert.equal(r.amplitude,filamentMode(7.25).amplitude);assert.equal(r.scale,filamentMode(7.25).scale);assert.equal(plane.material.uniforms.uCalibration.value,1);assert.equal(mesh.material,original);assert.equal(drops[0].material,dropMat);assert.deepEqual(drops.map(d=>[...d.position.toArray(),...d.scale.toArray()]),before);assert.deepEqual([...f.root.children,plane].map(x=>x.geometry),geometry);}
 f.setComparison();assert.equal(f.reading(),undefined);assert.equal(original.ior,REFRACTION_DEFAULT_IOR);assert.equal(dropMat.ior,REFRACTION_DEFAULT_IOR);assert.equal(plane.material.uniforms.uCalibration.value,0);assert.equal(f.root.children.length,7);assert.equal(f.backdrop.children.length,1);f.dispose();
});
test('independent plane Snell/Fresnel guide and valid physical endpoints',()=>{
 assert.deepEqual(refractionGuide(1),{transmittedDegrees:45,reflectance:0});
 const q=refractionGuide(1.5);assert(Math.abs(q.transmittedDegrees-28.125505702055708)<1e-10);assert(Math.abs(q.reflectance-.05023991101223594)<1e-10);
 for(let k=1000;k<=1600;k++){const n=k/1000,g=refractionGuide(n);assert(Math.abs(Math.sin(g.transmittedDegrees*Math.PI/180)*n-Math.sin(Math.PI/4))<1e-12);assert(g.reflectance>=0&&g.reflectance<.1);}
 for(const n of [.99,1.61,NaN])assert.throws(()=>refractionGuide(n));
});
