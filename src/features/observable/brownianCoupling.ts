import {BOLTZMANN_PN_UM_K,diffusionUm2S,normalSource,RADIUS_UM,type Point} from './brownianTrap';
export const COUPLING_DISTANCES=[1.75,2,3,4] as const;
export type CouplingDistance=typeof COUPLING_DISTANCES[number];
export const COUPLING_DT=.001,COUPLING_STEPS=120,COUPLING_STIFFNESS=.5,COUPLING_TEMPERATURE=25,COUPLING_SEED=14721,COUPLING_ENSEMBLE=4096;
export const COUPLING_VARIANCE=BOLTZMANN_PN_UM_K*(COUPLING_TEMPERATURE+273.15)/COUPLING_STIFFNESS;
export const COUPLING_D=diffusionUm2S(COUPLING_TEMPERATURE);
export const COUPLING_RATE=COUPLING_D/COUPLING_VARIANCE;
const SQRT2=Math.SQRT2;
export function pairMobility(d:CouplingDistance){
 if(!COUPLING_DISTANCES.includes(d))throw new RangeError('Unsupported trap separation');
 const r=RADIUS_UM/d;
 return {parallel:1.5*r-r**3,perpendicular:.75*r+.5*r**3};
}
export function modeRates(c:number){if(!Number.isFinite(c)||Math.abs(c)>=1)throw new RangeError('Invalid mobility correlation');return {plus:COUPLING_RATE*(1+c),minus:COUPLING_RATE*(1-c)};}
export function lagCorrelation(c:number,t:number){if(!Number.isFinite(t)||t<0)throw new RangeError('Invalid lag');const {plus,minus}=modeRates(c);return .5*(Math.exp(-plus*t)-Math.exp(-minus*t));}
export function minLag(c:number){if(c===0)return {seconds:0,correlation:0};const {plus,minus}=modeRates(c);const seconds=Math.log(plus/minus)/(plus-minus);return {seconds,correlation:lagCorrelation(c,seconds)};}
type ModeVector=[number,number,number,number];
type Pair=readonly [Point,Point];
export type PairFrame=Readonly<{coupled:Pair;control:Pair}>;
function fromModes(q:ModeVector):Pair{return [[(q[0]+q[1])/SQRT2,(q[2]+q[3])/SQRT2],[(q[0]-q[1])/SQRT2,(q[2]-q[3])/SQRT2]];}
function coefficients(r:number,dt:number){return [Math.exp(-r*dt),Math.sqrt(COUPLING_VARIANCE*(-Math.expm1(-2*r*dt)))] as const;}
/** Matched initial equilibrium normal modes and same Gaussian innovations, exact OU in each mode. */
export function couplingPath(d:CouplingDistance,seed=COUPLING_SEED){
 const c=pairMobility(d),x=modeRates(c.parallel),y=modeRates(c.perpendicular),k=[x.plus,x.minus,y.plus,y.minus].map(r=>coefficients(r,COUPLING_DT)),ref=coefficients(COUPLING_RATE,COUPLING_DT);
 const normal=normalSource(seed),g=Math.sqrt(COUPLING_VARIANCE),initial:Array<number>=Array.from({length:4},()=>g*normal()),q=initial.slice() as ModeVector,unc=initial.slice() as ModeVector;
 const frames:PairFrame[]=[{coupled:fromModes(q),control:fromModes(unc)}];
 for(let t=1;t<=COUPLING_STEPS;t++){for(let j=0;j<4;j++){const z=normal();q[j]=k[j][0]*q[j]+k[j][1]*z;unc[j]=ref[0]*unc[j]+ref[1]*z;}frames.push({coupled:fromModes(q),control:fromModes(unc)});}
 return frames;
}
/** Deterministic mean response after holding bead 1 at x0 then releasing. No motion noise in this witness. */
export function releaseResponse(d:CouplingDistance,t:number,x0=-.2):PairFrame{
 if(!Number.isFinite(t)||t<0||!Number.isFinite(x0))throw new RangeError('Invalid release');
 if(t===0){pairMobility(d);return {coupled:[[x0,0],[0,0]],control:[[x0,0],[0,0]]};}
 const {plus,minus}=modeRates(pairMobility(d).parallel),p=Math.exp(-plus*t),m=Math.exp(-minus*t);
 return {coupled:[[.5*x0*(p+m),0],[.5*x0*(p-m),0]],control:[[x0*Math.exp(-COUPLING_RATE*t),0],[0,0]]};
}
/** Independent stationary pair trajectories. Known zero population mean and variance
 * normalize E[x1(0)x2(t)] by sigma²; no fitted scaling or per-lag resampling. */
export function couplingEnsemble(d:CouplingDistance,seed=COUPLING_SEED^0x51f3,n=COUPLING_ENSEMBLE){
 if(!Number.isSafeInteger(n)||n<1||n>8192)throw new RangeError('Invalid ensemble');
 const {plus,minus}=modeRates(pairMobility(d).parallel),a=coefficients(plus,COUPLING_DT),b=coefficients(minus,COUPLING_DT),u=coefficients(COUPLING_RATE,COUPLING_DT),normal=normalSource(seed),s=Math.sqrt(COUPLING_VARIANCE);
 const observed=new Float64Array(COUPLING_STEPS+1),control=new Float64Array(COUPLING_STEPS+1);
 for(let j=0;j<n;j++){
  let p=s*normal(),m=s*normal(),up=p,um=m;const first=(p+m)/SQRT2;
  observed[0]+=first*(p-m)/SQRT2;control[0]+=first*(up-um)/SQRT2;
  for(let i=1;i<=COUPLING_STEPS;i++){const z1=normal(),z2=normal();p=a[0]*p+a[1]*z1;m=b[0]*m+b[1]*z2;up=u[0]*up+u[1]*z1;um=u[0]*um+u[1]*z2;observed[i]+=first*(p-m)/SQRT2;control[i]+=first*(up-um)/SQRT2;}
 }
 const scale=1/(n*COUPLING_VARIANCE);return {observed:Array.from(observed,v=>v*scale),control:Array.from(control,v=>v*scale),n,seed};
}
