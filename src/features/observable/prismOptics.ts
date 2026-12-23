/** Optical-quality fused silica at 20 °C, Malitson (1965).
 * https://doi.org/10.1364/JOSA.55.001205
 * Analytic 2-D geometric ray tracing of the cross-section of a 60° prism.
 * No claim to birefringence: fused silica is amorphous.
 */
export type Vec2=readonly [number,number];
export const prismVertices:readonly Vec2[]=[[-.94,-.50],[.94,-.50],[0,-.50+.94*Math.sqrt(3)]];
const add=(a:Vec2,b:Vec2):Vec2=>[a[0]+b[0],a[1]+b[1]];
const sub=(a:Vec2,b:Vec2):Vec2=>[a[0]-b[0],a[1]-b[1]];
const mul=(a:Vec2,s:number):Vec2=>[a[0]*s,a[1]*s];
const dot=(a:Vec2,b:Vec2)=>a[0]*b[0]+a[1]*b[1];
const cross=(a:Vec2,b:Vec2)=>a[0]*b[1]-a[1]*b[0];
const normalize=(a:Vec2):Vec2=>mul(a,1/Math.hypot(...a));
export function silicaIndex(nm:number){
 if(!Number.isFinite(nm)||nm<210||nm>3710)throw new RangeError('outside measured spectral range');
 const x=(nm/1000)**2;
 return Math.sqrt(1+.6961663*x/(x-.0684043**2)+.4079426*x/(x-.1162414**2)+.8974794*x/(x-9.896161**2));
}
export function snellRay(direction:Vec2,normalTowardIncident:Vec2,n1:number,n2:number){
 const cosI=-dot(direction,normalTowardIncident),eta=n1/n2;
 if(cosI<-1e-8)throw new Error('normal points away from incident medium');
 const k=1-eta*eta*(1-cosI*cosI);
 if(k<0)return {direction:normalize(add(direction,mul(normalTowardIncident,2*cosI))),reflection:1,tir:true};
 const cosT=Math.sqrt(Math.max(0,k));
 const rs=(n1*cosI-n2*cosT)/(n1*cosI+n2*cosT),rp=(n2*cosI-n1*cosT)/(n2*cosI+n1*cosT);
 return {direction:normalize(add(mul(direction,eta),mul(normalTowardIncident,eta*cosI-cosT))),reflection:(rs*rs+rp*rp)/2,tir:false};
}
function hit(origin:Vec2,dir:Vec2){
 let best:{point:Vec2;normal:Vec2;edge:number;length:number}|undefined;
 for(let i=0;i<3;i++){
  const a=prismVertices[i],b=prismVertices[(i+1)%3],edge=sub(b,a),q=sub(a,origin),den=cross(dir,edge);
  if(Math.abs(den)<1e-10)continue;
  const t=cross(q,edge)/den,u=cross(q,dir)/den;
  if(t<1e-6||u<-1e-7||u>1+1e-7)continue;
  if(!best||t<best.length)best={point:add(origin,mul(dir,t)),normal:normalize([edge[1],-edge[0]]),edge:i,length:t};
 }
 return best;
}
export function tracePrism(nm:number,incidenceDeg:number){
 if(!Number.isFinite(incidenceDeg)||incidenceDeg<34||incidenceDeg>64)throw new RangeError('outside lab angle sweep');
 const n=silicaIndex(nm),angle=(incidenceDeg-30)*Math.PI/180;
 const inc:Vec2=[Math.cos(angle),Math.sin(angle)],entry=mul(add(prismVertices[0],prismVertices[2]),.5);
 const first=hit(sub(entry,mul(inc,2)),inc);
 if(!first||first.edge!==2)throw new Error('first face missed');
 const input=snellRay(inc,first.normal,1,n);
 let position=first.point,dir=input.direction,energy=1-input.reflection;
 const points:Vec2[]=[sub(first.point,mul(inc,1.7)),first.point];
 const events:{normal:Vec2;inDirection:Vec2;outDirection:Vec2;n1:number;n2:number;tir:boolean;reflection:number}[]=[{normal:first.normal,inDirection:inc,outDirection:dir,n1:1,n2:n,tir:false,reflection:input.reflection}];
 for(let bounce=0;bounce<6;bounce++){
  const h=hit(add(position,mul(dir,1e-5)),dir);if(!h)throw new Error('lost internal ray');
  position=h.point;points.push(position);
  const normal=mul(h.normal,-1),r=snellRay(dir,normal,n,1);
  events.push({normal,inDirection:dir,outDirection:r.direction,n1:n,n2:1,tir:r.tir,reflection:r.reflection});dir=r.direction;
  if(!r.tir){
   energy*=1-r.reflection;
   points.push(add(position,mul(dir,3.5)));
   return {points,events,energy,index:n,outDir:dir,exit:position,incident:inc,angle:Math.atan2(dir[1],dir[0]),exited:true};
  }
 }
 return {points,events,energy:0,index:n,outDir:dir,exit:position,incident:inc,angle:Math.atan2(dir[1],dir[0]),exited:false};
}

/** Detector normal is the green reference exit direction. The screen coordinate
 * is computed by exact ray-plane intersection, not by exaggerating dispersion.
 * The prism geometry's units are centimetres if the detector is 3.5 cm away.
 */
export function detectorSpectrum(incidenceDeg:number,wavelengths:readonly number[],distance=3.5){
 if(!Number.isFinite(distance)||distance<=0)throw new RangeError('detector distance');
 const green=tracePrism(550,incidenceDeg);if(!green.exited)throw new Error('green ray did not emerge');
 const axis=green.outDir,along:Vec2=[-axis[1],axis[0]],center=add(green.exit,mul(axis,distance));
 return {center,axis,along,samples:wavelengths.map(nm=>{
  const r=tracePrism(nm,incidenceDeg);const denominator=dot(r.outDir,axis);
  if(!r.exited||denominator<=1e-8)return {nm,positionMm:null,energy:0,angle:r.angle};
  const t=dot(sub(center,r.exit),axis)/denominator;
  if(t<=0)return {nm,positionMm:null,energy:0,angle:r.angle};
  const p=add(r.exit,mul(r.outDir,t));
  return {nm,positionMm:10*dot(sub(p,center),along),energy:r.energy,angle:r.angle,point:p};
 })};
}

export const SPECTRAL_BANDS=[420,450,480,510,540,570,600,630,660,690] as const;
// Display approximation for wavelengths, not colorimetric measurements.
export const SPECTRAL_COLORS=['#a885ff','#6587ff','#55ccff','#61e3c5','#93ec79','#e8ef63','#ffc46a','#ff925b','#fa644b','#e65551'] as const;
