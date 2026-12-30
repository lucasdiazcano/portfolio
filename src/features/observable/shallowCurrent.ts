/** Symmetric exact entropy Riemann solution of the homogeneous 1D Saint-Venant equations.
 * SI units. Tracers are depth-mean material labels, not individual surface parcels. */
export const CHANNEL={gravity:9.81,depth:.1,halfLength:2,width:.55,duration:1} as const;
export const FROUDES=[0,.25,.5,.75,1] as const;
export type CurrentKind='collision'|'separation';
export type ShallowState={kind:CurrentKind;fr:number;speed:number;c:number;middleDepth:number;frontSpeed:number;innerSpeed:number;loss:number};
export type Sample={h:number;u:number;hx:number};
export function shallowState(kind:CurrentKind,fr:number):ShallowState {
 if(!FROUDES.some(v=>v===fr))throw new RangeError('Unsupported Froude number');
 const {gravity:g,depth:H}=CHANNEL,c=Math.sqrt(g*H),speed=fr*c;
 if(kind==='separation'){
  const cStar=c-speed/2;
  return {kind,fr,speed,c,middleDepth:cStar*cStar/g,frontSpeed:c+speed,innerSpeed:cStar,loss:0};
 }
 if(fr===0)return {kind,fr,speed,c,middleDepth:H,frontSpeed:c,innerSpeed:c,loss:0};
 // dimensionless monotone RH root (y−1)√((1+1/y)/2)=Fr
 let lo=1,hi=1+Math.SQRT2*fr;
 for(let i=0;i<56;i++){const y=(lo+hi)/2;if((y-1)*Math.sqrt((1+1/y)/2)<fr)lo=y;else hi=y;}
 const middleDepth=H*(lo+hi)/2,frontSpeed=H*speed/(middleDepth-H);
 // Positive mechanical-energy loss across both entropy-admissible bores per unit density and width.
 const e0=H*speed*speed/2+g*H*H/2,estar=g*middleDepth*middleDepth/2;
 const flux0=speed*(e0+g*H*H/2),loss=2*(flux0-frontSpeed*(estar-e0));
 return {kind,fr,speed,c,middleDepth,frontSpeed,innerSpeed:frontSpeed,loss};
}
export function shallowSample(s:ShallowState,x:number,t:number):Sample{
 const H=CHANNEL.depth,g=CHANNEL.gravity,sgn=Math.sign(x),a=Math.abs(x);
 if(s.fr===0)return {h:H,u:0,hx:0};
 const outer={h:H,u:sgn*s.speed*(s.kind==='collision'?-1:1),hx:0};
 if(t<=0)return outer;
 if(a>=s.frontSpeed*t)return outer;
 if(s.kind==='collision'||a<=s.innerSpeed*t)return {h:s.middleDepth,u:0,hx:0};
 const cStar=s.innerSpeed,xi=a/t,localC=(xi+2*cStar)/3;
 return {h:localC*localC/g,u:sgn*2*(xi-cStar)/3,hx:sgn*2*localC/(3*g*t)};
}
export function shallowTracer(s:ShallowState,x0:number,t:number){
 if(x0===0||s.fr===0||t<=0)return x0;
 const a=Math.abs(x0),sign=Math.sign(x0),U=s.speed;
 if(s.kind==='collision'){
  const tc=a/(U+s.frontSpeed);return sign*(t<=tc?a-U*t:s.frontSpeed*tc);
 }
 const th=a/s.c,tt=th*(s.c/s.innerSpeed)**3;
 if(t<=th)return sign*(a+U*t);
 if(t>=tt)return sign*s.innerSpeed*tt;
 return sign*(3*s.c*Math.cbrt(th*t*t)-2*s.innerSpeed*t);
}
export function shallowMass(s:ShallowState,t:number){return 2*CHANNEL.halfLength*CHANNEL.depth+(s.kind==='collision'?1:-1)*2*CHANNEL.depth*s.speed*t;}
/** Each segment is separately extruded. Bores include exact zero-width vertical sides,
 * not an arbitrary smoothed transition. Fan geometry is piecewise-linear display sampling. */
export function shallowSurface(s:ShallowState,t:number):{x:number;h:number}[]{
 const L=CHANNEL.halfLength,H=CHANNEL.depth;
 if(s.fr===0||t<=0)return [{x:-L,h:H},{x:L,h:H}];
 const a=s.frontSpeed*t;
 if(s.kind==='collision')return [{x:-L,h:H},{x:-a,h:H},{x:-a,h:s.middleDepth},{x:a,h:s.middleDepth},{x:a,h:H},{x:L,h:H}];
 const b=s.innerSpeed*t,points:{x:number;h:number}[]=[{x:-L,h:H}];
 for(let i=0;i<=48;i++){const x=-a+(a-b)*i/48;points.push({x,h:shallowSample(s,x,t).h});}
 points.push({x:b,h:s.middleDepth});
 for(let i=1;i<=48;i++){const x=b+(a-b)*i/48;points.push({x,h:shallowSample(s,x,t).h});}
 points.push({x:L,h:H});
 return points;
}
