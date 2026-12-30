import {DOPPLER,DOPPLER_SPEEDS,retardedSound,pressureProxy,type DopplerMode} from './dopplerAcoustic';
export const AUDITION={duration:2,start:-1,earOffset:.09,observerY:2,phaseGain:.12,distanceGain:.2,fade:.02} as const;
export const PRESSURE_PROBES=[-AUDITION.earOffset,AUDITION.earOffset] as const;
export type AuditionReading=ReturnType<typeof auditionReading>;
function speedValid(speed:number){if(!DOPPLER_SPEEDS.some(v=>v===speed))throw new RangeError('Unsupported audition speed');}
export function auditionReading(time:number,speed:number){
 speedValid(speed);if(!Number.isFinite(time)||time<-1||time>1)throw new RangeError('Invalid audition time');
 const left=retardedSound(PRESSURE_PROBES[0],AUDITION.observerY,time,speed),right=retardedSound(PRESSURE_PROBES[1],AUDITION.observerY,time,speed);
 const center=retardedSound(0,AUDITION.observerY,time,speed);
 const tau=center.tau,x=speed*tau;
 const arrivalL=tau+Math.hypot(PRESSURE_PROBES[0]-x,AUDITION.observerY)/DOPPLER.soundSpeed;
 const arrivalR=tau+Math.hypot(PRESSURE_PROBES[1]-x,AUDITION.observerY)/DOPPLER.soundSpeed;
 return {left,right,center,sameEmissionITD:arrivalR-arrivalL,retardedEmissionDifference:right.tau-left.tau};
}
export function fadeEnvelope(index:number,count:number,rate:number){
 if(!Number.isInteger(index)||index<0||index>=count||!Number.isFinite(rate)||rate<=0)throw new RangeError('Invalid sample');
 const d=Math.min(index,count-1-index)/(AUDITION.fade*rate),s=Math.sin(Math.PI/2*Math.min(1,d));
 return s*s;
}
export function auditionSampleCount(rate:number){
 if(!Number.isInteger(rate)||rate<8000||rate>192000)throw new RangeError('Unsupported sample rate');
 return rate*AUDITION.duration;
}
export function fillAuditionChannels(rate:number,speed:number,mode:DopplerMode,left:Float32Array,right:Float32Array){
 speedValid(speed);if(mode!=='phase'&&mode!=='amplitude')throw new RangeError('Invalid audition mode');
 const count=auditionSampleCount(rate);if(left.length!==count||right.length!==count)throw new RangeError('Invalid audition buffers');
 const gain=mode==='phase'?AUDITION.phaseGain:AUDITION.distanceGain;let peak=0;
 for(let i=0;i<count;i++){
  if(i===0||i===count-1){left[i]=0;right[i]=0;continue;}
  const t=AUDITION.start+i/rate,envelope=fadeEnvelope(i,count,rate)*gain;
  const l=pressureProxy(retardedSound(PRESSURE_PROBES[0],AUDITION.observerY,t,speed),mode),r=pressureProxy(retardedSound(PRESSURE_PROBES[1],AUDITION.observerY,t,speed),mode);
  if(l===null||r===null)throw new RangeError('Near-source mask entered');
  left[i]=l*envelope;right[i]=r*envelope;
  peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
 }
 return peak;
}
export function makeAuditionBuffer(context:BaseAudioContext,speed:number,mode:DopplerMode){
 const count=auditionSampleCount(context.sampleRate),buffer=context.createBuffer(2,count,context.sampleRate);
 const peak=fillAuditionChannels(context.sampleRate,speed,mode,buffer.getChannelData(0),buffer.getChannelData(1));
 return {buffer,peak};
}
