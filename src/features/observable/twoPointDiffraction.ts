// Monochromatic scalar Fraunhofer PSF, equal *incoherent* emitters.
export const J1_ZERO = 3.8317059702075125;
export const FIELD_UM=12;
export const SPARROW_RATIO=2*1.48778799186/J1_ZERO;
const N=256, nodes=Float64Array.from({length:N},(_,i)=>Math.sin(i*2*Math.PI/N));
const phases=Float64Array.from({length:N},(_,i)=>i*2*Math.PI/N);
/** Periodic trapezoid quadrature of the integer-order Bessel integral;
 * 256 points suffice in the displayed argument domain (< 100).
 * Near zero, the analytic power series avoids cancellation. */
export function besselJ1(x:number):number {
 if(!Number.isFinite(x)||Math.abs(x)>100)throw new RangeError('Bessel argument outside supported domain');
 if(Math.abs(x)<.5){const z=x*x/4;let term=x/2,total=term;for(let k=1;k<8;k++){term*=-z/(k*(k+1));total+=term}return total}
 let sum=0;for(let i=0;i<N;i++)sum+=Math.cos(phases[i]-x*nodes[i]);
 return sum/N;
}
export function airyIntensity(argument:number):number{
 if(Math.abs(argument)<1e-8)return 1;
 return (2*besselJ1(argument)/argument)**2;
}
export function pairIntensity(x:number,y:number,separation:number,firstZero:number):number{
 const factor=J1_ZERO/firstZero;
 return airyIntensity(factor*Math.hypot(x-separation/2,y))+airyIntensity(factor*Math.hypot(x+separation/2,y));
}
export function rayleighRadius(wavelengthNm:number,eflMm:number,apertureRadiusMm:number):number{
 return J1_ZERO*wavelengthNm*.001*eflMm/(2*Math.PI*apertureRadiusMm);
}
export function pairMetrics(separation:number,firstZero:number){
 const middle=pairIntensity(0,0,separation,firstZero);
 const sourceCenter=pairIntensity(separation/2,0,separation,firstZero);
 const ratio=separation/firstZero;
 // Find maximal intensity along the positive half of the source axis.
 // The sampled maximum is refined locally by golden-section search.
 const bound=separation/2+firstZero,step=bound/96,at=(x:number)=>pairIntensity(x,0,separation,firstZero);
 let index=0,peak=middle;
 for(let i=1;i<=96;i++){const v=at(i*step);if(v>peak){peak=v;index=i}}
 let lo=Math.max(0,(index-1)*step),hi=Math.min(bound,(index+1)*step);
 for(let i=0;i<28;i++){const a=lo+(hi-lo)*.38196601125,b=hi-(hi-lo)*.38196601125;if(at(a)<at(b))lo=a;else hi=b}
 peak=Math.max(peak,at((lo+hi)/2));
 return {middle,sourceCenter,peak,contrast:Math.max(0,1-middle/peak),ratio,belowSparrow:ratio<SPARROW_RATIO-1e-8};
}
export function radialTable(firstZero:number,step=.01,max=24):Float64Array{
 return Float64Array.from({length:Math.ceil(max/step)+1},(_,i)=>airyIntensity(J1_ZERO*i*step/firstZero));
}
export function tableIntensity(table:Float64Array,r:number,step=.01):number{
 const i=r/step,j=Math.floor(i);return table[j]+(table[j+1]-table[j])*(i-j);
}
