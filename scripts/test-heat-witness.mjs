import assert from 'node:assert/strict';
import {test} from 'node:test';
import {heatProjection,heatLevelRadius,heatSource,endTime} from '../src/features/observable/heatWitness.ts';
test('Gaussian projected mass, angle, and covariance from the public reference',()=>{
 for(const mode of ['isotropic','anisotropic','diagonal']){
  const zero=heatProjection(mode,0);assert.equal(zero.ratio,1);
  assert.ok(Math.abs(zero.peak-1/(2*Math.PI*.0625))<1e-14);
  for(let k=0;k<=120;k++){const p=heatProjection(mode,k/100);
   assert.ok(p.major>=p.minor&&p.minor>0);assert.ok(Math.abs(p.peak*2*Math.PI*p.major*p.minor-1)<1e-12);
   assert.ok(Math.abs(p.major**2+p.minor**2-p.xx-p.yy)<1e-13);
  }
 }
 const a=heatProjection('anisotropic',endTime),iso=heatProjection('isotropic',endTime),d=heatProjection('diagonal',endTime);
 assert.ok(Math.abs(a.xx-.50716779127567)<1e-13);
 assert.ok(Math.abs(a.xy-.19470888375353135)<1e-13);
 assert.ok(Math.abs(a.yy-.34983280039663894)<1e-13);
 assert.equal(iso.ratio,1);assert.equal(d.xy,0);assert.ok(a.angle>.5);assert.ok(a.ratio>d.ratio);
 for(const mass of [.5,.9])assert.ok(Math.abs(1-Math.exp(-(heatLevelRadius(mass)**2)/2)-mass)<1e-15);
 assert.match(heatSource,/560ccaa528e90b90cf6559703c9edd01610609cc/);
 assert.throws(()=>heatProjection('anisotropic',Infinity));assert.throws(()=>heatProjection('anisotropic',-1));
});
