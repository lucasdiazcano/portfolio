import {skin,initialSkin,initialObject,effusivity,diffusivity,type Medium} from './thermalEffusivity';
/** Two semi-infinite constant-property solids, no interfacial heat capacity,
 * imposed conductance h [W m^-2 K^-1]. Exact Laplace-domain solution; numerically
 * evaluated positive scaled-erfc integral. No empirical physiology.
 */
const SQRT_PI=Math.sqrt(Math.PI);
// Forty-point Gauss–Legendre rule on [0,18], derived at module initialization.
// With u=v/(1+x), exp(-u²-2xu) is resolved uniformly for x >= 0.
function rule(n:number){
 const nodes:number[]=[],weights:number[]=[];
 for(let i=0;i<n/2;i++){
  let r=Math.cos(Math.PI*(i+.75)/(n+.5)),d=0;
  for(let it=0;it<16;it++){
   let p0=1,p1=r;
   for(let k=2;k<=n;k++){const p=((2*k-1)*r*p1-(k-1)*p0)/k;p0=p1;p1=p;}
   d=n*(r*p1-p0)/(r*r-1);const next=r-p1/d;if(Math.abs(next-r)<2e-16){r=next;break;}r=next;
  }
  // Re-evaluate derivative at the converged root.
  let p0=1,p1=r;for(let k=2;k<=n;k++){const p=((2*k-1)*r*p1-(k-1)*p0)/k;p0=p1;p1=p;}
  d=n*(r*p1-p0)/(r*r-1);const w=18/((1-r*r)*d*d);
  nodes.push(9*(1-r),9*(1+r));weights.push(w,w);
 }
 return {nodes,weights};
}
const GL=rule(40);
function integrate(x:number,z?:number){
 const a=1/(1+x);let sum=0;
 for(let i=0;i<GL.nodes.length;i++){
  const v=GL.nodes[i],u=a*v,base=Math.exp(-u*u-2*(1-a)*v);
  const f=z===undefined?1:-Math.expm1(-2*z*u);
  sum+=GL.weights[i]*base*f;
 }
 return 2*a*sum/SQRT_PI;
}
export function scaledErfc(x:number){
 if(!Number.isFinite(x)||x<0)throw new RangeError('Nonnegative finite erfcx argument required');
 return x===0?1:integrate(x);
}
function response(eta:number,z:number){
 if(z===0)return 0;
 // The direct difference loses precision at very small z. Use the same
 // positive integral with expm1 in that regime; otherwise subtract erfcx values.
 const d=z<.05*(1+eta)?integrate(eta,z):scaledErfc(eta)-scaledErfc(eta+z);
 return Math.exp(-eta*eta)*d;
}
const validMedium=(m:Medium)=>Number.isFinite(m.k)&&Number.isFinite(m.C)&&m.k>0&&m.C>0;
export function finiteContact(m:Medium,time:number,h:number,ts=initialSkin,to=initialObject){
 if(!validMedium(m)||!Number.isFinite(time)||time<=0||!Number.isFinite(h)||h<0||!Number.isFinite(ts)||!Number.isFinite(to))throw new RangeError('Invalid finite thermal contact');
 const a=effusivity(skin),b=effusivity(m),eq=a*b/(a+b),delta=ts-to,beta=h/eq,z=beta*Math.sqrt(time);
 if(!Number.isFinite(z))throw new RangeError('Invalid contact scale');
 const f=response(0,z),decay=scaledErfc(z),flux=h*delta*decay;
 const energy=h===0?0:z<.03?h*delta*time*(1-4*z/(3*SQRT_PI)+z*z/2-8*z**3/(15*SQRT_PI)+z**4/6-16*z**5/(105*SQRT_PI)+z**6/24):eq*delta*(2*Math.sqrt(time)/SQRT_PI-f/beta);
 return {time,h,ts,to,delta,beta,z,eq,skinSurface:ts-eq/a*delta*f,objectSurface:to+eq/b*delta*f,jump:delta*decay,flux,energy,effusivity:b};
}
export type FiniteContact=ReturnType<typeof finiteContact>;
export function finiteTemperature(state:FiniteContact,m:Medium,side:'skin'|'object',depth:number){
 if(!validMedium(m)||!Number.isFinite(depth)||depth<0)throw new RangeError('Invalid thermal profile');
 if(depth===0)return side==='skin'?state.skinSurface:state.objectSurface;
 const eta=depth/(2*Math.sqrt(diffusivity(m)*state.time));
 const f=response(eta,state.z),change=state.eq/effusivity(m)*state.delta*f;
 return side==='skin'?state.ts-change:state.to+change;
}
export const conductanceFromLog=(v:number)=>Math.pow(10,v);
