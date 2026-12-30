/** Optional private A/B motion witness: same cached analytic renderer, exact physical clock. */
import {registerHooks} from 'node:module';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context);}});
const {FILM_LEVEL,buildLevelBasis,makeLevelLut,paintLevel,levelMetrics}=await import('../src/features/observable/filmLeveling.ts');
const out=process.argv[2];if(!out)throw Error('Specify local output directory');
mkdirSync(out,{recursive:true});const n=FILM_LEVEL.resolution,basis=buildLevelBasis(n),lut=makeLevelLut(),rgba=new Uint8ClampedArray(n*n*4),rgb=new Uint8Array(n*n*3),frames=[];
for(let i=0;i<192;i++){
 // First 48 native frames cover 0–0.5 physical seconds at ~0.25×;
 // remaining frames advance linearly to 16s. No interpolated pictures.
 const t=i<48?.5*i/48:.5+15.5*(i-48)/143;
 paintLevel(rgba,basis,lut,t,'colour');for(let p=0;p<n*n;p++){rgb[p*3]=rgba[p*4];rgb[p*3+1]=rgba[p*4+1];rgb[p*3+2]=rgba[p*4+2];}
 const path=join(out,'field-'+String(i).padStart(3,'0')+'.rgb');writeFileSync(path,rgb);
 frames.push({i,physicalSeconds:t,rmsNm:levelMetrics(t).rmsNm});
}
writeFileSync(join(out,'frames.json'),JSON.stringify({width:n,height:n,fps:24,frames}));
