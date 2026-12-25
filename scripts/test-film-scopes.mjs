import test from 'node:test';
import assert from 'node:assert/strict';
import {filmScopes,displayCode,columnStats,scopeRaster} from '../src/app/[locale]/components/demos/filmScopes.ts';
function reference(a,w,h,bins){
 const out=new Uint32Array(bins*256*4);
 for(let c=0;c<4;c++)for(let x=0;x<w;x++)for(let y=0;y<h;y++){
  const p=(y*w+x)*4;
  const v=c===0?Math.round(.2126*a[p]+.7152*a[p+1]+.0722*a[p+2]):a[p+c-1];
  out[(c*bins+Math.floor(x*bins/w))*256+v]++;
 }
 return out;
}
test('display-referred code primaries and endpoints',()=>{
 assert.deepEqual([[0,0,0],[255,255,255],[255,0,0],[0,255,0],[0,0,255]].map(v=>displayCode(...v)),[0,255,54,182,18]);
});
test('exact independent reference and mass closure including unequal bin populations',()=>{
 for(const [w,h,b] of [[1280,720,128],[17,9,11],[19,17,3],[257,7,128]]){
  let seed=12;const a=Uint8Array.from({length:w*h*4},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24});
  const d=filmScopes(a,w,h,b);assert.deepEqual(d.counts,reference(a,w,h,b));
  for(let c=0;c<4;c++)assert.equal(d.counts.slice(c*b*256,(c+1)*b*256).reduce((x,y)=>x+y,0),w*h);
 }
});
test('full-height quantiles and fixed occupancy raster',()=>{
 const a=new Uint8Array([0,0,0,255, 50,50,50,255, 255,255,255,255, 100,100,100,255]);
 const s=filmScopes(a,2,2,2);
 assert.deepEqual(columnStats(s,0,0),[0,0,255]);assert.deepEqual(columnStats(s,1,1),[50,50,100]);
 assert.equal(s.low,1);assert.equal(s.high,1);assert.equal(s.mean,101.25);
 const raster=scopeRaster(s,0);assert.equal(raster.length,2*256*4);
 assert.ok(raster[(255*2)*4]>raster[(128*2)*4]);assert.equal(raster[3],255);
});
test('invalid shapes and columns fail closed',()=>{
 assert.throws(()=>filmScopes(new Uint8Array(12),2,2,2));
 assert.throws(()=>filmScopes(new Uint8Array(16),2,2,3));
 assert.throws(()=>columnStats(filmScopes(new Uint8Array(16),2,2,2),2,0));
});
