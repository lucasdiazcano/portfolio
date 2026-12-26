import {test} from 'node:test';import assert from 'node:assert/strict';import {capsFor,dryPixels,paintCaps,fresnel,radiusAt,WATER,GLASS} from '../src/features/observable/condensationOptics.ts';
test('Fresnel normal incidence and total internal reflection',()=>{
 assert.ok(Math.abs(fresnel(1,WATER,1).r-((1-WATER)/(1+WATER))**2)<1e-15);
 assert.ok(Math.abs(fresnel(WATER,GLASS,1).r-.00347487985443)<1e-13);
 assert.equal(fresnel(GLASS,1,.5).r,1);
 for(let i=0;i<=100;i++){const c=i/100,f=fresnel(1,WATER,c);assert.ok(f.r>=0&&f.r<=1&&f.c>=0&&f.c<=1)}
});
test('deterministic signed cap geometry remains nonoverlapping',()=>{
 for(const [w,h] of [[760,428],[380,214],[320,180]]){
  const a=capsFor(w,h);assert.deepEqual(a,capsFor(w,h));assert.notDeepEqual(a,capsFor(w,h,17));assert.ok(a.length>70);
  for(let i=0;i<a.length;i++){const c=a[i];assert.ok(c.x-c.radius>0&&c.x+c.radius<w&&c.y-c.radius>0&&c.y+c.radius<h);for(let j=i+1;j<a.length;j++)assert.ok(Math.hypot(c.x-a[j].x,c.y-a[j].y)>(c.radius+a[j].radius));for(let t=0;t<40;t+=.5)assert.ok(radiusAt(c,t)<=c.radius+1e-12)}
 }
});
test('same base dry, wet and pointer-dependent reflection change only by cap coverage',()=>{
 const w=480,h=270,a=capsFor(w,h),base=dryPixels(w,h),p=new Uint8ClampedArray(base.length),q=new Uint8ClampedArray(base.length);
 paintCaps(p,base,w,h,a,0,0,0,0);assert.deepEqual(p,base);
 paintCaps(p,base,w,h,a,0,0,0,1);paintCaps(q,base,w,h,a,0,.8,-.7,1);let wet=0,light=0,outside=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,changed=p[i]!==base[i]||p[i+1]!==base[i+1]||p[i+2]!==base[i+2],moved=p[i]!==q[i]||p[i+1]!==q[i+1]||p[i+2]!==q[i+2];if(changed)wet++;if(moved)light++;if(changed||moved){const cap=a.some(c=>Math.hypot(x+.5-c.x,y+.5-c.y)<=radiusAt(c,0)+.5);if(!cap)outside++}}
 assert.ok(wet>1000&&light>100);assert.equal(outside,0);
 paintCaps(q,base,w,h,a,6,0,0,1);assert.notDeepEqual(q,p);
 console.log({wet,light,outside,coverage:wet/(w*h)});
});
test('frozen optical cache is byte-identical for light movement, all sizes and wetness',async()=>{
 const {prepareCaps,paintPreparedCaps}=await import('../src/features/observable/condensationOptics.ts');
 let frames=0;
 for(const w of [240,390,499,500,760]){
  const h=Math.round(w*9/16),caps=capsFor(w,h),base=dryPixels(w,h),a=new Uint8ClampedArray(base.length),b=new Uint8ClampedArray(base.length);
  for(const t of [0,17.4,1000.3])for(const wet of [0,.17,1]){
   const c=prepareCaps(w,h,caps,t,wet);assert.ok(c);assert.ok(c.allocatedBytes<=8e6);assert.equal(c.rows.length,c.records*10);
   for(const [x,y] of [[0,0],[1,1],[-1,-1],[1.7,-2],[.23,-.91],[-.83,.12]]){
    paintCaps(a,base,w,h,caps,t,x,y,wet);paintPreparedCaps(b,base,c,x,y);assert.deepEqual(b,a);frames++;
   }
  }
 }
 console.log('Matched frozen light frames',frames);
});
test('cache preserves overwrite order for overlapping edge records, budget fallback',async()=>{
 const {prepareCaps,paintPreparedCaps}=await import('../src/features/observable/condensationOptics.ts');
 const w=240,h=135,base=dryPixels(w,h),a=new Uint8ClampedArray(base.length),b=new Uint8ClampedArray(base.length);
 const caps=[{x:60,y:50,radius:5,phase:1,floor:.9},{x:62,y:51,radius:6,phase:2,floor:.9}];
 const c=prepareCaps(w,h,caps,2,1);assert.ok(c);
 paintCaps(a,base,w,h,caps,2,.2,-.3);paintPreparedCaps(b,base,c,.2,-.3);assert.deepEqual(b,a);
 const huge=Array.from({length:300},()=>({x:100,y:60,radius:100,phase:1,floor:.9}));assert.equal(prepareCaps(w,h,huge,2,1),null);
});
