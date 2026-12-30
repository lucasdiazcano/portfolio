import test from 'node:test';import assert from 'node:assert/strict';import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(s==='./plateModes'?s+'.ts':s,c)}});
const m=await import('../src/features/observable/plateModes.ts'),im=await import('../src/features/observable/plateModesImage.ts');
const near=(a,b,t=1e-10)=>assert(Math.abs(a-b)<t,[a,b,t]);
test('exact frequencies and simply-supported displacement and bending moments',()=>{
 const {L,nu}=m.PLATE;near(m.PLATE_RIGIDITY,6.452698911457748);const expected=[303.5419420979549,789.2090494546828,2064.0852062660933,3946.0452472734146];
 for(const [i,p] of m.PLATE_PAIRS.entries()){near(m.plateOmega(p)/(2*Math.PI),expected[i]);for(const beta of [-Math.PI/4,0,Math.PI/4,.37])for(let j=0;j<=100;j++){const x=L*j/100;for(const y of [0,L]){const f=m.plateMode(p,beta,x,y);near(f.value,0,1e-14);near(f.dyy+nu*f.dxx,0,1e-10);const g=m.plateMode(p,beta,y,x);near(g.value,0,1e-14);near(g.dxx+nu*g.dyy,0,1e-10);}}}
});
test('degenerate orthogonality, exact energy invariant and symmetry diagonals',()=>{
 const {L,A,nu}=m.PLATE,N=96;
 for(const p of m.PLATE_PAIRS)for(const beta of [-Math.PI/4,0,Math.PI/4,.37]){
 let norm=0,elastic=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+.5)*L/N,y=(j+.5)*L/N,f=m.plateMode(p,beta,x,y);norm+=f.value**2;elastic+=(f.dxx+f.dyy)**2-2*(1-nu)*(f.dxx*f.dyy-f.dxy*f.dxy);}
 const area=L*L/N**2;near(norm*area,L*L/4,1e-12);near(.5*m.PLATE_RIGIDITY*A*A*elastic*area,m.plateEnergy(p),1e-10);
 for(let i=0;i<40;i++){const x=L*i/40;near(m.plateMode(p,-Math.PI/4,x,x).value,0,1e-12);near(m.plateMode(p,Math.PI/4,x,L-x).value,p[0]%2!==p[1]%2?0:m.plateMode(p,Math.PI/4,x,L-x).value,1e-12);}
 }
});
test('ray roots satisfy analytic height, normal unit and derivative orientation',()=>{const d=m.normalize([-.35,.46,-.815]);let count=0,max=0;
 for(const pair of m.PLATE_PAIRS)for(const betaDeg of [-45,0,45])for(const phaseDeg of [0,90,180,270])for(const amplification of [1,50])for(let i=0;i<35;i++){
 const point=[.2*(i%7+.5)/7,.2*(Math.floor(i/7)+.5)/5,0],p=m.platePoint(point,d,-.5),q={pair,betaDeg,phaseDeg,amplification},r=m.plateRay(p,d,q);assert(r);max=Math.max(max,Math.abs(r.residual));near(Math.hypot(...r.normal),1);assert(r.normal[2]>0);count++;}
 assert(max<1e-9);console.log({count,max});
});
test('actual image changes spatial mode/phase, flat phase exact and independent nodes deterministic',()=>{
 const q={pair:[3,5],betaDeg:45,phaseDeg:0,amplification:50},f=x=>{const a=new Uint8ClampedArray(480*350*4);im.renderPlate(x,a);return a};
 const a=f(q),b=f({...q,phaseDeg:180});assert.notDeepEqual(a,b);assert.deepEqual(f({...q,phaseDeg:90}),f({...q,phaseDeg:270}));assert.notDeepEqual(f({...q,betaDeg:-45}),a);const n=new Uint8ClampedArray(240*240*4),o=new Uint8ClampedArray(n.length);im.renderPlateNodes(q.pair,45,n);im.renderPlateNodes(q.pair,45,o);assert.deepEqual(n,o);im.renderPlateNodes(q.pair,-45,o);assert.notDeepEqual(n,o);let changed=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>8)changed++;assert(changed>10000);console.log({changed});
});
