import {packetCenter,nativeFrameCount,WAVELENGTHS} from './capillaryWave';
export const COMPARE_FRAMES=[0,12,24,36,48,60,72,84,96,108,119] as const;
export const COMPARE_NAMES=['capillary','crossover','gravity'] as const;
export function compareFrame(step:number){
 if(!Number.isInteger(step)||step<0||step>=COMPARE_FRAMES.length)throw new RangeError('Invalid comparison step');
 const frame=COMPARE_FRAMES[step],timeS=frame*.5/(nativeFrameCount-1);
 const positions=WAVELENGTHS.map((_,i)=>packetCenter(i,frame).positionM);
 return {frame,timeS,row:Math.floor(step/4),col:step%4,positions,leadCm:(positions[0]-positions[2])*100};
}
