import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Group,PerspectiveCamera,Vector3} from 'three';
import {registerHooks} from 'node:module';
registerHooks({resolve(spec,context,next){if(spec==='./spatialStudio'||spec==='./spatialReflection')return next(spec+'.ts',context);return next(spec,context)}});
const {createSpatialAssembly,isSpatialComponent,readSpatialControls,spatialComponents,spatialFitDistance,spatialModeAt}=await import('../src/features/observable/spatialAssembly.ts');
const bytes=readFileSync(new URL('../public/observable/spatial.glb',import.meta.url));
const validation=JSON.parse(readFileSync(new URL('../public/observable/spatial/validation.json',import.meta.url)));
const actual=async()=>{const b=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);return (await new GLTFLoader().parseAsync(b,'')).scene;};
const controls=(separation,isolated=null,mode='components')=>({mode,separation,isolated});
test('dataset parser accepts exact stage/percent and allowlisted group only; outside Components restores assembly',()=>{
 assert.deepEqual(readSpatialControls({stage:'2',assemblySeparation:'67',assemblyIsolated:'LensGlass'}),controls(.67,'LensGlass'));
 for(const input of [undefined,{}, {stage:'NaN'}, {stage:'99',assemblySeparation:'100',assemblyIsolated:'Body'}])assert.deepEqual(readSpatialControls(input),controls(0,null,'material'));
 for(const mode of ['0','1','3'])assert.deepEqual(readSpatialControls({stage:mode,assemblySeparation:'100',assemblyIsolated:'Body'}),controls(0,null,spatialModeAt(+mode)));
 for(const invalid of ['','Infinity','NaN','1e2','-1','101',' 50 ','42.1','0x10'])assert.deepEqual(readSpatialControls({stage:'2',assemblySeparation:invalid,assemblyIsolated:'__proto__'}),controls(0));
 assert.equal(isSpatialComponent('LensGlass'),true);assert.equal(isSpatialComponent('toString'),false);
 assert.equal(spatialModeAt(NaN),'material');
});
test('actual GLB all seven groups are translated reversibly, selected groups hide all others, no topology mutation',async()=>{
 const scene=await actual(),original=spatialComponents.map(n=>scene.getObjectByName(n).position.clone());
 const a=createSpatialAssembly(scene,validation.componentTriangles);
 const closed=a.apply(controls(0));assert.equal(closed.triangles,41464);assert.deepEqual(closed.visible,[...spatialComponents]);
 const full=a.apply(controls(1));assert.equal(full.triangles,41464);assert.ok(full.radius>closed.radius);assert.deepEqual(full.visible,[...spatialComponents]);
 const positions=spatialComponents.map(n=>scene.getObjectByName(n).position.clone());
 for(let i=0;i<positions.length;i++)assert.ok(positions[i].distanceTo(original[i])>0);
 a.apply(controls(.37));
 for(let i=0;i<positions.length;i++)assert.ok(scene.getObjectByName(spatialComponents[i]).position.distanceTo(original[i].clone().lerp(positions[i],.37))<1e-12);
 for(const name of spatialComponents){
  const one=a.apply(controls(.37,name));
  assert.deepEqual(one.visible,[name]);assert.equal(one.triangles,validation.componentTriangles[name]);
  for(const n of spatialComponents)assert.equal(scene.getObjectByName(n).visible,n===name);
 }
 const restored=a.apply(controls(1,'LensBarrel','material'));assert.equal(restored.triangles,41464);assert.deepEqual(restored.visible,[...spatialComponents]);
 for(let i=0;i<positions.length;i++)assert.ok(scene.getObjectByName(spatialComponents[i]).position.equals(original[i]));
 assert.equal(restored.radius,closed.radius);assert.ok(restored.center.equals(closed.center));
 assert.equal(a.apply(controls(0,null,'material')),restored);
 assert.throws(()=>createSpatialAssembly(scene,{...validation.componentTriangles,LensBarrel:1}),/topology mismatch/);
});
test('actual component bounds fit a conservative perspective sphere at all separation amounts and rotated viewports',async()=>{
 const scene=await actual(),a=createSpatialAssembly(scene,validation.componentTriangles);
 const root=new Group();root.add(scene);const orbit=new Group();orbit.add(root);
 const baseBox=new Box3().setFromObject(scene),size=baseBox.getSize(new Vector3());const S=3.15/Math.max(size.x,size.y,size.z);
 for(const separation of [0,.25,.5,.75,1])for(const isolated of [null,...spatialComponents]){
  const f=a.apply(controls(separation,isolated));root.position.copy(f.center).negate();orbit.scale.setScalar(S);
  for(const [yaw,pitch] of [[0,0],[1.1,.6],[-2.4,-.7],[3.14159,1.1]]){
   orbit.rotation.set(pitch,yaw,.03);orbit.updateMatrixWorld(true);
   for(const aspect of [.8,1.0,1.28,1.38,2.0]){
    const camera=new PerspectiveCamera(aspect<1.1?36:30,aspect,.1,60);
    const distance=spatialFitDistance(f.radius*S,camera.fov,aspect);camera.position.set(5,3.1,8.4).setLength(distance);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
    for(const name of f.visible){
     const b=new Box3().setFromObject(scene.getObjectByName(name));
     // Axis-aligned world bounding corners can be conservatively larger than
     // rotated mesh, so test actual mesh positions instead of artificial corners.
     const group=scene.getObjectByName(name);
     group.traverse(m=>{if(!m.isMesh)return;const pos=m.geometry.attributes.position;
      for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/80))){
       const p=new Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).project(camera);
       assert.ok(Math.abs(p.x)<.90&&Math.abs(p.y)<.90,`${name} ${separation} ${aspect} ${p.x},${p.y}`);
      }});
     assert.ok(!b.isEmpty());
    }
   }
  }
 }
 assert.throws(()=>spatialFitDistance(1,30,0));
});
