/** Local reproducible CPU benchmark on public continuity assets. Image decoder
 * excluded from timing; not browser/GPU FPS. Same raw-pixel sample & stats. */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {vectorscope,VECTOR_BINS,VECTOR_NEUTRAL_RADIUS} from '../src/app/[locale]/components/demos/vectorscope.ts';
function reference(a,w,h,bins=VECTOR_BINS){
 const counts=new Uint32Array(bins*bins);
 let scb=0,scr=0,sch=0,sch2=0,neutralCount=0,occupiedBins=0;
 for(let i=0;i<a.length;i+=4){
  const r=a[i]/255,g=a[i+1]/255,b=a[i+2]/255,Y=.2126*r+.7152*g+.0722*b;
  const cb=(b-Y)/(2*(1-.0722)),cr=(r-Y)/(2*(1-.2126)),mag=Math.hypot(cb,cr);
  const j=Math.round((cr+.5)*(bins-1))*bins+Math.round((cb+.5)*(bins-1));
  if(counts[j]===0)occupiedBins++;counts[j]++;
  scb+=cb;scr+=cr;sch+=mag;sch2+=mag*mag;neutralCount+=Number(mag<=VECTOR_NEUTRAL_RADIUS);
 }
 const total=w*h;
 return {counts,total,meanCb:scb/total,meanCr:scr/total,meanChroma:sch/total,rmsChroma:Math.sqrt(sch2/total),neutralCount,occupiedBins};
}
const frames=['cut-before','cut-after','hold-before','hold-after','motion-before','motion-after'];
const input=[];
for(const name of frames){
 const {data,info}=await sharp(path.join('public/observable/continuity',name+'.webp')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.equal(info.channels,4); input.push({name,data,info});
}
function pass(fn){return input.map(({data,info})=>fn(data,info.width,info.height))}
pass(reference);pass(vectorscope);
const baseline=[],candidate=[];let a,b;
for(let i=0;i<6;i++){
 let t=performance.now();a=pass(reference);baseline.push(performance.now()-t);
 t=performance.now();b=pass(vectorscope);candidate.push(performance.now()-t);
}
const rows=[];
for(let i=0;i<input.length;i++){
 const x=a[i],y=b[i],info=input[i].info;
 const err=x.counts.reduce((s,v,k)=>s+Math.abs(v-y.counts[k]),0);
 const scalarErr=Math.max(...['meanCb','meanCr','meanChroma','rmsChroma'].map(k=>Math.abs(x[k]-y[k])));
 assert.equal(err,0);assert.ok(scalarErr<1e-11);assert.equal(x.neutralCount,y.neutralCount);assert.equal(x.occupiedBins,y.occupiedBins);
 rows.push({name:input[i].name,width:info.width,height:info.height,total:y.total,histogramL1Error:err,scalarMaxAbsError:scalarErr,meanCb:y.meanCb,meanCr:y.meanCr,meanChroma:y.meanChroma,rmsChroma:y.rmsChroma,neutralFraction:y.neutralFraction,occupiedBins:y.occupiedBins,decodedAlphaNonopaque:input[i].data.filter((v,k)=>k%4===3&&v!==255).length});
}
const median=a=>{const s=[...a].sort((a,b)=>a-b);return (s[2]+s[3])/2};
const report={frames:rows,baselineSamplesMs:baseline,candidateSamplesMs:candidate,speedup:median(baseline)/median(candidate),inputPixels:rows.reduce((s,r)=>s+r.total,0),scope:'CPU on already decoded actual public WebP; same histogram and raw signed chroma stats, no GPU/FPS'};
console.log(JSON.stringify(report,null,2));
const output=process.argv.indexOf('--output');
if(output!==-1){const destination=process.argv[output+1];if(!destination)throw Error('--output needs a path');fs.writeFileSync(destination,JSON.stringify(report,null,2)+'\n');}
