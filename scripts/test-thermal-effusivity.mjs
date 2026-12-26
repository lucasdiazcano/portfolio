import assert from 'node:assert/strict';
import {test} from 'node:test';
import {contact,contactMaterials,skin,temperature,diffusivity,initialSkin,initialObject,erfc} from '../src/features/observable/thermalEffusivity.ts';
const close=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`);
test('published representative properties reproduce reference values',()=>{
 const w=contact(contactMaterials.wood,2),c=contact(contactMaterials.copper,2);
 close(w.temperature,29.133896,1e-6);close(c.temperature,22.305442,1e-6);
 close(w.energy,5351.355,.002);close(c.energy,18100.885,.002);
 close(c.energy/w.energy,3.3824,1e-4);
});
test('two sides have equal and opposite integrated heat; flux is derivative of energy',()=>{
 for(const m of Object.values(contactMaterials))for(const t of [.1,.3,1,2]){
  const q=contact(m,t);for(const [mm,init,sign] of [[skin,initialSkin,-1],[m,initialObject,1]]){
   const L=12*Math.sqrt(diffusivity(mm)*t),n=10000;let k=0;
   for(let i=0;i<n;i++)k+=(temperature(L*(i+.5)/n,t,mm,init,q.temperature)-init)*mm.C*L/n;
   close(k,sign*q.energy,q.energy*1e-5);
  }
  const eps=1e-5;close((contact(m,t+eps).energy-contact(m,t-eps).energy)/(2*eps),q.flux,q.flux*1e-7);
  close(temperature(0,t,m,initialObject,q.temperature),q.temperature,1e-12);
 }
});
test('erfc reference and monotonic temperature profiles with limiting cases',()=>{
 close(erfc(0),1,0);close(erfc(1),.1572992071,1.5e-7);close(erfc(2),.00467773498,1.5e-7);
 for(const m of Object.values(contactMaterials)){const t=1,q=contact(m,t);let p=q.temperature;for(let i=1;i<=500;i++){let a=temperature(i*1e-4,t,m,22,q.temperature);assert.ok(a<=p+1e-12&&a>=22);p=a}
 const e=contact(m,1,22,22);assert.equal(e.flux,0);assert.equal(e.energy,0);close(e.temperature,22,1e-12);assert.ok(contact(m,1,22,32).energy<0)}
});
test('invalid contact or depth is rejected',()=>{for(const t of [0,-1,NaN,Infinity])assert.throws(()=>contact(contactMaterials.wood,t));assert.throws(()=>contact({k:-1,C:1},1));assert.throws(()=>temperature(-1,1,skin,32,30));assert.throws(()=>erfc(-1))});
