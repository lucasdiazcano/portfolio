import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';import {existsSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context);}});
const {dispersion,crossoverMm,WAVELENGTHS,WATER,packetCenter,frameAtPlayback,CENTROIDS_M}=await import('../src/features/observable/capillaryWave.ts');
const mid=dispersion(crossoverMm);assert.ok(Math.abs(mid.phase-mid.group)<1e-12);assert.ok(Math.abs(mid.capillaryFraction-.5)<1e-12);
for(const lambda of [3,5,17.2,60,100]){const d=dispersion(lambda),h=.001;const w=k=>Math.sqrt(WATER.g*k+WATER.surfaceTension/WATER.density*k**3);assert.ok(Math.abs((w(d.k+h)-w(d.k-h))/(2*h)-d.group)<1e-8);assert.ok(d.capillaryFraction>0&&d.capillaryFraction<1);}
assert.ok(dispersion(5).group>dispersion(60).group);assert.ok(dispersion(5).group>dispersion(5).phase);assert.ok(dispersion(60).group<dispersion(60).phase);assert.throws(()=>dispersion(0));assert.throws(()=>dispersion(NaN));console.log('verified:',WAVELENGTHS.map(dispersion));

for(let i=0;i<3;i++){assert(Math.abs(packetCenter(i,null).positionM-CENTROIDS_M[i])<1e-9);assert.equal(packetCenter(i,null).timeS,.35);assert(Math.abs(packetCenter(i,0).positionM+.15946918)<1e-7);assert.equal(packetCenter(i,119).timeS,.5);assert(packetCenter(i,119).positionM>packetCenter(i,0).positionM);}
assert.equal(frameAtPlayback(0),0);assert.equal(frameAtPlayback(5),119);assert.equal(frameAtPlayback(2),48);assert.throws(()=>frameAtPlayback(NaN));assert.throws(()=>packetCenter(3,0));
