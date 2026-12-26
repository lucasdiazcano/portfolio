import {normalSource,ouStep,STEP_SECONDS,trapCoefficients,type Point,type TrapParameters} from './brownianTrap';

/** A camera integrates positions from one stationary, isotropic OU process.
 * Each equally weighted sample is interpreted as a midpoint of a nominal shutter interval.
 * This is discrete positional averaging, not a continuous shutter integral or an optical calibration.
 */
export const EXPOSURE_COUNTS=[1,4,12,30] as const;
export type ExposureSampleCount=typeof EXPOSURE_COUNTS[number];
export const EXPOSURE_ENSEMBLE_SIZE=256;
export type ExposureCase=Readonly<{
 samples:ExposureSampleCount; durationSeconds:number; positions:readonly Point[]; instant:Point; centroid:Point;
 observedCentroidRmsUm:number; expectedCentroidRmsUm:number; expectedRelativeRms:number;
 continuousCentroidRmsUm:number; expectedBlurRmsUm:number; observedBlurRmsUm:number;
}>;
export type ExposureWitness=Readonly<{
 dtSeconds:number; ensembleSize:number; seed:number; stationaryRmsUm:number; observedInstantRmsUm:number;
 D:number; tau:number; path:readonly Point[]; cases:readonly ExposureCase[];
}>;

/** Exact normalized covariance sum for M equally weighted stationary samples.
 * Sum over lags rather than a cancellation-prone quotient of powers near decay=1.
 */
export function discreteCentroidVarianceRatio(samples:number,decay:number):number {
 if(!Number.isSafeInteger(samples)||samples<1||samples>1200||!Number.isFinite(decay)||decay<0||decay>1)throw new RangeError('Invalid exposure covariance');
 let sum=samples,power=1;
 for(let lag=1;lag<samples;lag++){power*=decay;sum+=2*(samples-lag)*power}
 return Math.min(1,sum/(samples*samples));
}

/** Analytic variance ratio for a continuous rectangular exposure of length T.
 * Stable at very small T/τ via a convergent Taylor series of the exact integral.
 */
export function continuousCentroidVarianceRatio(durationSeconds:number,tau:number):number {
 if(!Number.isFinite(durationSeconds)||durationSeconds<0||!Number.isFinite(tau)||tau<=0)throw new RangeError('Invalid exposure duration');
 const a=durationSeconds/tau;
 if(!Number.isFinite(a))return 0;
 if(a<.01)return 1+a*(-1/3+a*(1/12+a*(-1/60+a*(1/360+a*(-1/2520+a/20160)))));
 return 2*(1+Math.expm1(-a)/a)/a;
}

/** Deterministic paired witness: each independent path is sampled once for all shutter lengths.
 * All positions use the same Gaussian stationary initialization and exact OU transition.
 * M=1 is one frozen sample. No extra localization noise, optical PSF, camera photon model or drag from nearby boundaries.
 */
export function exposureWitness(p:TrapParameters,seed=4711,n=EXPOSURE_ENSEMBLE_SIZE):ExposureWitness {
 if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(n)||n<1||n>8192)throw new RangeError('Invalid exposure ensemble');
 const c=trapCoefficients(p),initial=normalSource(seed^0x681f),innov=normalSource(seed^0xbc32);
 const counts=EXPOSURE_COUNTS, sums=new Float64Array(counts.length),blurSums=new Float64Array(counts.length);
 const firstPath:Point[]=[],firstCentroids:Point[]=[];
 const sd=Math.sqrt(c.variance),maxSamples=counts[counts.length-1];
 let instantaneousSum=0;
 for(let i=0;i<n;i++){
  let x=sd*initial(),y=sd*initial(),sumX=0,sumY=0,sumSquared=0,caseIndex=0;
  instantaneousSum+=x*x+y*y;
  for(let j=0;j<maxSamples;j++){
   if(j>0){x=ouStep(x,innov(),c);y=ouStep(y,innov(),c)}
   if(i===0)firstPath.push([x,y]);
   sumX+=x;sumY+=y;sumSquared+=x*x+y*y;
   const m=j+1;
   if(m===counts[caseIndex]){
    const cx=sumX/m,cy=sumY/m,centroidSquared=cx*cx+cy*cy;
    sums[caseIndex]+=centroidSquared;
    blurSums[caseIndex]+=Math.max(0,sumSquared/m-centroidSquared);
    if(i===0)firstCentroids.push([cx,cy]);
    caseIndex++;
   }
  }
 }
 const stationaryRmsUm=Math.sqrt(2*c.variance);
 return {dtSeconds:STEP_SECONDS,ensembleSize:n,seed,stationaryRmsUm,observedInstantRmsUm:Math.sqrt(instantaneousSum/n),D:c.D,tau:c.tau,path:firstPath,cases:counts.map((samples,index)=>{
  const durationSeconds=samples*STEP_SECONDS,ratio=discreteCentroidVarianceRatio(samples,c.decay);
  return {samples,durationSeconds,positions:firstPath.slice(0,samples),instant:firstPath[0],centroid:firstCentroids[index],
   expectedCentroidRmsUm:stationaryRmsUm*Math.sqrt(ratio),expectedRelativeRms:Math.sqrt(ratio),
   observedCentroidRmsUm:Math.sqrt(sums[index]/n),continuousCentroidRmsUm:stationaryRmsUm*Math.sqrt(continuousCentroidVarianceRatio(durationSeconds,c.tau)),
   expectedBlurRmsUm:stationaryRmsUm*Math.sqrt(Math.max(0,1-ratio)),observedBlurRmsUm:Math.sqrt(blurSums[index]/n)};
 })};
}
