import test from 'node:test';
import assert from 'node:assert/strict';
import {measureMeshDelta,countMeshDelta,paintMeshDelta} from '../src/features/observable/meshDelta.ts';
const rgba=(...pixels)=>new Uint8ClampedArray(pixels.flatMap(rgb=>[...rgb,255]));
test('max absolute display-code difference, histogram, inclusive thresholds and sign symmetry',()=>{
 const a=rgba([0,20,30],[100,80,60],[255,10,2],[0,0,0],[180,180,180]);
 const b=rgba([8,20,30],[100,56,60],[207,10,2],[255,0,0],[180,180,180]);
 const r=measureMeshDelta(a,b);
 assert.deepEqual([...r.values],[8,24,48,255,0]);assert.equal(r.total,5);assert.equal(r.mean,67);
 assert.equal(countMeshDelta(r,8),4);assert.equal(countMeshDelta(r,24),3);assert.equal(countMeshDelta(r,48),2);
 assert.deepEqual(measureMeshDelta(b,a),r);assert.equal(r.histogram.reduce((x,y)=>x+y,0),5);
});
test('overlay excludes below-threshold pixels and assigns ordered legend bins',()=>{
 const r=measureMeshDelta(rgba([0,0,0],[0,0,0],[0,0,0],[0,0,0]),rgba([7,0,0],[8,0,0],[24,0,0],[48,0,0]));
 const p=paintMeshDelta(r,8);assert.deepEqual([...p.slice(0,4)],[0,0,0,0]);assert.deepEqual([...p.slice(4,7)],[102,220,234]);assert.deepEqual([...p.slice(8,11)],[255,224,153]);assert.deepEqual([...p.slice(12,15)],[255,151,83]);assert.equal(paintMeshDelta(r,48)[7],0);
});
test('invalid dimensions and nonopaque witnesses fail closed',()=>{
 assert.throws(()=>measureMeshDelta(new Uint8ClampedArray(),new Uint8ClampedArray()),RangeError);
 assert.throws(()=>measureMeshDelta(rgba([0,0,0]),rgba([0,0,0],[1,1,1])),RangeError);
 const a=rgba([0,0,0]);a[3]=100;assert.throws(()=>measureMeshDelta(a,rgba([0,0,0])),RangeError);
});
