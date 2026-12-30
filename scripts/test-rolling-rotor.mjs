import test from 'node:test';import assert from 'node:assert/strict';import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(s==='./rollingRotor'?s+'.ts':s,c)}});
const m=await import('../src/features/observable/rollingRotor.ts'),im=await import('../src/features/observable/rollingRotorImage.ts');
const near=(a,b,eps=1e-12)=>assert(Math.abs(a-b)<eps,[a,b,eps]);
test('row clock parity, exact periodic primitive and full-cycle average',()=>{
 const {ROTOR_PERIOD:P}=m;for(let y=0;y<460;y++){const f=m.rowCenter(y,460,16,1);near(f,-m.rowCenter(y,460,16,-1));near(f,-m.rowCenter(459-y,460,16,1));near(m.rowCenter(y,460,0,1),0);}
 near(m.rotorAngularSpan(900,2)*180/Math.PI,10.8);near(m.rotorAngularSpan(900,16*459/460)*180/Math.PI,86.4*459/460);
 for(let j=0;j<101;j++){const w=P*(j+.25)/102,c=-12+j*.31,start=j*.02;near(m.angularCoverage(c,P,start,w),w/P);near(m.angularCoverage(c,3*P,start,w),w/P);near(m.angularCoverage(c+P,.3,start,w),m.angularCoverage(c,.3,start,w));}
});
test('dense independent midpoint quadrature of actual exposure occupancy',()=>{
 let seed=1791;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};let max=0;
 for(let i=0;i<1200;i++){const center=(rnd()-.5)*30,span=.001+rnd()*7.5,start=(rnd()-.5)*2,width=.005+rnd()*(m.ROTOR_PERIOD-.005),N=20000;let sum=0;for(let j=0;j<N;j++){const x=center-span/2+span*(j+.5)/N-start;const p=((x%m.ROTOR_PERIOD)+m.ROTOR_PERIOD)%m.ROTOR_PERIOD;if(p<width)sum++;}const expected=sum/N;max=Math.max(max,Math.abs(m.angularCoverage(center,span,start,width)-expected));assert(Math.abs(m.angularCoverage(center,span,start,width)-expected)<.0007);}
 console.log({maxMidpointError:max});
});
test('native renderer static parity, row-clock parity, scan reversal and fixed housing',()=>{
 const base={rpm:900,readoutMs:16,exposureMs:2,direction:1,phaseDeg:12},image=q=>{const a=new Uint8ClampedArray(460*460*4);im.renderRotor(q,a);return a},g=image({...base,readoutMs:0}),r=image(base),reverse=image({...base,direction:-1});assert.notDeepEqual(g,r);assert.notDeepEqual(r,reverse);assert.deepEqual(g,image({...base,readoutMs:0,direction:-1}));assert.deepEqual(image({...base,rpm:0}),image({...base,rpm:0,readoutMs:0,direction:-1,exposureMs:6}));
 let stat=0,diff=0;for(let y=0;y<460;y++)for(let x=0;x<460;x++){const radius=Math.hypot(x+.5-230,y+.5-230)*2.54/460,i=4*(y*460+x);if(radius>.905||radius<.17){assert.deepEqual(g.slice(i,i+4),r.slice(i,i+4));assert.deepEqual(g.slice(i,i+4),reverse.slice(i,i+4));stat++}else if(Math.abs(g[i]-r[i])>12)diff++;}
 assert(stat>100000);assert(diff>10000);assert(im.rotorCacheBytes()<27e6);const chunks=new Uint8ClampedArray(g.length);im.clearRotorCache();for(let y=0;y<460;y+=12)im.renderRotor(base,chunks,460,460,y,Math.min(y+12,460));assert.deepEqual(chunks,r);console.log({staticPixels:stat,changedInterior:diff,cacheBytes:im.rotorCacheBytes()});im.clearRotorCache();
});
