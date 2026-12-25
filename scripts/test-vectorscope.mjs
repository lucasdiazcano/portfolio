import test from 'node:test';
import assert from 'node:assert/strict';
import {VECTOR_BINS,VECTOR_NEUTRAL_RADIUS,vectorscope,chroma709,vectorPoint,vectorRaster} from '../src/app/[locale]/components/demos/vectorscope.ts';
function reference(a,w,h,bins=VECTOR_BINS){
 const counts=new Uint32Array(bins*bins);
 let cbSum=0,crSum=0,chromaSum=0,chroma2Sum=0,neutralCount=0;
 // Independent normalized RGB formula; exact rational cross-multiply
 // for nearest-center tie and histogram boundary decisions.
 for(let i=0;i<a.length;i+=4){
  const R=a[i]/255,G=a[i+1]/255,B=a[i+2]/255,Y=.2126*R+.7152*G+.0722*B;
  const cb=(B-Y)/(2*(1-.0722)),cr=(R-Y)/(2*(1-.2126)),mag=Math.hypot(cb,cr);
  cbSum+=cb;crSum+=cr;chromaSum+=mag;chroma2Sum+=mag*mag;neutralCount+=Number(mag<=VECTOR_NEUTRAL_RADIUS);
  const yNum=(2126*a[i]+7152*a[i+1]+722*a[i+2]);
  const index=(num,den)=>Number((BigInt(2*num+den)*BigInt(bins-1)+BigInt(den))/BigInt(2*den));
  counts[index(10000*a[i]-yNum,2*7874*255)*bins+index(10000*a[i+2]-yNum,2*9278*255)]++;
 }
 const n=w*h;
 return {counts,total:n,meanCb:cbSum/n,meanCr:crSum/n,meanChroma:chromaSum/n,rmsChroma:Math.sqrt(chroma2Sum/n),neutralCount,occupiedBins:counts.filter(v=>v>0).length};
}
test('BT709 full-range primaries, secondaries and exact neutral axis',()=>{
 const cube=[[0,0,0],[255,255,255],[255,0,0],[0,255,255],[0,0,255],[255,255,0]];
 assert.deepEqual(chroma709(127,127,127),{cb:0,cr:0});
 const red=chroma709(255,0,0),cyan=chroma709(0,255,255),blue=chroma709(0,0,255),yellow=chroma709(255,255,0);
 assert.equal(red.cr,.5);assert.equal(cyan.cr,-.5);assert.equal(blue.cb,.5);assert.equal(yellow.cb,-.5);
 assert.equal(red.cb,-cyan.cb);assert.equal(blue.cr,-yellow.cr);
 assert.deepEqual(vectorPoint(0,0),{x:50,y:50});assert.equal(vectorPoint(0,.5).y,0);
 const a=Uint8Array.from(cube.flatMap(v=>[...v,255])),d=vectorscope(a,6,1);
 assert.equal(d.total,6);assert.equal(d.neutralCount,2);assert.equal(d.occupiedBins,5);
});
test('independent exact count conservation and signed statistics',()=>{
 for(const [w,h,bins]of[[17,9,129],[97,53,257],[19,17,3],[1280,720,129]]){
  let seed=518;const a=Uint8Array.from({length:w*h*4},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24});
  const x=vectorscope(a,w,h,bins),y=reference(a,w,h,bins);
  assert.deepEqual(x.counts,y.counts);
  assert.equal(x.counts.reduce((a,b)=>a+b,0),w*h);
  assert.equal(x.neutralCount,y.neutralCount);assert.equal(x.occupiedBins,y.occupiedBins);
  for(const k of ['meanCb','meanCr','meanChroma','rmsChroma'])assert.ok(Math.abs(x[k]-y[k])<1e-12,k);
  assert.equal(x.neutralFraction,x.neutralCount/x.total);
 }
});
test('fixed population transfer and correct raster orientation',()=>{
 const bins=129,a=Uint8Array.from([255,0,0,255,0,0,255,255,127,127,127,255,127,127,127,255]);
 const d=vectorscope(a,4,1,bins),r=vectorRaster(d);
 const red=chroma709(255,0,0),blue=chroma709(0,0,255);
 const loc=(cb,cr)=>((bins-1-Math.round((cr+.5)*(bins-1)))*bins+Math.round((cb+.5)*(bins-1)))*4;
 assert.equal(Math.floor(loc(red.cb,red.cr)/4/bins),0);
 assert.ok(r[loc(red.cb,red.cr)]>6);assert.ok(r[loc(blue.cb,blue.cr)]>6);
 assert.ok(r[loc(0,0)]>r[loc(red.cb,red.cr)]);
 assert.equal(r[loc(0,0)+3],255);assert.equal(r.length,bins*bins*4);
 const doubled=Uint8Array.from([...a,...a]),d2=vectorscope(doubled,8,1,bins);
 assert.deepEqual(vectorRaster(d2),r);
});
test('invalid shapes, codes and geometry are rejected',()=>{
 assert.throws(()=>vectorscope(new Uint8Array(12),2,2));
 assert.throws(()=>vectorscope(new Uint8Array(16),2,2,128));
 assert.throws(()=>vectorscope(new Uint8Array(16),2,2,259));
 assert.throws(()=>chroma709(-1,0,0));assert.throws(()=>vectorPoint(.51,0));
});
