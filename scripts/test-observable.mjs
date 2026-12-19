import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const ids=['identity','documentary','wiel','bbva','johnson','hipotecario','city','pipboy','archive'];
test('GLB manifests are original-sized, self-contained, valid and bounded',()=>{
  let bytes=0;
  for(const id of ids){
    const file=readFileSync(new URL(`../public/observable/${id}.glb`,import.meta.url));
    assert.equal(file.toString('ascii',0,4),'glTF',id);
    assert.equal(file.readUInt32LE(4),2);
    assert.equal(file.readUInt32LE(8),file.length);
    assert.ok(file.length<900_000,id);
    bytes+=file.length;
    const n=file.readUInt32LE(12), manifest=JSON.parse(file.toString('utf8',20,20+n));
    assert.ok(!manifest.extensionsRequired?.length,id);
    assert.ok(!manifest.cameras?.length,id);
    assert.ok(!manifest.buffers.some(x=>x.uri),id);
    assert.ok(!manifest.images?.some(x=>x.uri),id);
    assert.ok(manifest.meshes.length>1,id);
    const poster=readFileSync(new URL(`../public/observable/${id}.webp`,import.meta.url));
    assert.equal(poster.toString('ascii',8,12),'WEBP');
    assert.ok(poster.length<170_000,id);
  }
  assert.ok(bytes<4_200_000,String(bytes));
});
test('existing videos and four caption tracks remain present',()=>{
  for (const id of ['wiel','documentary-engine']) {
    assert.ok(readFileSync(new URL(`../public/demos/${id}-en.mp4`,import.meta.url)).length>1_000_000);
    for(const locale of ['en','es']) {
      const text=readFileSync(new URL(`../public/demos/${id}-${locale}.vtt`,import.meta.url),'utf8');
      assert.ok(text.startsWith('WEBVTT')&&text.includes('-->'));
    }
  }
});
