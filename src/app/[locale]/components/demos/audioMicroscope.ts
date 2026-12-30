export const RATE=48000,NFFT=4096,HOP=960,ROWS=128,STRIDE=284,MAX_BYTES=241400;
export type SpectrumEntry={id:string;file:string;lo:number;hi:number;columns:number;bytes:number;sha256:string};
export type SpectrumFrame={center:number;column:number;db:number[];powers:number[];total:number};
export const BANDS=[0,80,300,1000,3000,8000,24000] as const;
export const rowHz=(row:number)=>8000*Math.pow(.01,clampIndex(row,ROWS)/(ROWS-1));
export function clampIndex(value:number,count:number){
 if(!Number.isFinite(value)||!Number.isInteger(count)||count<1)throw new RangeError('Invalid analysis index');
 return Math.max(0,Math.min(count-1,Math.floor(value)));
}
export const frequencyRow=(fraction:number)=>clampIndex(fraction*ROWS,ROWS);
export function frameColumn(at:number,entry:SpectrumEntry){
 // Half-open time bins avoid the decimal representation of e.g. 8.08/0.02.
 return clampIndex(Math.floor((at-entry.lo)*RATE/HOP+1e-9),entry.columns);
}
export function readSpectrum(data:DataView,entry:SpectrumEntry,at:number):SpectrumFrame{
 const column=frameColumn(at,entry),off=column*STRIDE;
 if(data.byteLength!==entry.bytes)throw new Error('Invalid spectrum data');
 const db=Array.from({length:ROWS},(_,i)=>data.getInt16(off+2*i,true)/100);
 const powers=Array.from({length:6},(_,i)=>data.getFloat32(off+ROWS*2+4*i,true));
 return {center:entry.lo+(column+.5)*HOP/RATE,column,db,powers,total:data.getFloat32(off+ROWS*2+24,true)};
}
export function validateSpectrum(bytes:ArrayBuffer,entry:SpectrumEntry){
 if(entry.bytes!==entry.columns*STRIDE||entry.columns!==(entry.hi-entry.lo)*RATE/HOP||entry.bytes>MAX_BYTES||bytes.byteLength!==entry.bytes||entry.bytes<=0)throw new Error('Invalid spectrum length');
 const view=new DataView(bytes);
 for(let col=0;col<entry.columns;col++){
   const off=col*STRIDE;
   for(let i=0;i<ROWS;i++)if(view.getInt16(off+2*i,true)<-15000)throw new Error('Invalid spectral row');
   const total=view.getFloat32(off+ROWS*2+24,true);
   let sum=0;
   for(let i=0;i<6;i++){const v=view.getFloat32(off+ROWS*2+4*i,true);if(!Number.isFinite(v)||v<0)throw new Error('Invalid spectral power');sum+=v;}
   if(!Number.isFinite(total)||total<0||Math.abs(sum-total)>Math.max(1e-12,total*1e-6))throw new Error('Inconsistent spectral power');
 }
 return view;
}
export async function loadSpectrum(entry:SpectrumEntry,signal:AbortSignal){
 if(entry.bytes!==entry.columns*STRIDE||entry.bytes>MAX_BYTES||entry.bytes<=0||!/^[a-z]+\.spectrum\.bin$/.test(entry.file)||! /^[a-f0-9]{64}$/.test(entry.sha256))throw new Error('Invalid spectrum manifest');
 const response=await fetch('/demos/audio-scope/'+entry.file,{signal});
 if(!response.ok||!response.body)throw new Error('Spectrum unavailable');
 const reader=response.body.getReader(),bytes=new Uint8Array(entry.bytes);let off=0;
 try{
   while(true){const {value,done}=await reader.read();if(done)break;if(off+value.length>bytes.length)throw new Error('Spectrum exceeds bounded length');bytes.set(value,off);off+=value.length;}
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 if(off!==bytes.length||signal.aborted)throw new Error('Incomplete spectrum');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(signal.aborted||hash!==entry.sha256)throw new Error('Spectrum digest mismatch');
 return validateSpectrum(bytes.buffer,entry);
}
export const powerDb=(power:number)=>power>0?10*Math.log10(power):null;
export const powerShare=(power:number,total:number)=>total>0?100*power/total:null;
