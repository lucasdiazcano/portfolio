import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url));
test('public spatial fixture matches its validation record and contains only embedded data',()=>{
 const bytes=read('public/observable/spatial.glb');
 const v=JSON.parse(read('public/observable/spatial/validation.json'));
 assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);
 assert.equal(bytes.length,v.sizeBytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),v.sha256);
 const g=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 assert.equal(g.meshes.length,v.meshes);assert.equal(g.materials.length,v.materialCount);
 assert.deepEqual(g.scenes[g.scene??0].nodes.map(i=>g.nodes[i].name).sort(),[...v.components].sort());
 let triangles=0,vertices=0;for(const mesh of g.meshes)for(const p of mesh.primitives){assert.equal(p.mode??4,4);triangles+=g.accessors[p.indices].count/3;vertices+=g.accessors[p.attributes.POSITION].count;}
 assert.equal(triangles,v.triangles);assert.equal(vertices,v.vertices);assert.ok(g.buffers.every(b=>!b.uri));assert.ok((g.images??[]).every(b=>!b.uri));
 assert.deepEqual(v,JSON.parse(read('src/features/observable/generated/spatialValidation.json')));assert.ok(v.triangles>30000&&v.triangles<60000);assert.equal(v.degenerateFaces,0);assert.equal(v.invalidIndices,0);
 assert.equal(v.internalValidation,'passed');assert.match(v.khronosValidator,/not run/);
});
test('scanner has four actual local fallback posters and uses the shared exhibit',()=>{
 for(const mode of ['material','topology','components','bounds']){const img=read('public/observable/spatial/'+mode+'.webp');assert.equal(img.toString('ascii',8,12),'WEBP');assert.ok(img.length<120000);}
 const ui=read('src/features/observable/SpatialScan.tsx').toString();
 assert.match(ui,/<Exhibit id="spatial"/);assert.match(ui,/aria-pressed/);assert.doesNotMatch(ui,/<canvas|WebGLRenderer/);
 const draw=read('src/features/observable/spatialScanExhibit.ts').toString();assert.match(draw,/wireframe:true/);assert.match(draw,/Box3Helper/);assert.match(draw,/\.dispose\(/);
});
test('spatial camera is a shared native gallery-to-case exhibit and retains a scoped viewing pose',()=>{
 const home=read('src/app/[locale]/page.tsx').toString(),archive=read('src/app/[locale]/projects/page.tsx').toString(),ui=read('src/features/observable/SpatialScan.tsx').toString(),runtime=read('src/features/observable/renderField.ts').toString();
 for(const route of [home,archive]){assert.match(route,/<Exhibit id="spatial"[^>]+poster="\/observable\/spatial\/material.webp"/);assert.match(route,/href=\{spatial.route\} data-art-flight="spatial"/);}
 assert.match(ui,/data-observable-panel data-stage=\{stage\}/);assert.match(ui,/view="case"/);
 assert.match(runtime,/spatial: \/\^/);assert.match(runtime,/id==='spatial' && spatialSeat!==el/);assert.match(runtime,/if\(id==='spatial'&&!fixedSpatial\)spatialRotation=manual/);
 assert.match(runtime,/Never intercept, await, or rewrite the native link/);
});
