/** Original public synthetic rotor: exact scalar coverage integral for rectangular pixel exposure. */
export const ROTOR_BLADES=5,ROTOR_PERIOD=2*Math.PI/ROTOR_BLADES;
export const ROTOR_RPMS=[0,300,600,900] as const;
export const ROTOR_READOUTS=[0,8,16,24] as const;
export const ROTOR_EXPOSURES=[.5,2,6] as const;
export type ScanDirection=1|-1;
export type RotorSettings=Readonly<{rpm:number;readoutMs:number;exposureMs:number;direction:ScanDirection;phaseDeg:number}>;
export function rowCenter(y:number,height:number,readoutMs:number,direction:ScanDirection){
 if(!Number.isInteger(y)||y<0||y>=height||!Number.isInteger(height)||height<=0||!Number.isFinite(readoutMs)||readoutMs<0||(direction!==1&&direction!==-1))throw new RangeError('Invalid sensor row');
 return direction*((y+.5)/height-.5)*readoutMs/1000;
}
export function periodicPrimitive(x:number,width:number,period=ROTOR_PERIOD){
 const n=Math.floor(x/period);return n*width+Math.max(0,Math.min(width,x-n*period));
}
export function angularCoverage(center:number,span:number,start:number,width:number,period=ROTOR_PERIOD){
 if(span===0){const x=center-start;return x-period*Math.floor(x/period)<width?1:0;}
 const a=center-start-span/2,b=a+span;
 return Math.min(1,Math.max(0,(periodicPrimitive(b,width,period)-periodicPrimitive(a,width,period))/span));
}
export function rotorAngularSpan(rpm:number,ms:number){return rpm*(2*Math.PI/60)*ms/1000;}
export function rotorPhaseAtRow(s:RotorSettings,y:number,height:number){
 return s.phaseDeg*Math.PI/180+s.rpm*(2*Math.PI/60)*rowCenter(y,height,s.readoutMs,s.direction);
}
/** Blade is a swept angular sector (same geometry and pose across global and rolling clocks). */
export function bladeProfile(r:number){
 const u=Math.max(0,Math.min(1,(r-.19)/.70)),start=-.20+.77*u**1.44,width=.66-.32*u+.045*Math.sin(Math.PI*u);
 return {start,width};
}
