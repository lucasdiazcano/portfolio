import assert from 'node:assert/strict';import {test} from 'node:test';import {registerHooks} from 'node:module';
registerHooks({resolve(spec,context,next){if(spec==='./brownianTrap')return next(spec+'.ts',context);return next(spec,context)}});
const m=await import('../src/features/observable/brownianCoupling.ts');
const near=(a,b,t=1e-9)=>assert(Math.abs(a-b)<t,a+' versus '+b);
test('RPY mobility, independent OU eigenrates, exact lag and release',()=>{
 const c=m.pairMobility(1.75);near(c.parallel,.4052478134110787);near(c.perpendicular,.2259475218658892);
 near(m.COUPLING_D,.4907462191);const r=m.modeRates(c.parallel);near(r.plus,83.76484486,2e-8);near(r.minus,35.45234098,2e-8);
 const min=m.minLag(c.parallel);near(min.seconds,.017797,2e-6);near(min.correlation,-.1534438994);
 for(const d of m.COUPLING_DISTANCES){const c=m.pairMobility(d);assert(c.parallel>c.perpendicular&&c.perpendicular>0&&c.parallel<1);assert.equal(m.lagCorrelation(c.parallel,0),0);assert(m.lagCorrelation(c.parallel,.01)<0);const a=m.releaseResponse(d,0);assert.deepEqual(a.coupled,[[-.2,0],[0,0]]);const t=.017,b=m.releaseResponse(d,t);near(b.coupled[1][0],-.2*m.lagCorrelation(c.parallel,t));assert.equal(b.control[1][0],0);}
});
test('paired seeded exact normal modes deterministic, same initial state, finite substep trajectory',()=>{
 for(const d of m.COUPLING_DISTANCES){let p=m.couplingPath(d),q=m.couplingPath(d);assert.deepEqual(p,q);assert.equal(p.length,121);assert.deepEqual(p[0].coupled,p[0].control);assert.notDeepEqual(p[120].coupled,p[120].control);assert(p.every(x=>[...x.coupled.flat(),...x.control.flat()].every(Number.isFinite)));}
});
test('actual seeded ensemble estimates agree with closed form within finite-sample uncertainty',()=>{
 for(const d of m.COUPLING_DISTANCES){const e=m.couplingEnsemble(d),c=m.pairMobility(d).parallel;let s=0,s0=0;for(let i=0;i<=m.COUPLING_STEPS;i++){s+=(e.observed[i]-m.lagCorrelation(c,i*m.COUPLING_DT))**2;s0+=e.control[i]**2;}assert(Math.sqrt(s/121)<.045);assert(Math.sqrt(s0/121)<.045);}
});
