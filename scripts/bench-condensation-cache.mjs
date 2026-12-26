import {capsFor,dryPixels,paintCaps,prepareCaps,paintPreparedCaps} from '../src/features/observable/condensationOptics.ts';
import assert from 'node:assert/strict';
const median=arr=>arr.sort((a,b)=>a-b)[Math.floor(arr.length/2)];
const result=[];
for(const w of [240,390,760]){
 const h=Math.round(w*9/16),caps=capsFor(w,h),base=dryPixels(w,h),p=new Uint8ClampedArray(base.length),q=new Uint8ClampedArray(base.length),time=17.4;
 const c=prepareCaps(w,h,caps,time);assert.ok(c);
 for(let i=0;i<60;i++){const x=Math.sin(i),y=Math.cos(i);paintCaps(p,base,w,h,caps,time,x,y);paintPreparedCaps(q,base,c,x,y);assert.deepEqual(p,q)}
 const a=[],b=[],build=[];
 for(let i=0;i<100;i++){const x=Math.sin(i),y=Math.cos(i);for(const mode of (i%2?[1,0]:[0,1])){const t=performance.now();if(mode){paintPreparedCaps(q,base,c,x,y);b.push(performance.now()-t)}else{paintCaps(p,base,w,h,caps,time,x,y);a.push(performance.now()-t)}}}
 for(let i=0;i<15;i++){const t=performance.now();prepareCaps(w,h,caps,time);build.push(performance.now()-t)}
 result.push({w,h,baselineMs:median(a),cachedMs:median(b),buildMs:median(build),allocatedBytes:c.allocatedBytes,usedBytes:c.rows.byteLength});
}
console.log(JSON.stringify(result,null,2));
