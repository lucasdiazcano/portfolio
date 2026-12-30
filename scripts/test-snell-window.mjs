import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {WATER_IOR,AIR_IOR,CRITICAL_RAD,CRITICAL_DEG,DISK_RADIUS,WINDOW_DEPTHS,snellRay,surfaceFootprint,renderSnellWindow} from '../src/features/observable/snellWindow.ts';

test('Snell angle, Fresnel normal incidence, TIR and index-matched control',()=>{
 assert.ok(Math.abs(CRITICAL_RAD-Math.asin(1/WATER_IOR))<1e-14);
 assert.ok(Math.abs(CRITICAL_DEG-48.60662639169028)<1e-10);
 assert.ok(Math.abs(DISK_RADIUS-CRITICAL_DEG/90)<1e-14);
 const normal=snellRay(0),expected=((WATER_IOR-AIR_IOR)/(WATER_IOR+AIR_IOR))**2;
 assert.ok(Math.abs(normal.reflected-expected)<1e-14);
 assert.equal(normal.thetaOut,0);
 assert.ok(snellRay(CRITICAL_RAD+1e-8).tir);
 assert.equal(snellRay(CRITICAL_RAD+1e-8).transmitted,0);
 assert.equal(snellRay(CRITICAL_RAD+1e-8).thetaOut,null);
 assert.ok(snellRay(CRITICAL_RAD-1e-8).reflected>.998);
 assert.deepEqual(snellRay(Math.PI/2,1,1),{thetaOut:Math.PI/2,reflected:0,transmitted:1,tir:false});
});
test('1001 angular ray samples preserve Snell and unpolarized Fresnel power',()=>{
 for(let i=0;i<=1000;i++){
  const theta=i*Math.PI/2000,r=snellRay(theta),c=snellRay(theta,1,1);
  assert.ok(Math.abs(r.reflected+r.transmitted-1)<1e-15);
  assert.equal(c.reflected,0);assert.equal(c.transmitted,1);
  if(r.thetaOut!==null){
   assert.ok(Math.abs(WATER_IOR*Math.sin(theta)-AIR_IOR*Math.sin(r.thetaOut))<1e-13);
   // Independent angular Fresnel equations, with separate normal limit.
   if(i>0){const rs=(Math.sin(theta-r.thetaOut)/Math.sin(theta+r.thetaOut))**2;
    const rp=(Math.tan(theta-r.thetaOut)/Math.tan(theta+r.thetaOut))**2;
    assert.ok(Math.abs(r.reflected-(rs+rp)/2)<1e-12);}
  }else assert.equal(r.reflected,1);
 }
});
test('physical projected radius varies linearly with depth; angular size invariant',()=>{
 for(const d of WINDOW_DEPTHS)assert.ok(Math.abs(surfaceFootprint(d)-d/Math.sqrt(WATER_IOR**2-1))<1e-12);
 assert.throws(()=>surfaceFootprint(3));assert.throws(()=>snellRay(NaN));assert.throws(()=>snellRay(-1));assert.throws(()=>snellRay(0,0,1));
});
function paeth(a,b,c){
 const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);
 return da<=db&&da<=dc?a:db<=dc?b:c;
}
// Standard non-interlaced RGB 8-bit PNG decoder, independent of Pillow.
function rawPng(path){
 const f=readFileSync(new URL('../public/observable/snell-window/'+path,import.meta.url));
 assert.equal(f.subarray(1,4).toString(),'PNG');let off=8,w=0,h=0,parts=[];
 while(off<f.length){const len=f.readUInt32BE(off),kind=f.toString('ascii',off+4,off+8),data=f.subarray(off+8,off+8+len);off+=12+len;if(kind==='IHDR'){w=data.readUInt32BE();h=data.readUInt32BE(4);assert.equal(data[8],8);assert.equal(data[9],2);assert.equal(data[12],0)}if(kind==='IDAT')parts.push(data);if(kind==='IEND')break}
 const filtered=inflateSync(Buffer.concat(parts)),stride=w*3,pixels=Buffer.alloc(w*h*3);
 for(let y=0;y<h;y++){const row=y*stride,source=y*(stride+1),filter=filtered[source];for(let x=0;x<stride;x++){const a=x>=3?pixels[row+x-3]:0,b=y?pixels[row+x-stride]:0,c=y&&x>=3?pixels[row+x-stride-3]:0;
 const pred=[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter];assert.notEqual(pred,undefined);pixels[row+x]=(filtered[source+1+x]+pred)&255}}
 return {w,h,pixels};
}
test('all 4 original PNGs exactly reproduce computed 480×480 RGB rays',()=>{
 const air=rawPng('air.png');assert.equal(air.w,480);assert.equal(air.h,480);
 assert.deepEqual(air.pixels,Buffer.from(renderSnellWindow(480,'air',1)));
 for(const d of WINDOW_DEPTHS){const f=rawPng('water-'+String(d).replace('.','-')+'.png');assert.equal(f.w,480);assert.equal(f.h,480);assert.deepEqual(f.pixels,Buffer.from(renderSnellWindow(480,'water',d)))}
});
