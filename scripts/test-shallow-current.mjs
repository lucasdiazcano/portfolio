import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CHANNEL,FROUDES,shallowState,shallowSample,shallowTracer,shallowMass,shallowSurface} from '../src/features/observable/shallowCurrent.ts';
const {gravity:g,depth:H,halfLength:L}=CHANNEL;
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,JSON.stringify({a,b,tol}));
const momentum=(h,u)=>h*u*u+g*h*h/2;
const energy=(h,u)=>h*u*u/2+g*h*h/2;
const flux=(h,u)=>u*(energy(h,u)+g*h*h/2);
test('positive entropy-admissible bores satisfy Rankine-Hugoniot exactly',()=>{
 for(const fr of FROUDES){
  const s=shallowState('collision',fr),h=s.middleDepth,U=s.speed,S=s.frontSpeed;
  near(S*(H-h),-H*U);near(S*(-H*U),momentum(H,-U)-momentum(h,0));
  if(fr){assert(h>H&&s.loss>0);assert(-U+s.c<S&&S<Math.sqrt(g*h));}
  else {near(h,H);near(s.loss,0);}
  assert(S<2);
 }
 const s=shallowState('collision',.75);near(s.middleDepth,.1854955129049517);near(s.frontSpeed,.8688652838315676);near(s.loss,.0266330817990496);
});
test('positive continuous expansion fans satisfy both conservation PDEs and characteristic speeds',()=>{
 for(const fr of FROUDES.filter(x=>x>0)){
  const s=shallowState('separation',fr);assert(s.middleDepth>0&&s.middleDepth<H&&s.frontSpeed<2);
  near(s.middleDepth,(s.c-s.speed/2)**2/g);
  for(const t of [.13,.52,.96])for(const sign of [-1,1])for(let j=1;j<20;j++){
   const x=sign*t*(s.innerSpeed+(s.frontSpeed-s.innerSpeed)*j/20),p=shallowSample(s,x,t),d=1e-6;
   near(p.u+sign*Math.sqrt(g*p.h),x/t);
   const pp=shallowSample(s,x,t+d),pm=shallowSample(s,x,t-d),xp=shallowSample(s,x+d,t),xm=shallowSample(s,x-d,t);
   near((pp.h-pm.h+xp.h*xp.u-xm.h*xm.u)/(2*d),0,2e-8);
   near((pp.h*pp.u-pm.h*pm.u+momentum(xp.h,xp.u)-momentum(xm.h,xm.u))/(2*d),0,2e-8);
   near(p.hx,(xp.h-xm.h)/(2*d),2e-8);
  }
  for(const x of [s.innerSpeed*.5,s.frontSpeed*.5]){const a=shallowSample(s,x-1e-10,.5),b=shallowSample(s,x+1e-10,.5);near(a.h,b.h,1e-9);near(a.u,b.u,2e-9);}
 }
});
test('analytic material tracers move with depth-average flow and conserve label mass',()=>{
 for(const kind of ['collision','separation'])for(const fr of FROUDES) {
  const s=shallowState(kind,fr);
  for(let j=1;j<=80;j++)for(const t of [.1,.37,.82]){
   const x0=.025*j, x=shallowTracer(s,x0,t),d=1e-6;
   near(shallowTracer(s,-x0,t),-x);
   const a=shallowTracer(s,x0,t+d),b=shallowTracer(s,x0,t-d);
   if(Math.abs(x-s.frontSpeed*t)>5e-5&&Math.abs(x-s.innerSpeed*t)>5e-5)near((a-b)/(2*d),shallowSample(s,x,t).u,1e-7);
   // Local Lagrangian mass h(x,t) ∂x/∂x0=H, away from discontinuities.
   if(Math.abs(x-s.frontSpeed*t)>5e-5&&Math.abs(x-s.innerSpeed*t)>5e-5)near(shallowSample(s,x,t).h*(shallowTracer(s,x0+d,t)-shallowTracer(s,x0-d,t))/(2*d),H,1e-7);
  }
 }
});
test('open-domain mass, energy flux and zero momentum controls hold',()=>{
 for(const kind of ['collision','separation'])for(const fr of FROUDES)for(const t of [.1,.5,1]){
  const s=shallowState(kind,fr),U=s.speed,n=10000;
  // Split exact interfaces to avoid quadrature contamination of discontinuities.
  const cuts=[-L,-s.frontSpeed*t,-s.innerSpeed*t,0,s.innerSpeed*t,s.frontSpeed*t,L];
  let mass=0,ke=0,mo=0;
  for(let i=1;i<cuts.length;i++){const a=cuts[i-1],b=cuts[i],dx=(b-a)/n;if(!dx)continue;
   for(let j=0;j<n;j++){const p=shallowSample(s,a+(j+.5)*dx,t);mass+=p.h*dx;ke+=energy(p.h,p.u)*dx;mo+=p.h*p.u*dx;}
  }
  near(mass,shallowMass(s,t),1e-9);near(mo,0,1e-10);
  near(ke,2*L*energy(H,U)+(kind==='collision'?1:-1)*2*flux(H,U)*t-s.loss*t,2e-9);
 }
});
test('display geometry preserves exact bore jumps and convergent fan surface; zero is flat',()=>{
 for(const fr of FROUDES)for(const kind of ['collision','separation'])for(const t of [0,.23,1]){
  const s=shallowState(kind,fr),p=shallowSurface(s,t);
  assert.equal(p[0].x,-L);assert.equal(p.at(-1).x,L);
  assert(p.every((q,i)=>q.h>0&&(!i||q.x>=p[i-1].x)));
  if(kind==='collision'&&fr&&t){assert.equal(p.length,6);assert.equal(p[1].x,p[2].x);assert.equal(p[3].x,p[4].x);assert.equal(p[2].h,s.middleDepth);}
  if(!fr||!t)assert(p.every(q=>q.h===H));
  // Fan chord approximation: integrated area within 6e−6 m² of continuous solution.
  const mass=p.slice(1).reduce((sum,q,i)=>sum+(q.x-p[i].x)*(q.h+p[i].h)/2,0);
  near(mass,shallowMass(s,t),6e-6);
 }
 assert.throws(()=>shallowState('collision',1.5),RangeError);
});
