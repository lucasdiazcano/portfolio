import assert from 'node:assert/strict';import {test} from 'node:test';import {readFileSync} from 'node:fs';import {registerHooks} from 'node:module';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {Mesh,ShaderMaterial,DoubleSide} from 'three';
registerHooks({resolve(s,c,n){return n(['./spatialReflection','./spatialStudio'].includes(s)?s+'.ts':s,c)}});
const {reflectView,reflectionCoordinate,stripeCoverage,readSpatialReflection,SPATIAL_REFLECTION_DEFAULT}=await import('../src/features/observable/spatialReflection.ts');
const {createSpatialReflectionMaterial}=await import('../src/features/observable/spatialReflectionMaterial.ts');
const {readSpatialControls}=await import('../src/features/observable/spatialAssembly.ts');
const {createSpatialStudioMaterial}=await import('../src/features/observable/spatialStudioMaterial.ts');
const near=(a,b,eps=1e-12)=>assert(Math.abs(a-b)<eps,[a,b]);
test('strict stage, mutually exclusive diagnostic and valid axis/bands/normal only',()=>{
 const d={stage:'0',reflectionEnabled:'true',reflectionBands:'16',reflectionAxis:'180',reflectionNormal:'facet'};
 assert.deepEqual(readSpatialReflection(d),{bands:16,axis:180,normal:'facet'});
 for(const [k,vs] of Object.entries({stage:['1','2','3',undefined],reflectionEnabled:['1','false',undefined],reflectionBands:['0','12','04','32','8.0',undefined],reflectionAxis:['181','-1','1e2','03','0x1','',undefined],reflectionNormal:['flat','normal','',undefined],studioEnabled:['true']}))for(const v of vs)assert.equal(readSpatialReflection({...d,[k]:v}),undefined,k+': '+v);
 assert.equal(readSpatialControls({...d,studioEnabled:'true',studioAzimuth:'0',studioElevation:'45',studioRoughness:'29'}).reflection,undefined);
 assert.equal(readSpatialControls({...d,studioEnabled:'true',studioAzimuth:'0',studioElevation:'45',studioRoughness:'29'}).studio,undefined);
});
test('orthographic normal tilt doubles reflected angle; coplanar and face sign invariance',()=>{
 const view=[0,0,1],a=5*Math.PI/180,n=[Math.sin(a),0,Math.cos(a)],r=reflectView(view,n);near(Math.atan2(r[0],r[2])*180/Math.PI,10);
 near(reflectionCoordinate(view,n,0),(.5+.5*Math.sin(2*a)));near(reflectionCoordinate(view,n,90),.5);
 const p=[.4,.2,1.2],normal=[.3,-.2,.7];assert.deepEqual(reflectView(p,normal),reflectView(p,normal.map(v=>-v)));
 for(let i=1;i<=100;i++){const n=[i*.01,0,1],r=reflectView([0,0,1],n);near(Math.hypot(...r),1);near(reflectionCoordinate(view,n,0)+reflectionCoordinate(view,n,180),1);}
});
test('periodic box antialias matches independent midpoint filter and full stripe cycles',()=>{let max=0;for(let i=0;i<300;i++){const p=i*.238-15,w=.001+(i%33)*.071;let s=0,N=10000;for(let j=0;j<N;j++){const x=p-w/2+w*(j+.5)/N;s+=((x%1)+1)%1<.5?1:0;}const e=Math.abs(stripeCoverage(p,w)-s/N);max=Math.max(max,e);assert(e<.0005);near(stripeCoverage(p,1),.5);}console.log({max});});
test('actual 29 GLB mesh original refs and normals; shared material identity, studio switch and disposal',async()=>{
 const bytes=readFileSync(new URL('../public/observable/spatial.glb',import.meta.url));const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');const meshes=[];scene.traverse(o=>{if(o instanceof Mesh)meshes.push(o)});assert.equal(meshes.length,29);const orig=new Map(meshes.map(m=>[m,{material:m.material,geometry:m.geometry}]));assert(meshes.every(m=>m.geometry.getAttribute('normal').count===m.geometry.getAttribute('position').count));assert.equal(meshes.reduce((s,m)=>s+m.geometry.index.count/3,0),41464);
 const a=createSpatialReflectionMaterial(meshes),studio=createSpatialStudioMaterial(scene);a.apply(SPATIAL_REFLECTION_DEFAULT);const mat=meshes[0].material;assert(mat instanceof ShaderMaterial);assert.equal(mat.side,DoubleSide);assert(meshes.every(m=>m.material===mat&&m.geometry===orig.get(m).geometry));let count=0;mat.addEventListener('dispose',()=>count++);
 for(const bands of [4,8,16])for(const normal of ['smooth','facet']){a.apply({bands,axis:45,normal});assert(meshes.every(m=>m.material===mat));assert.equal(a.reading().assigned,29);assert.equal(a.reading().bands,bands);assert.equal(a.reading().normal,normal);near(a.reading().axis[0],Math.SQRT1_2);}
 a.restore();a.restore();assert.equal(count,1);assert(meshes.every(m=>m.material===orig.get(m).material&&m.geometry===orig.get(m).geometry));
 studio.apply({roughness:.85,elevation:45,azimuth:0});studio.restore();a.apply(SPATIAL_REFLECTION_DEFAULT);assert.notEqual(meshes[0].material,mat);const second=meshes[0].material;let disposed=0;second.addEventListener('dispose',()=>disposed++);a.restore();assert.equal(disposed,1);assert(meshes.every(m=>m.material===orig.get(m).material));
});
