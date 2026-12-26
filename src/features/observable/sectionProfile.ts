export type SectionSlice={positionMm:number;paths:string[];counts:number[];lengthsMm:number[];crossingTriangles:number};
export type SectionProfile={rows:SectionSlice[];positionsMm:number[];positions01:number[];totalMm:number[];componentMm:number[][];maxTotalMm:number};
const finiteNonnegative=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const intNonnegative=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
export function buildSectionProfile(raw:unknown,count=25,n=7):SectionProfile{
 if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(n)||n<1||!Array.isArray(raw)||raw.length!==count)throw new Error('Invalid section shape');
 let last=-Infinity;
 const rows=Array.from(raw).map((r:unknown):SectionSlice=>{
  if(!r||typeof r!=='object')throw new Error('Invalid section row');
  const {positionMm,paths,counts,lengthsMm,crossingTriangles}=r as Record<string,unknown>;
  if(typeof positionMm!=='number'||!Number.isFinite(positionMm)||positionMm<=last||!Array.isArray(paths)||paths.length!==n||![...paths].every((p:unknown)=>typeof p==='string')||!Array.isArray(counts)||counts.length!==n||![...counts].every(intNonnegative)||!Array.isArray(lengthsMm)||lengthsMm.length!==n||![...lengthsMm].every(finiteNonnegative)||!intNonnegative(crossingTriangles)||counts.some((c,i)=>Boolean(c)!==Boolean(lengthsMm[i])||Boolean(c)!==Boolean(paths[i]))||counts.reduce((sum,v)=>sum+v,0)>crossingTriangles)throw new Error('Invalid section row');
  last=positionMm;
  return {positionMm,paths:[...paths] as string[],counts:[...counts] as number[],lengthsMm:[...lengthsMm] as number[],crossingTriangles};
 });
 const positionsMm=rows.map(r=>r.positionMm),lo=positionsMm[0],span=positionsMm[count-1]-lo;
 if(!Number.isFinite(span)||span<=0)throw new Error('Invalid position range');
 const positions01=positionsMm.map(v=>(v-lo)/span);
 const totalMm=rows.map(r=>r.lengthsMm.reduce((s,v)=>s+v,0));
 if(!totalMm.every(finiteNonnegative))throw new Error('Invalid total length');
 const componentMm=Array.from({length:n},(_,i)=>rows.map(r=>r.lengthsMm[i]));
 return {rows,positionsMm,positions01,totalMm,componentMm,maxTotalMm:Math.max(0,...totalMm)};
}
export function sectionTrace(profile:SectionProfile,component:number|null):readonly number[]{
 if(component===null)return profile.totalMm;
 if(!Number.isSafeInteger(component)||component<0||component>=profile.componentMm.length)throw new RangeError('Invalid component');
 return profile.componentMm[component];
}
function checkIndex(values:readonly number[],index:number){if(!Number.isSafeInteger(index)||index<0||index>=values.length)throw new RangeError('Invalid plane index');}
export function nearestSectionPlane(profile:SectionProfile,positionMm:number):number{
 if(!Number.isFinite(positionMm))throw new RangeError('Invalid plane position');
 return profile.positionsMm.reduce((j,v,i)=>Math.abs(v-positionMm)<Math.abs(profile.positionsMm[j]-positionMm)?i:j,0);
}
export function adjacentPresentPlane(values:readonly number[],index:number,direction:-1|1):number|null{
 checkIndex(values,index);if(direction!==-1&&direction!==1)throw new RangeError('Invalid direction');
 for(let i=index+direction;i>=0&&i<values.length;i+=direction)if(values[i]>0)return i;
 return null;
}
export function nearestLocalPeak(values:readonly number[],index:number):number|null{
 checkIndex(values,index);let best:number|null=null;
 for(let l=0;l<values.length;){let r=l;while(r+1<values.length&&values[r+1]===values[l])r++;
  if(values[l]>0&&(l===0||values[l]>values[l-1])&&(r===values.length-1||values[r]>values[r+1])){
   const p=Math.min(r,Math.max(l,index));if(best===null||Math.abs(p-index)<Math.abs(best-index))best=p;
  }l=r+1;
 }return best;
}
export function nearestMaximumPlane(values:readonly number[],index:number):number|null{
 checkIndex(values,index);const maximum=Math.max(0,...values);if(maximum===0)return null;
 let best:number|null=null;for(let i=0;i<values.length;i++)if(values[i]===maximum&&(best===null||Math.abs(i-index)<Math.abs(best-index)))best=i;return best;
}
