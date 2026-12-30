import assert from 'node:assert/strict';import {test} from 'node:test';
import {LORENZ,DOMAIN_WIDTH,modalDerivative,temperature,tracerVelocity,wallNu,volumeNu,originGrowthRate,initialTracers,buildLorenzTimeline,modeAt,lorenzRaster} from '../src/features/observable/lorenzConvection.ts';
const near=(a,b,t)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b} (tol ${t})`);
const {frames,columns,rows,a,b}=LORENZ,N=columns*rows;
const cases=[.5,1.5,3],cache=new Map(),timeline=r=>{if(!cache.has(r))cache.set(r,buildLorenzTimeline(r));return cache.get(r)};
test('exact Lorenz normalization, bifurcation and equilibrium flux',()=>{
 near(LORENZ.criticalRa,657.5113644795163,1e-9);near(DOMAIN_WIDTH,2*Math.SQRT2,1e-14);
 assert(originGrowthRate(.5)<0);assert(originGrowthRate(1.5)>0);assert(originGrowthRate(3)>0);
 for(const r of cases){
  assert.deepEqual(modalDerivative(r,[0,0,0]),[0,0,0]);const q=[.23,-.4,.6],d=modalDerivative(r,q),rev=modalDerivative(r,[-q[0],-q[1],q[2]]);near(rev[0],-d[0],1e-13);near(rev[1],-d[1],1e-13);near(rev[2],d[2],1e-13);
  if(r>1){const X=Math.sqrt(b*(r-1)),m=[X,X,r-1];assert(modalDerivative(r,m).every(v=>Math.abs(v)<1e-13));near(wallNu(r,m),volumeNu(r,m),1e-13)}
 }
});
test('independent SciPy DOP853 modal and passive-particle witnesses, refinement',()=>{
 // SciPy joint solve DOP853 rtol1e-12 atol1e-14; particle indices 0,2,10,35.
 const reference=[
  [.5,100,[.0009737712346678866,.0009275109887875733,5.260658725190739e-7],[[.11701796980205818,.1437377883507198],[.755694908766999,.1395406217507794],[.43973943289507705,.3846569756269051],[2.7053540338244466,.8636401762652219]]],
  [.5,200,[9.054664030211196e-5,8.624509109062793e-5,4.549387904453558e-9],[[.11674463069853862,.14409116278581469],[.7546293110008925,.13950277470124137],[.43939244655510895,.3850952937867535],[2.7050629305282508,.8639745094768527]]],
  [.5,400,[7.828947216930709e-7,7.457023547510604e-7,3.401062868594873e-13],[[.1167168939439128,.14412712531502064],[.7545209939358748,.13949897557267457],[.4393572625176719,.3851398816215845],[2.705033299798935,.864008441896999]]],
  [1.5,100,[.0855434296250587,.08926865389456487,.002158270935914664],[[.09685041683809996,.17607256449355155],[.6670056879840005,.13926288427464964],[.4159642464609203,.4231973622723887],[2.678334475558378,.8886550252464371]]],
  [1.5,200,[.664203112764221,.6860078275994504,.13578771823187083],[[.06764182888441428,.730411326738093],[.1976909525257619,.46107271357467167],[.6808751309315838,.7171230553872465],[2.0066011680169455,.9630231407111028]]],
  [1.5,400,[1.1546974026997794,1.154698018531618,.49999483766773456],[[.1741253690491388,.9039052925714451],[1.0190893826668688,.1848215304331195],[.9709278548317062,.619682367452817],[1.6393552794648,.9248541876528802]]],
  [3,100,[2.191847671537541,2.1753771669677384,2.017913140427119],[[1.2883984677676954,.8667211910414907],[1.2180016262492723,.4902167836391493],[.4431187334997996,.3805164431111379],[1.5287161560798048,.14706169767625527]]],
  [3,200,[2.3089890229027263,2.3091701953424137,1.999144400253819],[[1.3603443320688413,.38872873979745115],[.7572916285919503,.8604010608506487],[.6045501875883186,.707218647190634],[2.039228736274017,.0363833625068037]]],
  [3,400,[2.309401081870638,2.3094010789173374,2.000000013297735],[[.3893892528795149,.047080228587073135],[.532510377134394,.1506694419677723],[.6223769791675661,.2893272064933352],[2.7764370271260628,.573694620545771]]],
 ];
 let modeErr=0,particleErr=0;
 for(const [r,f,m,p] of reference){
  const t=timeline(r);modeAt(t,f).forEach((v,i)=>{modeErr=Math.max(modeErr,Math.abs(v-m[i]));near(v,m[i],3e-8)});
  [0,2,10,35].forEach((i,j)=>{for(let c=0;c<2;c++){const v=t.particles[f*N*2+2*i+c];particleErr=Math.max(particleErr,Math.abs(v-p[j][c]));near(v,p[j][c],3e-8)}});
 }
 for(const r of cases){
  const t=timeline(r),fine=buildLorenzTimeline(r,true,.0025);let dm=0,dp=0;
  for(let i=0;i<t.states.length;i++)dm=Math.max(dm,Math.abs(t.states[i]-fine.states[i]));
  for(let i=0;i<t.particles.length;i++)dp=Math.max(dp,Math.abs(t.particles[i]-fine.particles[i]));
  assert(dm<3e-8&&dp<5e-8,`${r}: ${dm},${dp}`);
  assert(t.maximumInvariantError<3e-10);console.log('refinement',r,{dm,dp,invariant:t.maximumInvariantError});
  assert.deepEqual(t.states,buildLorenzTimeline(r,false).states);
 }
 console.log('DOP853 max errors',modeErr,particleErr);
});
test('field boundary conditions, divergence and actual tracer streamfunction invariance',()=>{
 const start=initialTracers();
 for(const r of cases){
  const t=timeline(r);for(let f=0;f<frames;f+=4){
   const m=modeAt(t,f);
   for(let i=0;i<=24;i++){
    const x=DOMAIN_WIDTH*i/24;near(temperature(r,m,x,0),1,1e-14);near(temperature(r,m,x,1),0,1e-14);
    near(tracerVelocity(m[0],x,0)[1],0,1e-14);near(tracerVelocity(m[0],x,1)[1],0,1e-14);
    for(let j=1;j<10;j++){
     const z=j/10,d=1e-5,T=temperature(r,m,x,z);assert(T>=-1e-12&&T<=1+1e-12);
     near(temperature(r,m,0,z),temperature(r,m,DOMAIN_WIDTH,z),1e-14);
     const div=(tracerVelocity(m[0],x+d,z)[0]-tracerVelocity(m[0],x-d,z)[0]+tracerVelocity(m[0],x,z+d)[1]-tracerVelocity(m[0],x,z-d)[1])/(2*d);
     near(div,0,1e-8);
    }
   }
  }
  for(let f=0;f<frames;f++)for(let i=0;i<N;i++){
   const x=t.particles[f*N*2+2*i],z=t.particles[f*N*2+2*i+1];assert(x>=0&&x<DOMAIN_WIDTH&&z>=0&&z<=1);
   near(Math.sin(Math.PI*a*x)*Math.sin(Math.PI*z),Math.sin(Math.PI*a*start[2*i])*Math.sin(Math.PI*start[2*i+1]),3e-10);
  }
 }
});
test('fixed thermal palette and optimized modal basis match full direct raster',()=>{
 for(const r of cases)for(const f of [0,37,100,201,400]){
  const q=timeline(r);assert.deepEqual(lorenzRaster(q,f),lorenzRaster(q,f,undefined,true));
 }
 const below=timeline(.5),above=timeline(3);assert(Math.max(...modeAt(below,400))<1e-6);assert(modeAt(above,400)[0]>2.3);
 const start=lorenzRaster(above,0);assert(lorenzRaster(above,400).some((v,i)=>v!==start[i]));assert.throws(()=>buildLorenzTimeline(28));
});
test('scoped visibility fallback stops playback and cleans up without IntersectionObserver',async()=>{
 const {observeLorenzVisibility}=await import('../src/features/observable/lorenzVisibility.ts');
 const host=new EventTarget(),doc=new EventTarget();host.innerHeight=600;host.IntersectionObserver=undefined;
 let deferred,visible=0,stops=0,cancelled=0,rect={top:100,bottom:700};doc.hidden=false;
 host.requestAnimationFrame=f=>{deferred=f;return 42};host.cancelAnimationFrame=id=>{assert.equal(id,42);cancelled++};
 const cleanup=observeLorenzVisibility({getBoundingClientRect:()=>rect},()=>visible++,()=>stops++,host,doc);
 deferred();assert.equal(visible,1);host.dispatchEvent(new Event('scroll'));assert.equal(stops,0);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(stops,1);doc.hidden=false;
 rect={top:700,bottom:1200};host.dispatchEvent(new Event('scroll'));assert.equal(stops,2);
 rect={top:-700,bottom:-100};host.dispatchEvent(new Event('resize'));assert.equal(stops,3);
 cleanup();assert.equal(cancelled,1);host.dispatchEvent(new Event('scroll'));doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(stops,3);
});
