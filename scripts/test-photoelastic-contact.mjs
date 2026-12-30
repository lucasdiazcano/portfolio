import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context);}});
const {CONTACT_ANGLES,CONTACT_RASTER,contactPressure,finiteContactStress,contactGeometry,paintContactRaster}=await import('../src/features/observable/photoelasticContact.ts');
const {DISK,diskStress,LUT_MAX_NM}=await import('../src/features/observable/photoelasticDisk.ts');
const P=650,R=DISK.radius,T=DISK.thickness;
for(const a of CONTACT_ANGLES){
 const alpha=a*Math.PI/180,q=contactPressure(P,a),c=2*q/Math.PI,center=finiteContactStress(0,0,P,a);
 assert(Math.abs(2*q*R*T*Math.sin(alpha)-P)<1e-10);
 assert(Math.abs(center.xx-c*(-alpha+Math.sin(2*alpha)))<1e-7);
 assert(Math.abs(center.yy-c*(-alpha-Math.sin(2*alpha)))<1e-7);
 assert(Math.abs(center.difference-4*P*Math.cos(alpha)/(Math.PI*R*T))<1e-7);
 assert(Math.abs(center.xy)<1e-10);
 for(let j=0;j<720;j++){
  const th=(j+.13)*2*Math.PI/720,x=Math.sin(th),y=Math.cos(th);
  if(Math.abs(Math.abs(Math.asin(x))-alpha)<.005)continue;
  const v=finiteContactStress(x*.999999,y*.999999,P,a);
  const normal=v.xx*x*x+2*v.xy*x*y+v.yy*y*y,shear=(v.yy-v.xx)*x*y+v.xy*(x*x-y*y);
  const loaded=Math.abs(x)<Math.sin(alpha);
  assert(Math.abs(normal/q-(loaded?-1:0))<.01,JSON.stringify({a,th,normal,loaded,q}));
  assert(Math.abs(shear/q)<.01,JSON.stringify({a,th,shear,q}));
 }
 const g=contactGeometry(a);let max=0,inside=0;for(let i=0;i<g.delta.length;i++){assert.notEqual(g.mask[i],2);if(g.mask[i])inside++;max=Math.max(max,g.delta[i]*1000);}
 assert(inside>100000&&max<LUT_MAX_NM);console.log(a,'native interior pixels',inside,'max retardance at1000N',max);
}
assert.equal(finiteContactStress(Math.sin(Math.PI/12),Math.cos(Math.PI/12),P,15),null);
for(const [x,y] of [[0,0],[.4,.3],[-.5,.2],[.1,.7]]){
 const a=diskStress(x,y,P),b=finiteContactStress(x,y,P,.001);for(const k of ['xx','yy','xy'])assert(Math.abs(a[k]-b[k])<.05,JSON.stringify({x,y,k,a:a[k],b:b[k]}));
}
// Independent 96-node Gauss-Legendre integral of rotated unmasked Flamant point pairs.
function gaussLegendre(n){
 const points=[],weights=[];
 for(let i=0;i<n;i++){
  let x=Math.cos(Math.PI*(i+.75)/(n+.5)),dp=0;
  for(let j=0;j<30;j++){let a=1,b=x;for(let k=2;k<=n;k++){const p=((2*k-1)*x*b-(k-1)*a)/k;a=b;b=p;}dp=n*(x*b-a)/(x*x-1);const step=b/dp;x-=step;if(Math.abs(step)<1e-15)break;}
  points.push(x);weights.push(2/((1-x*x)*dp*dp));
 }return {points,weights};
}
const {points,weights}=gaussLegendre(96);
function quadrature(x,y,load,deg){
 const a=deg*Math.PI/180,q=contactPressure(load,deg),coef=2*q/Math.PI;
 let xx=0,yy=0,xy=0;
 for(let i=0;i<points.length;i++){
  const theta=a*points[i],nx=Math.sin(theta),ny=Math.cos(theta),wt=weights[i]*a;
  const u=1-x*nx-y*ny,v=1+x*nx+y*ny,px=x-nx,py=y-ny,mx=x+nx,my=y+ny,rp=px*px+py*py,rm=mx*mx+my*my;
  xx+=wt*(.5-u*px*px/(rp*rp)-v*mx*mx/(rm*rm));
  yy+=wt*(.5-u*py*py/(rp*rp)-v*my*my/(rm*rm));
  xy+=wt*(-u*px*py/(rp*rp)-v*mx*my/(rm*rm));
 }
 return {xx:coef*xx,yy:coef*yy,xy:coef*xy};
}
let rng=123456789;const rand=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/2**32);
const cases=Array.from({length:1200},()=>{const r=.85*Math.sqrt(rand()),th=2*Math.PI*rand();return [r*Math.cos(th),r*Math.sin(th),100+900*rand(),5+40*rand()]});
let maxAbs=0,maxRel=0;const fast=[],slow=[];
for(let i=0;i<5;i++){
 let actual,ref;const f=()=>{const t=performance.now();actual=cases.map(v=>finiteContactStress(...v));fast.push(performance.now()-t);};const s=()=>{const t=performance.now();ref=cases.map(v=>quadrature(...v));slow.push(performance.now()-t);};if(i%2){s();f();}else{f();s();}
 for(let j=0;j<cases.length;j++)for(const k of ['xx','yy','xy']){maxAbs=Math.max(maxAbs,Math.abs(actual[j][k]-ref[j][k]));maxRel=Math.max(maxRel,Math.abs(actual[j][k]-ref[j][k])/Math.max(1,Math.abs(ref[j][k])));}
}
assert(maxAbs<.001&&maxRel<1e-7,JSON.stringify({maxAbs,maxRel}));
for(const [name,alpha] of [['point',null],['arc-15',15]]){
 const {size:S}=CONTACT_RASTER,img=new Uint8ClampedArray(S*S*4);
 paintContactRaster(img,contactGeometry(alpha),P,'circular',45,'white');fs.writeFileSync('/tmp/photoelastic-contact-'+name+'.rgba',img);
}
const median=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)];console.log(JSON.stringify({maxAbs,maxRel,analyticMedianMs:median(fast),quadratureMedianMs:median(slow),ratio:median(slow)/median(fast)},null,2));
