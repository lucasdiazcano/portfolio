/** Display-code chroma projection using BT.709 coefficients.
 * Browser-decoded nonlinear RGB, full-range signed Cb/Cr, not measured
 * colorimetry, encoded YCbCr code values, legal range, or clipping analysis.
 * Every RGB sample contributes; alpha is not a fourth color coordinate.
 */
export const VECTOR_BINS=129;
export const VECTOR_NEUTRAL_RADIUS=.025;
const CB_DEN=2*9278*255,CR_DEN=2*7874*255;
const DENSITY_SCALE=65535,DENSITY_LOG=Math.log1p(DENSITY_SCALE);
export type VectorScope={
 width:number;height:number;bins:number;counts:Uint32Array;total:number;
 meanCb:number;meanCr:number;meanChroma:number;rmsChroma:number;
 neutralCount:number;neutralFraction:number;occupiedBins:number;
};
export function chroma709(r:number,g:number,b:number){
 if(![r,g,b].every(v=>Number.isInteger(v)&&v>=0&&v<=255))throw Error('Invalid RGB code');
 const y=2126*r+7152*g+722*b;
 return {cb:(10000*b-y)/CB_DEN,cr:(10000*r-y)/CR_DEN};
}
/** Exact nearest-center binning for rational chroma from 8-bit RGB.
 * Range −0.5…+0.5 inclusive, odd number of centers, tie goes positive.
 * All integer operands are exactly representable in Number at bounded bins.
 */
function bin(n:number,den:number,bins:number){
 return Math.floor(((2*n+den)*(bins-1)+den)/(2*den));
}
export function vectorPoint(cb:number,cr:number){
 if(!Number.isFinite(cb)||!Number.isFinite(cr)||Math.abs(cb)>.5||Math.abs(cr)>.5)throw Error('Invalid signed chroma');
 return {x:(cb+.5)*100,y:(.5-cr)*100};
}
export function vectorscope(rgba:Uint8ClampedArray|Uint8Array,width:number,height:number,bins=VECTOR_BINS):VectorScope{
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>4_194_304||!Number.isInteger(bins)||bins<3||bins>257||bins%2!==1||rgba.length!==width*height*4)throw Error('Invalid vectorscope dimensions');
 const total=width*height,counts=new Uint32Array(bins*bins),neutral2=VECTOR_NEUTRAL_RADIUS*VECTOR_NEUTRAL_RADIUS;
 let sumCb=0,sumCr=0,sumChroma=0,sumChroma2=0,neutralCount=0,occupiedBins=0;
 for(let i=0;i<rgba.length;i+=4){
  const r=rgba[i],g=rgba[i+1],b=rgba[i+2],y=2126*r+7152*g+722*b;
  const cbNum=10000*b-y,crNum=10000*r-y;
  const cb=cbNum/CB_DEN,cr=crNum/CR_DEN,chroma2=cb*cb+cr*cr;
  const index=bin(crNum,CR_DEN,bins)*bins+bin(cbNum,CB_DEN,bins);
  if(counts[index]===0)occupiedBins++;
  counts[index]++;
  sumCb+=cbNum;sumCr+=crNum;sumChroma+=Math.sqrt(chroma2);sumChroma2+=chroma2;
  neutralCount+=Number(chroma2<=neutral2);
 }
 return {width,height,bins,counts,total,meanCb:sumCb/(total*CB_DEN),meanCr:sumCr/(total*CR_DEN),
  meanChroma:sumChroma/total,rmsChroma:Math.sqrt(sumChroma2/total),
  neutralCount,neutralFraction:neutralCount/total,occupiedBins};
}
/** Fixed log density of each joint bin as a proportion of ALL input pixels.
 * Neutral tint encodes population, not chroma hue. Positive Cr is up.
 */
export function vectorRaster(data:VectorScope){
 const {bins,counts,total}=data;
 if(!Number.isInteger(bins)||bins<3||bins>257||bins%2!==1||counts.length!==bins*bins||!Number.isInteger(total)||total<1)throw Error('Invalid vectorscope raster');
 const out=new Uint8ClampedArray(bins*bins*4);
 for(let cr=0;cr<bins;cr++)for(let cb=0;cb<bins;cb++){
  const n=counts[cr*bins+cb],a=Math.min(1,Math.log1p(DENSITY_SCALE*n/total)/DENSITY_LOG);
  const i=((bins-1-cr)*bins+cb)*4;
  out[i]=Math.round(6+(166-6)*a);
  out[i+1]=Math.round(14+(230-14)*a);
  out[i+2]=Math.round(23+(249-23)*a);
  out[i+3]=255;
 }
 return out;
}
