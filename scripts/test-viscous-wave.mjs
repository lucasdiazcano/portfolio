import {registerHooks} from 'node:module';
import {test} from 'node:test';
import assert from 'node:assert/strict';
registerHooks({resolve(specifier,context,next){return next(specifier==='./sceneLinearLightMix'?specifier+'.ts':specifier,context)}});
const {DAMP_WAVELENGTHS,DAMP_VISCOSITIES,dampWave,dampSurface,flatRay,rayWave,shadeWave,renderDampedSurface,surfaceRays,VIEW}=await import('../src/features/observable/viscousWave.ts');
const {srgbCodeReference}=await import('../src/features/observable/sceneLinearLightMix.ts');
test('leading-order viscous amplitude, energy, frequency and weak-damping bound',()=>{
 const w=dampWave(5,1,.25);assert(Math.abs(w.omega-396.167830663)<1e-9);assert(Math.abs(w.beta-3.158273408)<1e-9);assert(Math.abs(w.ratio-.454040739)<1e-9);assert(Math.abs(w.energy-.206152992)<1e-9);
 assert(Math.abs(dampWave(5,4,.25).ratio-.0424990563)<1e-10);
 assert(Math.abs(dampWave(17.2,4,.25).ratio-.765757047)<1e-9);
 for(const l of DAMP_WAVELENGTHS)for(const v of DAMP_VISCOSITIES){const a=dampWave(l,v,0),b=dampWave(l,v,.5),ref=dampWave(l,0,.5);assert.equal(a.ratio,1);assert.equal(ref.ratio,1);assert.equal(ref.energy,1);assert.equal(ref.omega,b.omega);assert.equal(ref.a0,b.a0);assert(a.beta/a.omega<=.032);assert(Math.abs(a.k*a.a0-.04)<1e-15);assert(b.ratio<a.ratio);assert.equal(b.energy,b.ratio*b.ratio);}
});
test('analytic normal/intersection and render LUT preserve fixed-camera direct witness',()=>{
 const width=420,height=248,rays=surfaceRays(width,height),out=new Uint8ClampedArray(width*height*4),direct=new Uint8ClampedArray(out.length);
 for(const [l,v,t] of [[5,0,0],[5,1,.25],[17.2,4,.5]]){
 const w=dampWave(l,v,t);renderDampedSurface(w,rays,out);
 let max=0,edge=0,changed=0;
 for(let i=0;i<rays.x.length;i++){const r=rayWave(w,rays.x[i]);assert(Math.abs(r.z-dampSurface(w,r.x).z)<1e-12);
 const h=1e-8,s=(dampSurface(w,r.x+h).z-dampSurface(w,r.x-h).z)/(2*h);assert(Math.abs(s-r.slope)<1e-8);
 const inside=Math.abs(r.x)<=VIEW.xHalf&&Math.abs(rays.y[i]+r.yOffset)<=VIEW.yHalf,p=i*4;
 const rgb=inside?shadeWave(r.slope).map(srgbCodeReference):[7,15,24];direct.set([...rgb,255],p);
 if(!inside||out[p]===7&&out[p+1]===15&&out[p+2]===24){if(rgb.some((v,c)=>v!==out[p+c]))edge++;continue}
 for(let c=0;c<3;c++){max=Math.max(max,Math.abs(rgb[c]-out[p+c]));if(rgb[c]!==out[p+c])changed++}
 }
 assert(max<=1,`max code ${max}`);assert(edge<8,`edge ${edge}`);console.log({l,v,t,max,edge,changed});
 }
 const zero=dampWave(5,1,0),inv=dampWave(5,0,0);renderDampedSurface(zero,rays,out);renderDampedSurface(inv,rays,direct);assert.deepEqual(out,direct);
 const ray=flatRay(0,0);assert.equal(ray.x,0);assert.equal(ray.y,0);
});
