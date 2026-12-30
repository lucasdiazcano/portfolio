/** Ideal small-angle Schlieren of a prescribed finite Gaussian dry-air density deficit. */
export const SCHLIEREN = Object.freeze({
  T0:293.15,P:101325,R:287.058,K:2.271e-4,sx:.013,sy:.025,sz:.018,
  length:.12,J:.045080591131900306,focal:.5,half:.055,size:256,
});
export type Knife='x'|'minus-x'|'y'|'minus-y'|'open';
export type Slit=50|100|200;
export type Cut=.25|.5|.75;
export const DEFAULT={delta:20,slit:50 as Slit,cut:.5 as Cut,knife:'x' as Knife};
const {T0,P,R,K,sx,sy,J}=SCHLIEREN;
const rho0=P/(R*T0),n0=1+K*rho0,factor=K*rho0*J/n0;
export const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
export function srgb(x:number){x=clamp01(x);return x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055}
function amplitude(delta:number){
  if(!Number.isFinite(delta)||delta< -10||delta>30)throw new RangeError('Unsupported Schlieren temperature contrast');
  return delta/(T0+delta);
}
export function thermalPoint(x:number,y:number,delta:number){
  const a=amplitude(delta),G=Math.exp(-.5*((x/sx)**2+(y/sy)**2)),q=factor*a*G;
  return {temperature:T0/(1-a*G)-273.15,ax:q*x/sx**2,ay:q*y/sy**2};
}
// Open blade retains the physical x-oriented probe, but has no sensitivity.
export function projectKnife(ax:number,ay:number,knife:Knife){
  return knife==='minus-x'?-ax:knife==='y'?ay:knife==='minus-y'?-ay:ax;
}
export function detector(alpha:number,slit:Slit,cut:Cut,knife:Knife){
  return knife==='open'?1:clamp01(1-cut+SCHLIEREN.focal*alpha/(slit*1e-6));
}
export function witness(delta:number,slit:Slit,cut:Cut,knife:Knife){
  const p=thermalPoint(knife==='y'||knife==='minus-y'?0:sx,knife==='y'||knife==='minus-y'?sy:0,delta);
  const alpha=projectKnife(p.ax,p.ay,knife);
  return {alpha,shift:SCHLIEREN.focal*alpha*1e6,plus:detector(alpha,slit,cut,knife),minus:detector(-alpha,slit,cut,knife)};
}
const cold=[47,146,207],zero=[22,31,42],warm=[248,154,76];
export type SchlierenField='optical'|'thermal';
let grid:{G:Float64Array;ax:Float64Array;ay:Float64Array}|undefined;
function sampleGrid(){
  if(grid)return grid;
  const {size:n,half}=SCHLIEREN;
  const G=new Float64Array(n*n),ax=new Float64Array(n*n),ay=new Float64Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=half*(2*(i+.5)/n-1),y=half*(1-2*(j+.5)/n),k=j*n+i;
    G[k]=Math.exp(-.5*((x/sx)**2+(y/sy)**2));ax[k]=factor*G[k]*x/sx**2;ay[k]=factor*G[k]*y/sy**2;
  }
  return grid={G,ax,ay};
}
function writePixel(bytes:Uint8ClampedArray,k:number,kind:SchlierenField,temp:number,alpha:number,slit:Slit,cut:Cut,knife:Knife){
  const i=k*4;
  if(kind==='optical'){
    const code=Math.round(255*srgb(detector(alpha,slit,cut,knife)));
    bytes[i]=bytes[i+1]=bytes[i+2]=code;
  }else{
    const diff=temp-20,target=diff<0?cold:warm,w=clamp01(Math.abs(diff)/(diff<0?10:30));
    for(let c=0;c<3;c++)bytes[i+c]=Math.round(zero[c]+(target[c]-zero[c])*w);
  }
  bytes[i+3]=255;
}
/** Top-down RGBA, fixed display transform; orthogonal axes in the same metric scale. */
export function schlierenRaster(kind:SchlierenField,delta:number,slit:Slit,cut:Cut,knife:Knife,
    bytes=new Uint8ClampedArray(SCHLIEREN.size**2*4),reference=false){
  const a=amplitude(delta),{size:n,half}=SCHLIEREN;
  if(bytes.length!==n*n*4)throw new RangeError('Wrong Schlieren raster size');
  if(reference){
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const p=thermalPoint(half*(2*(i+.5)/n-1),half*(1-2*(j+.5)/n),delta);
      writePixel(bytes,j*n+i,kind,p.temperature,projectKnife(p.ax,p.ay,knife),slit,cut,knife);
    }
  }else{
    const g=sampleGrid();
    for(let k=0;k<n*n;k++){
      const temp=kind==='thermal'?T0/(1-a*g.G[k])-273.15:0;
      const alpha=kind==='optical'?projectKnife(a*g.ax[k],a*g.ay[k],knife):0;
      writePixel(bytes,k,kind,temp,alpha,slit,cut,knife);
    }
  }
  return bytes;
}
