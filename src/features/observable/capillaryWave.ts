import centroidData from './capillaryCentroids';
/** Linear, inviscid capillary-gravity waves at the free surface of deep water. */
export const WATER={density:998.2,surfaceTension:0.07275,g:9.80665} as const;
export const WAVELENGTHS=[5,17.2,60] as const;
export type Wavelength=typeof WAVELENGTHS[number];
export function dispersion(wavelengthMm:number){
 if(!Number.isFinite(wavelengthMm)||wavelengthMm<=0)throw new RangeError('Positive finite wavelength required');
 const k=2*Math.PI/(wavelengthMm/1000),capillary=WATER.surfaceTension/WATER.density;
 const omega=Math.sqrt(WATER.g*k+capillary*k**3);
 const phase=omega/k,group=(WATER.g+3*capillary*k*k)/(2*omega);
 return {k,omega,phase,group,frequency:omega/(2*Math.PI),capillaryFraction:capillary*k*k/(WATER.g+capillary*k*k)};
}
export const crossoverMm=2000*Math.PI*Math.sqrt(WATER.surfaceTension/(WATER.density*WATER.g));

// Independent quadrature witness: centroid of squared complex-envelope magnitude
// on [-0.24,0.24] m, t=.35 s, compared with central group prediction.
export const CENTROIDS_M=[-0.0031556585841887373,-0.07923567663734986,-0.09537729936058689] as const;
export const nativeFrameCount=centroidData.physicalTimes;
export function packetCenter(index:number,frame:number|null){
 if(!Number.isInteger(index)||index<0||index>=WAVELENGTHS.length)throw new RangeError('Invalid wavelength index');
 if(frame!==null&&!Number.isFinite(frame))throw new RangeError('Finite frame required');
 const i=frame===null?nativeFrameCount:Math.max(0,Math.min(nativeFrameCount-1,Math.floor(frame)));
 return {positionM:centroidData.centroidsM[index][i],timeS:frame===null?centroidData.referenceTime:i*.5/(nativeFrameCount-1)};
}
export function frameAtPlayback(seconds:number){if(!Number.isFinite(seconds))throw new RangeError('Finite playback time required');return Math.max(0,Math.min(nativeFrameCount-1,Math.floor(seconds*24)));}

