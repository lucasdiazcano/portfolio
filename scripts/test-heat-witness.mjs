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

import {heatCamera,heatTensor,heatVolumeProjection} from '../src/features/observable/heatWitness.ts';
test('rotatable 3D Gaussian marginal recovers original XY projection and isotropic invariance',()=>{
 for(const mode of ['isotropic','anisotropic','diagonal']) {
  const d=heatTensor(mode);assert.ok(Math.abs(d[0][0]+d[1][1]+d[2][2]-(.28+.065+.018))<1e-12);
  const a=heatProjection(mode,1.2),b=heatVolumeProjection(mode,1.2,heatCamera(0,0));
  for(const k of ['xx','xy','yy','peak','ratio','angle'])assert.ok(Math.abs(a[k]-b[k])<1e-12,k);
  for(const yaw of [-2,0,1,2])for(const pitch of [-.7,0,.7]){
   const c=heatVolumeProjection(mode,1.2,heatCamera(yaw,pitch));
   assert.ok(c.conditionalVariance>0);
   assert.ok(Math.abs(c.peak*2*Math.PI*Math.sqrt(c.xx*c.yy-c.xy*c.xy)-1)<1e-12);
   if(mode==='isotropic')assert.ok(Math.abs(c.ratio-1)<1e-12);
  }
 }
});

import {heatFlux,heatFluxLines} from '../src/features/observable/heatWitness.ts';
test('instantaneous heat flux agrees with independent finite difference gradient',()=>{
 for(const mode of ['isotropic','anisotropic','diagonal'])for(const t of [.0,.45,1.2]){
  const p=[.16,-.24,.12],h=1e-5,d=heatTensor(mode),grad=p.map((_,i)=>{
   const plus=[...p],minus=[...p];plus[i]+=h;minus[i]-=h;return (heatFlux(mode,t,plus).density-heatFlux(mode,t,minus).density)/(2*h);
  });
  const exact=heatFlux(mode,t,p).flux;
  for(let j=0;j<3;j++)assert.ok(Math.abs(exact[j]+d[j].reduce((a,b,k)=>a+b*grad[k],0))<1e-7);
  for(const line of heatFluxLines(mode,t)){
   assert.ok(line.length>2);
   for(let i=1;i<line.length;i++){
    const a=line[i-1].point,b=line[i].point;
    assert.ok(heatFlux(mode,t,b).q>heatFlux(mode,t,a).q);
    assert.ok(line[i].strength>=0);
   }
  }
 }
});

import { readFileSync } from 'node:fs';
test('initial exact heat views have native static WebP previews and wipe preserves both layers',()=>{
 const source=readFileSync(new URL('../src/features/observable/HeatWitness.tsx',import.meta.url),'utf8');
 for(const mode of ['isotropic','anisotropic','diagonal']){
   const buf=readFileSync(new URL('../public/images/heat/'+mode+'.webp',import.meta.url));
   assert.equal(buf.toString('ascii',0,4),'RIFF');
   assert.equal(buf.toString('ascii',8,12),'WEBP');
   assert.ok(buf.length<60_000);
 }
 assert.match(source,/clipPath:/);
 assert.match(source,/data-ready|dataset\.ready/);
 assert.match(source,/Comparison divider/);
 assert.match(source,/if\(playing\)return/);
});
