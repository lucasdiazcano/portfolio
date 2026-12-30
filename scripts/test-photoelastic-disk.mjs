import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {test} from 'node:test';
registerHooks({resolve(specifier,context,next){return next(specifier==='./thinFilm'?specifier+'.ts':specifier,context)}});
const {DISK,diskStress,orientationFactor,transmission,whiteTransmission,makePhotoelasticLut,lookupPhotoelasticLut,LUT_MAX_NM,displayPhotoelastic}=await import('../src/features/observable/photoelasticDisk.ts');
test('Brazilian disk exact center, symmetry, traction-free rim, and masked load singularities',()=>{
 const p=650,c=DISK.radius,t=DISK.thickness,s=diskStress(0,0,p),q=p/(Math.PI*c*t);
 assert(Math.abs(s.xx-q)<1e-9&&Math.abs(s.yy+3*q)<1e-9&&s.xy===0);
 assert(Math.abs(s.difference-4*q)<1e-9);
 assert(Math.abs(s.retardanceNm-DISK.stressOptic*t*4*q*1e9)<1e-10);
 assert.equal(diskStress(0,1,p),null);assert.equal(diskStress(.05,.97,p),null);
 for(let i=0;i<200;i++){
 const a=i*2*Math.PI/200,x=Math.cos(a),y=Math.sin(a),v=diskStress(x,y,p);
 if(v){assert(Math.abs(v.xx*x+v.xy*y)<1e-6);assert(Math.abs(v.xy*x+v.yy*y)<1e-6)}
 }
 const v=diskStress(.4,.3,p),w=diskStress(-.4,.3,p),z=diskStress(.4,-.3,p);
 assert.equal(v.xx,w.xx);assert.equal(v.yy,z.yy);assert.equal(v.xy,-w.xy);assert.equal(v.xy,-z.xy);
 assert.equal(diskStress(.1,.2,0).difference,0);
 let max=0;for(let j=0;j<440;j++)for(let i=0;i<440;i++){const x=(i+.5-220)/181,y=(220-j-.5)/181;if(x*x+y*y<=1)max=Math.max(max,diskStress(x,y,1000)?.retardanceNm??0)}
 assert(max<LUT_MAX_NM,max);
});
test('crossed linear vs circular, exact retardance half-wave/full-wave, fixed spectral LUT',()=>{
 assert.equal(orientationFactor(0,0,'linear'),0);assert(Math.abs(orientationFactor(0,45,'linear')-1)<1e-15);
 assert.equal(orientationFactor(.75,22,'circular'),1);assert.equal(transmission(0,550),0);assert.equal(transmission(275,550),1);assert(transmission(550,550)<1e-30);
 assert.deepEqual(displayPhotoelastic(whiteTransmission(0)),[0,0,0]);
 const lut=makePhotoelasticLut(),out=[0,0,0];let worst=0;
 for(let i=0;i<2000;i++){const r=LUT_MAX_NM*(i+.37)/2000,v=whiteTransmission(r),w=lookupPhotoelasticLut(lut,r,out);for(let c=0;c<3;c++)worst=Math.max(worst,Math.abs(v[c]-w[c]))}
 assert(worst<.00005,worst);
});
test('actual full-load disk pixels preserve exact byte transfer with shared sRGB acceleration',async()=>{
 const {srgbCode,srgbCodeReference}=await import('../src/features/observable/sceneLinearLightMix.ts');
 const lut=makePhotoelasticLut(),tmp=[0,0,0],linear=[];
 for(let j=0;j<440;j++)for(let i=0;i<440;i++){const x=(i+.5-220)/181,y=(220-j-.5)/181;if(x*x+y*y>1)continue;const p=diskStress(x,y,1000);if(!p)continue;lookupPhotoelasticLut(lut,p.retardanceNm,tmp);for(const mode of ['circular','linear']){const f=orientationFactor(p.angle,37,mode);linear.push(tmp[0]*f,tmp[1]*f,tmp[2]*f)}}
 const a=new Uint8Array(linear.length),b=new Uint8Array(linear.length),source=Float64Array.from(linear);
 const direct=()=>{for(let i=0;i<source.length;i++)a[i]=srgbCodeReference(source[i])};
 const fast=()=>{for(let i=0;i<source.length;i++)b[i]=srgbCode(source[i])};
 direct();fast();assert.deepEqual(a,b);
 const timing=fn=>{const start=performance.now();fn();return performance.now()-start};
 const d=[],f=[];for(let i=0;i<12;i++){if(i%2){d.push(timing(direct));f.push(timing(fast))}else{f.push(timing(fast));d.push(timing(direct))}}
 const med=x=>x.sort((a,b)=>a-b)[Math.floor(x.length/2)];
 console.log({channels:source.length,mismatch:0,directMedianMs:med(d),acceleratedMedianMs:med(f)});
});
