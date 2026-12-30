import assert from 'node:assert/strict';import {test} from 'node:test';import {registerHooks} from 'node:module';
registerHooks({resolve(spec,context,next){if(spec==='./thermalEffusivity')return next(spec+'.ts',context);return next(spec,context)}});
const {finiteContact,finiteTemperature,scaledErfc,conductanceFromLog}=await import('../src/features/observable/thermalContactResistance.ts');
const {contact,contactMaterials,skin,diffusivity}=await import('../src/features/observable/thermalEffusivity.ts');
const close=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b} (tol ${tol})`);
test('scaled complementary error function stable against independent SciPy references',()=>{
 for(const [x,y] of [[0,1],[.1,.8964569799691268],[1,.427583576155807],[10,.05614099274382259],[100,.005641613782989433],[1e6,5.641895835474742e-7]])close(scaledErfc(x),y,Math.max(1e-14,y*1e-11));
 assert.throws(()=>scaledErfc(-1));assert.throws(()=>scaledErfc(Infinity));
});
test('independent finite contact oracle surface temperatures, flux, Q and profile',()=>{
 const values=[
 ['wood',100,1,31.242888197,23.884494339,735.839385751,813.302269419],
 ['copper',100,1,31.106237105,22.028159363,907.807774202,937.371120987],
 ['wood',500,1,30.059833747,26.829184153,1615.324797309,2261.454467309],
 ['copper',500,1,28.581207141,22.107714283,3236.746428888,3724.517021699],
 ['wood',1000,1,29.649753189,27.849897985,1799.855204605,2861.813644852],
 ['copper',1000,1,26.786616415,22.1642556,4622.36081482,5880.133750783],
 ['wood',10000,.1,29.304426485,28.709435792,5949.906932056,1090.8331504,31.999094385,22.000000003],
 ['wood',10000,1,29.188091912,28.998999160,1890.927523233,3673.64840916,31.272891782,22.341578662],
 ['wood',10000,2,29.172229039,29.038482754,1337.462849863,5240.401480313,30.797560002,23.154047002],
 ['copper',10000,.1,24.159973995,22.247011976,19129.620195113,3006.96436028,31.998017629,22.200729145],
 ['copper',10000,1,22.921940987,22.286018094,6359.22893352,11594.431921014,29.748105924,22.270211937],
 ['copper',10000,2,22.74274431,22.291663958,4510.803516152,16872.275585758,28.145430465,22.280433734]
 ];
 for(const [id,h,t,ts,to,q,Q,ps,po] of values){
  const m=contactMaterials[id],c=finiteContact(m,t,h);close(c.skinSurface,ts,2e-8);close(c.objectSurface,to,2e-8);close(c.flux,q,2e-5);close(c.energy,Q,2e-5);close(c.jump,c.skinSurface-c.objectSurface,1e-11);close(c.jump*h,c.flux,1e-9);
  if(ps!==undefined){close(finiteTemperature(c,skin,'skin',.0005),ps,2e-8);close(finiteTemperature(c,m,'object',.001),po,2e-8)}
 }
});
test('both profiles conserve energy, boundary gradients equal flux, derivative of Q is q',()=>{
 for(const m of Object.values(contactMaterials))for(const h of [100,1000,10000])for(const t of [.1,1,2]){
  const c=finiteContact(m,t,h),ideal=contact(m,t);assert.ok(c.energy<ideal.energy&&c.flux<ideal.flux&&c.jump>0);
  for(const [medium,side,init,sign] of [[skin,'skin',32,-1],[m,'object',22,1]]){
   const L=12*Math.sqrt(diffusivity(medium)*t),n=1800;let total=0;
   for(let i=0;i<n;i++)total+=(finiteTemperature(c,medium,side,(i+.5)*L/n)-init)*medium.C*L/n;
   close(total,sign*c.energy,c.energy*8e-6);
   const d=1e-8;const derivative=(-3*finiteTemperature(c,medium,side,0)+4*finiteTemperature(c,medium,side,d)-finiteTemperature(c,medium,side,2*d))/(2*d);
   close(-sign*medium.k*derivative,c.flux,Math.max(.001,c.flux*2e-6));
  }
  const dt=1e-5*t;close((finiteContact(m,t+dt,h).energy-finiteContact(m,t-dt,h).energy)/(2*dt),c.flux,c.flux*2e-6);
 }
});
test('zero and perfect-contact limits, reversed gradient, tiny conductance, input bounds',()=>{
 for(const m of Object.values(contactMaterials)){
  const z=finiteContact(m,1,0),hi=finiteContact(m,1,1e10),ideal=contact(m,1);assert.equal(z.energy,0);assert.equal(z.flux,0);assert.equal(z.skinSurface,32);assert.equal(z.objectSurface,22);assert.equal(finiteTemperature(z,skin,'skin',.0002),32);
  close(hi.skinSurface,ideal.temperature,1e-6);close(hi.objectSurface,ideal.temperature,1e-6);close(hi.energy,ideal.energy,.002);
  const tiny=finiteContact(m,1,1e-8);close(tiny.energy,1e-7,1e-16);assert.ok(finiteContact(m,1,500,22,32).energy<0);assert.equal(finiteContact(m,1,500,22,22).energy,0);
 }
 assert.equal(conductanceFromLog(2),100);assert.equal(conductanceFromLog(4),10000);
 assert.throws(()=>finiteContact(contactMaterials.wood,1,-1));assert.throws(()=>finiteContact(contactMaterials.wood,0,100));assert.throws(()=>finiteTemperature(finiteContact(contactMaterials.wood,1,100),skin,'skin',-1));
});
