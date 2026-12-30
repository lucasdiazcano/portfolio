import assert from 'node:assert/strict';import {test} from 'node:test';import {registerHooks} from 'node:module';
registerHooks({resolve(spec,context,next){if(['./lensBench','./browserDiffraction','./browserDiffractionVisual','./browserBrownian','./browserBrownianVisual','./browserThermal','./browserThermalVisual','./browserMirageVisual','./browserRackVisual','./thermalMirage','./brownianTrap'].includes(spec))return next(spec+'.ts',context);return next(spec,context)}});
const {thermalState,thermalPoint,thermalTimeAt,thermalParameters,THERMAL_PLATE:P,THERMAL_TIMES}=await import('../src/features/observable/browserThermal.ts');
const {miniPlan}=await import('../src/features/observable/browserMiniFilm.ts');
const eq=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
test('independent oracle: exact modes, time, mean and variance',()=>{
 const rms=[9.695359715,9.319657890,8.589148430,7.298353439,4.967179899,2.450427634,.307939152];
 const corner=[52,50.24423658,47.18841405,43.30198859,38.19807128,33.64987986,30.43609054];
 for(const [i,time] of THERMAL_TIMES.entries()){
  const s=thermalState(time,.8);eq(s.alpha,1.12e-5,1e-15);eq(s.conductivity,28,1e-11);eq(s.rms,rms[i],1e-8);eq(thermalPoint(s,0,0).temperature,corner[i],1e-7);assert.equal(s.mean,30);
  let mean=0,var0=0;for(let y=0;y<40;y++)for(let x=0;x<50;x++){const p=thermalPoint(s,(x+.5)*P.length/50,(y+.5)*P.width/40).temperature;mean+=p;var0+=(p-30)**2;assert.ok(p>=8&&p<=52);}
  eq(mean/2000,30,1e-12);eq(var0/2000,s.variance,1e-10);
 }
 eq(thermalState(1200,0).rms,.794259931,1e-8);eq(thermalState(1200,1).rms,.242992642,1e-8);
});
test('zero flux at all four insulated boundaries and PDE finite differences',()=>{
 for(const t of [0,28,200,1200]){
  const s=thermalState(t,.8);
  for(let i=0;i<=20;i++){let f=i/20;eq(thermalPoint(s,0,f*P.width).flux[0],0,1e-9);eq(thermalPoint(s,P.length,f*P.width).flux[0],0,1e-9);eq(thermalPoint(s,f*P.length,0).flux[1],0,1e-9);eq(thermalPoint(s,f*P.length,P.width).flux[1],0,1e-9);}
  if(t===0)continue;
  for(const [x,y] of [[.032,.041],[.08,.067],[.14,.09]]){
   const h=1e-5,dt=.001,p=thermalPoint(s,x,y),v=(xx,yy)=>thermalPoint(s,xx,yy).temperature;
   const lap=(v(x+h,y)+v(x-h,y)+v(x,y+h)+v(x,y-h)-4*v(x,y))/(h*h);
   const deriv=(thermalPoint(thermalState(t+dt,.8),x,y).temperature-thermalPoint(thermalState(t-dt,.8),x,y).temperature)/(2*dt);
   eq(p.dt,s.alpha*p.laplacian,1e-13);eq(deriv,s.alpha*lap,2e-8);
   eq(p.flux[0],-s.conductivity*(v(x+h,y)-v(x-h,y))/(2*h),.001);eq(p.flux[1],-s.conductivity*(v(x,y+h)-v(x,y-h))/(2*h),.001);
  }
 }
});
test('film clock is monotone, continuous across six transitions, true diffusivity variation',()=>{
 let past=-1;for(let f=0;f<1440;f++){const t=thermalTimeAt(f);assert.ok(t>=past);past=t;}
 assert.equal(thermalTimeAt(0),0);assert.equal(thermalTimeAt(1439),1200);
 for(let b=1;b<6;b++)assert.equal(thermalTimeAt(b*240),thermalTimeAt(b*240-1));
 assert.ok(thermalParameters(0).alpha<thermalParameters(1).alpha);
 for(let j=0;j<=18;j++)for(let i=0;i<=30;i++)assert.ok(Number.isFinite(thermalPoint(thermalState(100,.8),(i/30)*P.length,(j/18)*P.width).temperature));
 assert.throws(()=>thermalTimeAt(1440));assert.throws(()=>thermalParameters(NaN));assert.throws(()=>thermalPoint(thermalState(0,.5),-1,0));
});
test('fifth recipe reviewed bilingual prompts, preserves prior four, fails closed',()=>{
 for(const [q,topic] of [['Why do two gray patches look different?','perception'],['How does a lens focus light?','focus'],['Why does light make fringes?','diffraction'],['What is Brownian motion?','brownian'],['Why does heat spread?','thermal'],['¿Por qué se propaga el calor?','thermal']]){
  for(const layout of ['wide','vertical']){const plan=miniPlan(q,layout,.8);assert.equal(plan.topic,topic);assert.equal(plan.beats.length,6);}
 }
 assert.throws(()=>miniPlan('explain any topic','wide',.8));
});
