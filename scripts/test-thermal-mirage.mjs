import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MIRAGE,mirageProfile,airTemperature,traceMirage,sourcePoint,inferiorImages,mirageRaster} from '../src/features/observable/thermalMirage.ts';
const close=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t,`${a} vs ${b}`);
test('exact dry-air profile, straight and curved paths including ground termination',()=>{
 const p=mirageProfile(50);
 close(p.nt,1.0002734476487423,1e-14);close(p.ng,1.0002336038998363,1e-14);close(p.G,.000797077006464697,1e-13);
 close(p.critical,.5113989109367603,1e-10);close(airTemperature(0,50),70,1e-8);close(airTemperature(.1,50),20,1e-8);
 close(airTemperature(10,50),20,1e-8);close(airTemperature(.04,0),20,1e-8);
 const a=sourcePoint(-.45,400,50);assert.equal(a.kind,'plane');assert(a.inverted);
 close(a.y,1.831938124630,1e-7);close(a.turnX,159.77039659,1e-6);close(a.turnY,.0225702188,1e-8);close(a.entry,140.05347012,1e-7);close(a.exit,179.48732306,1e-6);
 const b=sourcePoint(-.55,400,50);assert.equal(b.kind,'ground');close(b.x,129.8174942554,1e-7);assert.equal(b.y,0);assert(!b.inverted);
 for(const [delta,x] of [[0,152.78560376],[20,155.40526865],[35,160.69368790]]){const q=sourcePoint(-.45,400,delta);assert.equal(q.kind,'ground');close(q.x,x,2e-6)}
 const before=sourcePoint(-.55,100,50);assert.equal(before.kind,'plane');assert(before.y>0);
 close(sourcePoint(-.45,200,50).y,.26110950,1e-7);close(sourcePoint(-.45,300,50).y,1.04652382,1e-7);
 const graze=sourcePoint(-p.critical,400,50);assert.equal(graze.kind,'ground');assert(!graze.inverted);
});
test('analytic ray invariant and interface continuity across parameter domain',()=>{
 for(let delta=1;delta<=50;delta++)for(const fraction of [.3,.7,.99,1.1,1.3]){
  const p=mirageProfile(delta),theta=-p.critical*fraction*Math.PI/180,entry=(MIRAGE.eye-MIRAGE.H)/(-Math.tan(theta));
  const q=traceMirage(theta,entry,p);close(q.y,MIRAGE.H,1e-12);
  const pre=traceMirage(theta,Math.max(0,entry-.001),p),post=traceMirage(theta,entry+.001,p);
  close((q.y-pre.y)/.001,(post.y-q.y)/.001,1e-6);
  for(const u of [.01,.1,1,2,5,10,20,30,60]){
   const x=entry+u,center=traceMirage(theta,x,p),l=traceMirage(theta,x-1e-3,p),r=traceMirage(theta,x+1e-3,p);
   if(center.kind!=='plane'||l.kind!=='plane'||r.kind!=='plane')continue;
   const slope=(r.y-l.y)/.002,n=Math.sqrt(p.ng*p.ng+p.G*Math.min(MIRAGE.H,center.y)),horizontal=n/Math.sqrt(1+slope*slope);
   close(horizontal,p.nt*Math.cos(theta),1e-9);
  }
 }
});
test('inverse branch is inverted, two paths share the same source point, no artificial ground reflection',()=>{
 close(inferiorImages(1.8,400,50)[0],-.444310926381,1e-8);
 for(let delta=0;delta<=50;delta++)for(const distance of [200,300,400]){
  const directAngle=Math.atan((1.8-MIRAGE.eye)/distance)*180/Math.PI;
  close(sourcePoint(directAngle,distance,delta).y,1.8,1e-12);
  const solutions=inferiorImages(1.8,distance,delta);
  if(delta===0)assert.deepEqual(solutions,[]);
  for(const a of solutions){
   const q=sourcePoint(a,distance,delta);assert.equal(q.kind,'plane');assert(q.inverted);assert(q.turnY>0);
   close(q.y,1.8,1e-9);assert(sourcePoint(a+.00001,distance,delta).y<sourcePoint(a-.00001,distance,delta).y);
  }
 }
 const x=sourcePoint(-.45,400,50,1.1),z=sourcePoint(-.45,400,50,-1.1);
 close(x.y,z.y,1e-12);close(x.lateral,-z.lateral,1e-12);close(x.lateral,400*Math.tan(1.1*Math.PI/180),1e-12);
 assert.throws(()=>mirageProfile(51));assert.throws(()=>traceMirage(NaN,400,mirageProfile(0)));
});
test('fixed raster cache is byte-identical to full ray tracing for representative states',()=>{
 for(const distance of [200,300,400])for(const delta of [0,20,35,50]){
  const a=mirageRaster(delta,distance),b=mirageRaster(delta,distance,undefined,true);
  assert.deepEqual(a,b);
 }
 const flat=mirageRaster(0,400),hot=mirageRaster(50,400);assert(hot.some((x,i)=>x!==flat[i]));
 // Rays entering the horizontal layer only in the lower part of the image.
 assert.deepEqual(flat.slice(0,640*150*4),hot.slice(0,640*150*4));
 assert.equal(hot.length,640*300*4);
});
