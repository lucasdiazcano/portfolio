import {registerHooks} from 'node:module';
import {test} from 'node:test';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,n){return n(s==='./sceneLinearLightMix'?s+'.ts':s,c)}});
const {DOPPLER,DOPPLER_SPEEDS,DOPPLER_WIDTH:W,DOPPLER_HEIGHT:H,retardedSound,pressureProxy,receiver,pressureColor,pressureRaster}=await import('../src/features/observable/dopplerAcoustic.ts');
test('exact retarded observer frequency, travel residual, delayed closest passage and stationary control',()=>{
 const oracle=[[-.04,-.0578436255554,6.12036356550,552.135147072],[0,-.00609571980054,2.09083189158,437.157799887],[2/343,0,2,400],[.04,.0295879344219,3.57133849328,322.180452701]];
 for(const [t,tau,R,f] of oracle){const s=receiver(t,100);assert(Math.abs(s.tau-tau)<1e-12);assert(Math.abs(s.range-R)<1e-10);assert(Math.abs(s.frequency-f)<1e-8)}
 for(const v of DOPPLER_SPEEDS)for(let j=0;j<=120;j++){
  const t=-.06+.12*j/120,s=receiver(t,v),dt=1e-7,n=(receiver(t+dt,v).tau-receiver(t-dt,v).tau)/(2*dt);
  assert(Math.abs(DOPPLER.soundSpeed*(t-s.tau)-Math.hypot(-v*s.tau,DOPPLER.observerY))<1e-12);
  assert(Math.abs(n-s.frequency/DOPPLER.frequency)<1e-9);
  assert(s.delay>0&&s.tau<t);
  if(v===0)assert.equal(s.frequency,400);
 }
 assert.equal(pressureProxy(retardedSound(0,0,0,0)),null);
 assert(Math.abs(receiver(2/343,100).frequency-400)<1e-12);
 for(const v of DOPPLER_SPEEDS){const t=.01,cur=v*t,right=cur+2,left=cur-2,lf=(343-v)/400,lb=(343+v)/400;
  assert(Math.abs(retardedSound(right+lf,0,t,v).tau-retardedSound(right,0,t,v).tau+1/400)<1e-12);
  assert(Math.abs(retardedSound(left-lb,0,t,v).tau-retardedSound(left,0,t,v).tau+1/400)<1e-12);
 }
});
test('full native wave raster against direct retarded samples, fixed colors and stationary symmetry',()=>{
 const out=new Uint8ClampedArray(W*H*4),ref=new Uint8ClampedArray(out.length);
 for(const [t,v,mode] of [[-.04,100,'amplitude'],[.04,100,'phase'],[0,0,'amplitude']]){
  pressureRaster(t,v,mode,out);let max=0,changed=0;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const x=DOPPLER.xHalf*(2*(i+.5)/W-1),y=DOPPLER.yHalf*(1-2*(j+.5)/H);
   const value=pressureProxy(retardedSound(x,y,t,v),mode),rgb=value===null?[44,46,49]:pressureColor(value),k=(j*W+i)*4;ref.set([...rgb,255],k);
   for(let c=0;c<3;c++){const e=Math.abs(rgb[c]-out[k+c]);max=Math.max(max,e);if(e)changed++}
  }
  assert(max<=1,`palette error ${max}`);console.log({t,v,mode,max,changed});
  if(v===0)for(let j=0;j<H;j++)for(let i=0;i<W/2;i++){const k=(j*W+i)*4,l=(j*W+W-1-i)*4;assert.deepEqual(out.slice(k,k+4),out.slice(l,l+4))}
 }
});
