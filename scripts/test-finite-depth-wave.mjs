import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finiteWave,orbitalAxes,waveParticle,surfaceElevation,ORBIT_WAVELENGTHS,DEPTH_RATIOS} from '../src/features/observable/finiteDepthWave.ts';
test('finite-depth frequencies and group velocity match independent dispersion oracle',()=>{
 const w=finiteWave(17.2,.25);
 assert(Math.abs(w.omega-80.8952556787)<1e-9);
 assert(Math.abs(w.phase-.2214479328)<1e-9);
 assert(Math.abs(w.group-.2511088529)<1e-9);
 const deep=finiteWave(17.2,1);
 assert(Math.abs(deep.group-.2307633947)<1e-9);
 // Group derivative independently at fixed physical depth h
 for(const lambda of ORBIT_WAVELENGTHS)for(const depth of DEPTH_RATIOS){
  const w=finiteWave(lambda,depth),dk=w.k*1e-5;
  const omega=k=>finiteWave(2*Math.PI/k*1000,w.h*k/(2*Math.PI)).omega;
  assert(Math.abs((omega(w.k+dk)-omega(w.k-dk))/(2*dk)-w.group)<1e-8);
  assert(w.a/w.h<=.025+1e-15&&w.a*w.k<=.05+1e-15);
  assert(w.a*w.k*Math.cosh(w.k*w.h)/Math.sinh(w.k*w.h)<.1);
 }
});
test('closed linear orbits, surface kinematic condition, incompressibility and impermeable bed',()=>{
 for(const l of ORBIT_WAVELENGTHS)for(const depth of DEPTH_RATIOS){const w=finiteWave(l,depth),x=w.lambda*.314,t=.8;
  assert.equal(orbitalAxes(w,-w.h).vertical,0);assert.equal(waveParticle(w,x,-w.h,t).v,0);
  assert(Math.abs(orbitalAxes(w,0).vertical-w.a)<1e-15);
  assert(Math.abs(orbitalAxes(w,-w.h/2).vertical/orbitalAxes(w,-w.h/2).horizontal-Math.tanh(w.k*w.h/2))<1e-14);
  for(const z of [-w.h,-w.h/2,0]){const p=waveParticle(w,x,z,t),q=waveParticle(w,x,z,t+2*Math.PI);assert(Math.abs(p.dx-q.dx)+Math.abs(p.dz-q.dz)<1e-14);
   const dt=1e-7,A=waveParticle(w,x,z,t-dt*w.omega),B=waveParticle(w,x,z,t+dt*w.omega);assert(Math.abs((B.dx-A.dx)/(2*dt)-p.u)<1e-8);assert(Math.abs((B.dz-A.dz)/(2*dt)-p.v)<1e-8);}
  const d=w.lambda*1e-6,z=-w.h/2;
  const ux=(waveParticle(w,x+d,z,t).u-waveParticle(w,x-d,z,t).u)/(2*d),vz=(waveParticle(w,x,z+d,t).v-waveParticle(w,x,z-d,t).v)/(2*d);
  assert(Math.abs(ux+vz)<1e-6);
  const dt=1e-7,eta=(surfaceElevation(w,x,t+dt*w.omega)-surfaceElevation(w,x,t-dt*w.omega))/(2*dt);
  assert(Math.abs(eta-waveParticle(w,x,0,t).v)<1e-8);
 }
});
