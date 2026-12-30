import {detectorSpectrum,silicaIndex,tracePrism,SPECTRAL_BANDS} from './prismOptics';
export const PRISMA_MIN_INCIDENCE=Math.asin(silicaIndex(550)/2)*180/Math.PI;
export const PRISMA_DETECTOR_AXIS=Object.freeze({min:-.6,max:.4,distanceMm:35});
export function prismaDetectorReading(incidence:number){
 if(!Number.isFinite(incidence)||incidence<42||incidence>64)throw new RangeError('profile incidence');
 const {samples}=detectorSpectrum(incidence,SPECTRAL_BANDS,PRISMA_DETECTOR_AXIS.distanceMm/10),green=tracePrism(550,incidence);
 const positions=samples.map(v=>{if(v.positionMm===null)throw new Error('Detector ray missed');return v.positionMm});
 return {samples,spread:Math.max(...positions)-Math.min(...positions),deviation:Math.abs(green.angle-Math.atan2(green.incident[1],green.incident[0]))*180/Math.PI};
}
