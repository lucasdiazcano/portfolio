// Eternal sinusoidal scalar source in homogeneous 3D space; plane cut z=0.
// Units SI. Subsonic constant source velocity along +x, stationary observer.
import {srgbCode} from './sceneLinearLightMix';
export const DOPPLER={soundSpeed:343,frequency:400,observerX:0,observerY:2,xHalf:10,yHalf:5.625,timeHalf:.06,maskRadius:.2} as const;
export const DOPPLER_SPEEDS=[0,30,60,100] as const;
export const DOPPLER_WIDTH=560,DOPPLER_HEIGHT=315;
export type DopplerMode='amplitude'|'phase';
const c=DOPPLER.soundSpeed,f=DOPPLER.frequency;
/** Exact causal retarded solution, from c²Δ²=|r+vΔ e_x|². */
export function retardedSound(x:number,y:number,time:number,speed:number){
 if(![x,y,time,speed].every(Number.isFinite)||speed<0||speed>=c)throw new RangeError('Invalid subsonic source');
 const dx=x-speed*time,a=c*c-speed*speed,d2=dx*dx+y*y,b=speed*dx;
 const delay=(b+Math.sqrt(b*b+a*d2))/a,range=c*delay,tau=time-delay;
 const nx=range>0?(dx+speed*delay)/range:0,doppler=1-speed*nx/c;
 return {delay,range,tau,nx,doppler,frequency:f/doppler,emissionX:speed*tau,currentX:speed*time};
}
export function pressureProxy(sample:ReturnType<typeof retardedSound>,mode:DopplerMode='amplitude'){
 if(sample.range<DOPPLER.maskRadius)return null;
 const phase=Math.sin(2*Math.PI*f*sample.tau);
 return mode==='phase'?phase:phase/(sample.range*sample.doppler);
}
export const receiver=(time:number,speed:number)=>retardedSound(DOPPLER.observerX,DOPPLER.observerY,time,speed);
// Fixed signed divergent display. 0 is a low-luminance neutral; negative blue,
// positive gold. Saturation at ±1 (1m reference amplitude), no auto exposure.
const PALETTE_N=4097;
let palette:Uint8Array|undefined;
export function pressureColor(value:number):[number,number,number]{
 const m=Math.min(1,Math.abs(value)),base=[.006,.014,.025],end=value<0?[.025,.46,.80]:[1,.47,.075];
 return [srgbCode(base[0]+m*(end[0]-base[0])),srgbCode(base[1]+m*(end[1]-base[1])),srgbCode(base[2]+m*(end[2]-base[2]))];
}
function makePalette(){
 const table=new Uint8Array(PALETTE_N*3);
 for(let i=0;i<PALETTE_N;i++)table.set(pressureColor(2*i/(PALETTE_N-1)-1),3*i);
 return table;
}
export function pressureRaster(time:number,speed:number,mode:DopplerMode,out:Uint8ClampedArray,width=DOPPLER_WIDTH,height=DOPPLER_HEIGHT){
 if(!Number.isFinite(time)||!DOPPLER_SPEEDS.some(v=>v===speed)||out.length!==width*height*4)throw new RangeError('Invalid raster control');
 palette??=makePalette();
 const a=c*c-speed*speed,sx=speed*time;
 // Homogeneous free space and source on y=0 imply exact even symmetry.
 for(let j=0;j<Math.ceil(height/2);j++){
 const y=DOPPLER.yHalf*(1-2*(j+.5)/height),y2=y*y;
 for(let i=0;i<width;i++){
 const x=DOPPLER.xHalf*(2*(i+.5)/width-1),dx=x-sx,b=speed*dx;
 const delay=(b+Math.sqrt(b*b+a*(dx*dx+y2)))/a,range=c*delay,p=(j*width+i)*4;
 if(range<DOPPLER.maskRadius){out[p]=44;out[p+1]=46;out[p+2]=49;}
 else {
 const doppler=1-speed*(dx+speed*delay)/(c*range),phase=Math.sin(2*Math.PI*f*(time-delay));
 const v=mode==='phase'?phase:phase/(range*doppler),index=3*Math.round((Math.max(-1,Math.min(1,v))+1)*(PALETTE_N-1)/2);
 out[p]=palette[index];out[p+1]=palette[index+1];out[p+2]=palette[index+2];
 }
 out[p+3]=255;
 }
 const mirror=height-1-j;if(mirror!==j)out.copyWithin(mirror*width*4,j*width*4,(j+1)*width*4);
 }
}
