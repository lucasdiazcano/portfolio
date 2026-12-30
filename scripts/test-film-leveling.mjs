import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context);}});
const {FILM_LEVEL,DIFFUSIVITY4,LEVEL_MODES,LEVEL_MIN,LEVEL_MAX,FLUX_SPEED_BOUND,levelWeights,levelPoint,levelMetrics,supportedReflectance,supportedRGB,displayRGB,makeLevelLut,lookupLevelInto,buildLevelBasis,paintLevel}=await import('../src/features/observable/filmLeveling.ts');
assert.deepEqual([FILM_LEVEL.meanNm,FILM_LEVEL.domainM,FILM_LEVEL.viscosity,FILM_LEVEL.tension],[500,.00028,.025,.02]);
assert.ok(Math.abs(DIFFUSIVITY4-3.333333333333333e-20)<1e-33);
const refs=[[0,18.0277563773,2.17785913442e-8],[.02,17.1816365877,1.60245549653e-8],[.06,16.2531026187,1.17471228853e-8],[.2,14.6534805564,7.45733854398e-9],[.85,11.6342478433,3.57487809596e-9],[3.5,6.9517053441,1.06938044468e-9],[10,2.52335145988,1.339981113e-10],[16,1.05910851669,2.30488199797e-11]];
let maxMass=0,maxRms=0,maxFlux=0,maxEnergy=0;
for(const [t,rms,E] of refs){
 const m=levelMetrics(t);assert(Math.abs(m.rmsNm-rms)<1e-9);assert(Math.abs(m.energyJm2-E)<1e-18);
 let sum=0,squares=0;
 for(let y=0;y<40;y++)for(let x=0;x<40;x++){const q=levelPoint((x+.5)/40,(y+.5)/40,t);sum+=q.thicknessNm;squares+=(q.thicknessNm-500)**2;assert(q.thicknessNm>=LEVEL_MIN&&q.thicknessNm<=LEVEL_MAX);assert(Math.hypot(q.duUmS,q.dvUmS)<=FLUX_SPEED_BOUND+1e-12);}
 maxMass=Math.max(maxMass,Math.abs(sum/1600-500));maxRms=Math.max(maxRms,Math.abs(Math.sqrt(squares/1600)-rms));
 if(t>0&&t<16){
  const dt=1e-6,estimate=(levelMetrics(t+dt).energyJm2-levelMetrics(t-dt).energyJm2)/(2*dt);
  maxEnergy=Math.max(maxEnergy,Math.abs(estimate+m.dissipationWm2));
  for(let i=0;i<20;i++){const x=(i*.173+.13)%1,y=(i*.37+.21)%1,d=1e-5;const q=levelPoint(x,y,t);const div=(levelPoint(x+d,y,t).duUmS-levelPoint(x-d,y,t).duUmS+levelPoint(x,y+d,t).dvUmS-levelPoint(x,y-d,t).dvUmS)/(2*d*FILM_LEVEL.domainM);const ht=-FILM_LEVEL.meanNm*1e-6*div;maxFlux=Math.max(maxFlux,Math.abs(ht-q.dhdtNmS));}
 }
}
assert(maxMass<1e-10&&maxRms<1e-9&&maxFlux<1e-4&&maxEnergy<1e-15,JSON.stringify({maxMass,maxRms,maxFlux,maxEnergy}));
assert(Math.abs(supportedReflectance(550,0)-((1-1.8)/(1+1.8))**2)<1e-15);
for(let h=0;h<1400;h+=7.1){for(const nm of [380,450,550,650,780]){const r=supportedReflectance(nm,h);const a=(1-1.4)/(1+1.4),b=(1.4-1.8)/(1.4+1.8),phase=4*Math.PI*1.4*h/nm,c=Math.cos(phase),s=Math.sin(phase);const ref=((a+b*c)**2+(b*s)**2)/((1+a*b*c)**2+(a*b*s)**2);assert(Math.abs(r-ref)<2e-15);assert(r>=0&&r<=1);}}
const lut=makeLevelLut(),rgb=[0,0,0];let maxLut=0,maxCode=0;
for(let i=0;i<2001;i++){const h=LEVEL_MIN+(LEVEL_MAX-LEVEL_MIN)*(i+.37)/2002,d=displayRGB(h);lookupLevelInto(h,lut,rgb);for(let c=0;c<3;c++){maxLut=Math.max(maxLut,Math.abs(d[c]-rgb[c]));maxCode=Math.max(maxCode,Math.abs(Math.round(d[c])-Math.round(rgb[c])));}}
assert(maxCode<=1,JSON.stringify({maxCode,maxLut}));
const n=FILM_LEVEL.resolution,basis=buildLevelBasis(n),pixels=new Uint8ClampedArray(n*n*4);
let elapsed=[],direct=[];
for(const t of [0,.02,.06,.2,.85,3.5,10,16]){
 const start=performance.now();paintLevel(pixels,basis,lut,t,'colour');elapsed.push(performance.now()-start);
 if(t===0||t===16)fs.writeFileSync('/tmp/film-leveling-ts-'+t+'.rgba',pixels);
}
const directPixels=new Uint8ClampedArray(n*n*4);let directDelta=0;
function directPaint(t){
 const w=levelWeights(t);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let h=FILM_LEVEL.meanNm;
  for(let j=0;j<LEVEL_MODES.length;j++){const m=LEVEL_MODES[j];h+=m.amplitudeNm*w[j]*Math.cos(2*Math.PI*(m.m*(x+.5)/n+m.n*(y+.5)/n)+m.phase);}
  lookupLevelInto(h,lut,rgb);const i=(y*n+x)*4;directPixels[i]=rgb[0];directPixels[i+1]=rgb[1];directPixels[i+2]=rgb[2];directPixels[i+3]=255;
 }
}
elapsed=[];
for(let i=0;i<8;i++){
 const t=.31+i*.37;
 const fast=()=>{const start=performance.now();paintLevel(pixels,basis,lut,t,'colour');elapsed.push(performance.now()-start);};
 const slow=()=>{const start=performance.now();directPaint(t);direct.push(performance.now()-start);};
 if(i%2){slow();fast();}else{fast();slow();}
 for(let j=0;j<pixels.length;j++)directDelta=Math.max(directDelta,Math.abs(pixels[j]-directPixels[j]));
}
assert(directDelta<=1);
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
console.log(JSON.stringify({maxMass,maxRms,maxFlux,maxEnergy,maxLut,maxCode,directDelta,renderMedianMs:median(elapsed),directFieldLookupMedianMs:median(direct),renderRatio:median(direct)/median(elapsed)},null,2));
assert.throws(()=>levelWeights(-1));assert.throws(()=>levelWeights(17));assert.throws(()=>supportedReflectance(0,500));
