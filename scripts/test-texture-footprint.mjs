import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TEXTURE_CAMERA,DEFAULT_PIXEL,CROP_SIZE,projectTexel,pixelFootprint,filterProbes,referenceProbes,cropBounds,displayedPixel,pickedPixel} from '../src/features/observable/textureFootprint.ts';
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<=t,`${a} vs ${b}`);
test('exact generator projection, singular dimensions and anisotropic sample positions',()=>{
 const f=pixelFootprint(DEFAULT_PIXEL,17);
 near(f.center[0],70.48043989770265);near(f.center[1],6871.37069949881);
 near(f.major,83.21767541224642);near(f.minor,7.840878590346377);near(f.ratio,10.613310033228077);
 near(f.area,652.5444747222532);near(f.mipLod,6.378818083846047);near(f.anisoLod,2.971015321039159);assert.equal(f.count,11);
 for(const [pixel,pitch,major,minor,area,count] of [
  [[320,0],17,141.94564075587505,10.2404247202123,1453.7538318151194,14],
  [[320,399],17,2.811621075091445,1.4412366571942745,4.052220756065974,2],
  [[0,0],17,150.55426345,9.654882,1453.75383182,16],
  [[639,399],30,1.63681601,.97449778,1.59507521,2],
  [[639,399],55,.88983978,.71259686,.63409719,1],
 ]){const q=pixelFootprint(pixel,pitch);near(q.major,major,2e-6);near(q.minor,minor,2e-6);near(q.area,area,2e-6);assert.equal(q.count,count)}
 const p=filterProbes(f,'anisotropic');assert.equal(p.probes.length,11);
 for(let i=0;i<p.probes.length;i++){
  const q=p.probes[i],d=((i+.5)/11-.5)*f.major;near(q[0],d*Math.cos(f.angle));near(q[1],d*Math.sin(f.angle));near(q[0]+p.probes[10-i][0],0);near(q[1]+p.probes[10-i][1],0);
 }
 assert.equal(filterProbes(f,'nearest').texelCenters.length,1);assert.equal(filterProbes(f,'bilinear').texelCenters.length,4);assert.equal(filterProbes(f,'mip').probes.length,1);
 const q=pixelFootprint([320,399],55);assert.equal(filterProbes(q,'anisotropic').lod,0);assert.equal(filterProbes(q,'mip').lod,0);
});
test('independent finite differences match analytic Jacobian and exact projected corners',()=>{
 for(const pitch of [17,30,55])for(let x=0;x<640;x+=29)for(let y=0;y<400;y+=17){
  const f=pixelFootprint([x,y],pitch),eps=1e-3,cx=x+.5,cy=y+.5,L=projectTexel(cx-eps,cy,pitch),R=projectTexel(cx+eps,cy,pitch),B=projectTexel(cx,cy-eps,pitch),T=projectTexel(cx,cy+eps,pitch);
  const jac=[(R[0]-L[0])/(2*eps),(T[0]-B[0])/(2*eps),(R[1]-L[1])/(2*eps),(T[1]-B[1])/(2*eps)];
  jac.forEach((q,i)=>near(q,f.jacobian[i],2e-6));
  near(f.major*f.minor,Math.abs(f.jacobian[0]*f.jacobian[3]),1e-9);
  const coords=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(p=>projectTexel(...p,pitch));
  f.corners.forEach((p,i)=>{near(p[0]+f.center[0],coords[i][0]);near(p[1]+f.center[1],coords[i][1])});
  const diagonal=(a,b,c)=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
  near(f.area,diagonal(coords[0],coords[1],coords[2])+diagonal(coords[0],coords[2],coords[3]),1e-8);
  const a=filterProbes(f,'anisotropic');assert(a.probes.length>=1&&a.probes.length<=16);
  near(a.lod,Math.log2(Math.max(1,f.minor,f.major/a.probes.length)));
 }
});
test('reference exact 16x16 subpixel rays lie inside projected pixel polygon',()=>{
 for(const pitch of [17,30,55])for(const pixel of [[0,0],[320,20],[80,20],[639,399]]){
  const f=pixelFootprint(pixel,pitch),points=referenceProbes(pixel,pitch,f);assert.equal(points.length,256);
  points.forEach((q,i)=>{
   const p=projectTexel(pixel[0]+(i%16+.5)/16,pixel[1]+(Math.floor(i/16)+.5)/16,pitch);
   near(q[0]+f.center[0],p[0]);near(q[1]+f.center[1],p[1]);
   const cross=f.corners.map((a,j)=>{const b=f.corners[(j+1)%4];return(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])});
   assert(cross.every(x=>x>=-1e-10)||cross.every(x=>x<=1e-10));
  });
 }
});
test('crop stays native and pointer inversion matches existing full and far zoom',()=>{
 for(const pixel of [[0,0],[639,399],[320,20],[80,200],[100,150],[320,350]]){
  const c=cropBounds(pixel);assert(c.x>=0&&c.y>=0&&c.x+CROP_SIZE<=TEXTURE_CAMERA.width&&c.y+CROP_SIZE<=TEXTURE_CAMERA.height);
  assert(pixel[0]>=c.x&&pixel[0]<c.x+CROP_SIZE&&pixel[1]>=c.y&&pixel[1]<c.y+CROP_SIZE);
  for(const zoom of [false,true])assert.deepEqual(pickedPixel(...displayedPixel(pixel,zoom),zoom),pixel);
 }
 assert.throws(()=>pixelFootprint([640,0],17));assert.throws(()=>pixelFootprint([1.5,0],17));assert.throws(()=>pixelFootprint([0,0],90));
});
