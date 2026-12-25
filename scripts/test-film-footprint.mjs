import assert from 'node:assert/strict';
import test from 'node:test';
import {reflectance,footprintReflectance,integratedRGB,integratedFootprintRGB} from '../src/features/observable/thinFilm.ts';

function quadrature(n){
 const roots=[],weights=[];
 for(let i=1;i<=n;i++){
  let x=Math.cos(Math.PI*(i-.25)/(n+.5));let dp=0;
  for(let k=0;k<15;k++){
   let p0=1,p1=x;
   for(let j=2;j<=n;j++){const p=((2*j-1)*x*p1-(j-1)*p0)/j;p0=p1;p1=p;}
   dp=n*(x*p1-p0)/(x*x-1);const step=p1/dp;x-=step;if(Math.abs(step)<1e-15)break;
  }
  roots.push(x*.5);weights.push(1/((1-x*x)*dp*dp));
 }
 return {roots,weights};
}
const {roots,weights}=quadrature(128);
function ref(nm,h,mu,dx,dy){
 let s=0,p=0;
 for(let i=0;i<roots.length;i++)for(let j=0;j<roots.length;j++){
  const a=reflectance(nm,h+dx*roots[i]+dy*roots[j],mu);
  const w=weights[i]*weights[j];s+=w*a.s;p+=w*a.p;
 }
 return {s,p,mean:(s+p)*.5};
}
test('analytical affine detector average agrees with independent 128x128 Gauss quadrature',()=>{
 let state=0x7419;const r=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32};
 let max=0;
 for(let j=0;j<120;j++){
  const dx=(r()-.5)*1300,dy=(r()-.5)*900,h=(Math.abs(dx)+Math.abs(dy))*.5+r()*4500;
  const mu=.07+.93*r(),nm=380+400*r();
  const a=footprintReflectance(nm,h,mu,dx,dy),b=ref(nm,h,mu,dx,dy);
  for(const k of ['s','p','mean'])max=Math.max(max,Math.abs(a[k]-b[k]));
  assert.ok(a.mean>=0&&a.mean<=1);assert.equal(a.mean+a.transmittance,1);
 }
 assert.ok(max<5e-10,JSON.stringify({max}));console.log('held-out max',max);
});
test('zero footprint exactly recovers point and sign flips preserve the rectangle',()=>{
 for(const h of [0,100,550,1200,3500])for(const mu of [.1,.5,1]){
  assert.deepEqual(footprintReflectance(550,h,mu,0,0),reflectance(550,h,mu));
  assert.deepEqual(integratedFootprintRGB(h,mu,0,0),integratedRGB(h,mu));
  assert.deepEqual(footprintReflectance(550,h+500,mu,-210,170),footprintReflectance(550,h+500,mu,210,-170));
 }
});
test('invalid local thickness, grazing and nonfinite input fail closed',()=>{
 for(const params of [[550,30,.5,100,100],[550,300,0,100,100],[550,300,1e-10,100,100],[550,NaN,.5,10,10],[550,300,.5,Infinity,10]])assert.throws(()=>footprintReflectance(...params));
});
