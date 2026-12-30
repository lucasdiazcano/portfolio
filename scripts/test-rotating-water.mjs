import {test} from 'node:test';import assert from 'node:assert/strict';import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(s==='./rotatingWater'?s+'.ts':s,c)}});
const {ROTATING_CRITICAL,ROTATING_WATER,rotatingState,waterHeight,waterHit,waterRefraction,surfaceNormal,add,unit}=await import('../src/features/observable/rotatingWater.ts');
const {renderRotatingWater}=await import('../src/features/observable/rotatingWaterImage.ts');
const near=(a,b,t=1e-10)=>assert(Math.abs(a-b)<t,[a,b,t].join(','));
test('exact hydrostatics and independently integrated volume across RPMs',()=>{
 near(ROTATING_CRITICAL,146.524925,1e-5);for(let rpm=0;rpm<=220;rpm++){const q=rotatingState(rpm);let sum=0;const n=16384,R=ROTATING_WATER.radius;for(let i=0;i<n;i++){let r=(i+.5)*R/n;sum+=waterHeight(q,r)*r;}near(2*Math.PI*R/n*sum,Math.PI*R*R*.015,1e-11);assert(q.rim<=ROTATING_WATER.wallHeight);if(q.dryRadius>0)near(waterHeight(q,q.dryRadius),0);}
 near(rotatingState(100).center,.008013361931497508);near(rotatingState(180).dryRadius,.021562272671864377);near(rotatingState(220).rim,.04504353111261508);near(rotatingState(220).volume,117.80972450961725e-6);
});
test('ray intersections, dry core, Snell and Fresnel',()=>{
 const q=rotatingState(220),d=unit([.05,.08,-1]);assert.equal(waterHit(q,[0,0,.055],[0,0,-1],.055),null);
 for(let x=-.044;x<=.044;x+=.002){const p=[x,.006,.055],t=waterHit(q,p,d,.055/(-d[2]));if(t===null)continue;const at=add(p,d,t);near(at[2],q.A*(at[0]**2+at[1]**2)+q.B);const n=surfaceNormal(q,at),f=waterRefraction(d,n),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);near(Math.hypot(...f.direction),1);near(Math.sqrt(1-dot(d,n)**2),ROTATING_WATER.index*Math.sqrt(Math.max(0,1-dot(f.direction,n)**2)),1e-8);assert(f.reflectance>=0&&f.reflectance<=1);}
 const f=waterRefraction([0,0,-1],[0,0,1]);near(f.reflectance,((1-1.333)/(1+1.333))**2);
});
test('fixed camera images deterministic and different equilibrium states',()=>{const a=new Uint8ClampedArray(540*390*4),b=new Uint8ClampedArray(a.length),c=new Uint8ClampedArray(a.length);renderRotatingWater(rotatingState(0),a);renderRotatingWater(rotatingState(220),b);renderRotatingWater(rotatingState(0),c);assert.deepEqual(a,c);let different=0;for(let i=0;i<a.length;i+=4){assert.equal(a[i+3],255);if(Math.abs(a[i]-b[i])>8||Math.abs(a[i+1]-b[i+1])>8||Math.abs(a[i+2]-b[i+2])>8)different++;}assert(different>10000);console.log({different});});
