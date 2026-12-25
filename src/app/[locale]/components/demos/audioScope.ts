export type AudioCue={start:number;end:number;text:string};
export function clampSourceCursor(value:number,start:number,end:number):number{
 if(![value,start,end].every(Number.isFinite)||end<=start)throw new RangeError('Invalid source interval');
 return Math.max(start,Math.min(end-.01,value));
}
export function relativePosition(value:number,start:number,end:number):number{
 if(![value,start,end].every(Number.isFinite)||end<=start)throw new RangeError('Invalid source interval');
 return Math.max(0,Math.min(1,(value-start)/(end-start)));
}
export function overlapCue(c:AudioCue,start:number,end:number):{start:number;end:number}|null{
 const a=Math.max(c.start,start),b=Math.min(c.end,end);return b>a?{start:a,end:b}:null;
}
export function activeCue(cues:readonly AudioCue[],at:number):AudioCue|undefined{
 return cues.find(c=>at>=c.start&&at<c.end);
}
export function sourceTimeLabel(sec:number):string{
 const ms=Math.max(0,Math.round(sec*1000));return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
