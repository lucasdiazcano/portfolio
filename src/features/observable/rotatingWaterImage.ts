import {ROTATING_WATER,add,unit,waterHit,waterRefraction,surfaceNormal,type RotatingState,type Vec3} from './rotatingWater';
export const WATER_IMAGE={width:540,height:390} as const;
const R=ROTATING_WATER.radius,outer=.0525,top=ROTATING_WATER.wallHeight,bottom=-.003;
const sin=Math.sin(.39),cos=Math.cos(.39),dir:Vec3=[0,sin,-cos],up:Vec3=[0,cos,sin];
const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function cylinder(p:Vec3,d:Vec3,r:number):number[]{
 const a=d[0]**2+d[1]**2,b=p[0]*d[0]+p[1]*d[1],c=p[0]**2+p[1]**2-r*r,disc=b*b-a*c;if(a<1e-15||disc<0)return[];return [(-b-Math.sqrt(disc))/a,(-b+Math.sqrt(disc))/a];
}
function chamber(p:Vec3,d:Vec3){
 const floor=-p[2]/d[2],wall=cylinder(p,d,R).filter(t=>t>1e-9&&add(p,d,t)[2]>=0&&add(p,d,t)[2]<=top)[0]??Infinity;
 const t=floor>=0&&floor<wall?floor:wall;return {point:add(p,d,t),t,wall:t===wall};
}
const light=unit([-.5,-.3,1]);
function ceramic(p:Vec3,wall:boolean):Vec3{
 const r=Math.hypot(p[0],p[1]),theta=Math.atan2(p[1],p[0]),distance=Math.abs(r/.008-Math.round(r/.008)),tick=r>.036&&Math.abs(theta/(Math.PI/12)-Math.round(theta/(Math.PI/12)))<.026;
 const grain=.97+.018*Math.sin(p[0]*3800+Math.sin(p[1]*1800))+.012*Math.cos(p[1]*3900+p[0]*1100);
 if(wall){const inward=unit([-p[0],-p[1],0]),sh=(.52+.58*Math.max(0,dot(light,inward)))*(.78+.22*Math.min(1,p[2]/top));const mark=Math.abs(p[2]/.015-Math.round(p[2]/.015))<.023;return mark?[.065*sh,.14*sh,.19*sh]:[.39*sh*grain,.46*sh*grain,.49*sh*grain]}
 const stripe=distance<.052||tick,ring=r<.0013,shade=(.74+.26*Math.max(0,1-r/R))*grain;
 return stripe||ring?[.028*shade,.055*shade,.064*shade]:[.56*shade,.52*shade,.43*shade];
}
const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Reflected rays see the actual fixed rectangular studio panels, or the inner ceramic wall. */
function environment(p:Vec3,d:Vec3):Vec3{
 if(d[2]<=0)return [.045,.063,.08];
 const roof=(.145-p[2])/d[2],wall=cylinder(p,d,R).find(t=>t>1e-9&&add(p,d,t)[2]<top&&add(p,d,t)[2]>0);
 if(wall!==undefined&&wall<roof)return ceramic(add(p,d,wall),true);
 const h=add(p,d,roof),box=(x:number,y:number,w:number,l:number)=>smooth(0,.006,w-Math.abs(h[0]-x))*smooth(0,.006,l-Math.abs(h[1]-y));
 const panel=box(-.033,.051,.027,.045),strip=box(.048,-.008,.010,.066),soft=Math.max(0,d[2]);
 return [.12+.18*soft+21*panel+13*strip,.165+.19*soft+22*panel+14*strip,.22+.19*soft+23*panel+15*strip];
}
function ray(q:RotatingState,p:Vec3):Vec3{
 const T=(top-p[2])/dir[2],entry=add(p,dir,T),rr=Math.hypot(entry[0],entry[1]);
 if(rr>=R){
  if(rr<outer){const hi=.68+.32*Math.max(0,dot(unit([entry[0],entry[1],.035]),light));return [.32*hi,.40*hi,.43*hi];} // exposed ceramic rim
  const t=cylinder(p,dir,outer).find(t=>t>=0&&add(p,dir,t)[2]>=bottom&&add(p,dir,t)[2]<=top);
  if(t!==undefined){const a=add(p,dir,t),n=unit([a[0],a[1],0]),shade=(.34+.66*Math.max(0,dot(n,light)))*(.67+.33*Math.max(0,a[2]/top));return [.19*shade,.25*shade,.31*shade];}
  return [.021,.038,.055];
 }
 const hit=chamber(entry,dir),t=waterHit(q,entry,dir,hit.t);
 if(t===null)return ceramic(hit.point,hit.wall);
 const at=add(entry,dir,t),n=surfaceNormal(q,at),f=waterRefraction(dir,n),inside=chamber(at,f.direction),color=ceramic(inside.point,inside.wall),sky=environment(at,f.reflection),length=inside.t;
 const a=[35,8,1.5],scatter=[.01,.055,.095];return [0,1,2].map(i=>{const trans=Math.exp(-a[i]*length);return f.reflectance*sky[i]+(1-f.reflectance)*(color[i]*trans+scatter[i]*(1-trans));}) as unknown as Vec3;
}
const display=(v:number)=>{const m=v/(1+.18*v);return Math.round(255*Math.min(1,Math.max(0,m<=.0031308?12.92*m:1.055*m**(1/2.4)-.055)));};
const lut=Uint8ClampedArray.from({length:8193},(_,i)=>display(i/4096));
/** Orthographic camera, fixed geometry, same analytic water interface each RPM. No temporal interpolation. */
export function renderRotatingWater(q:RotatingState,output:Uint8ClampedArray,width:number=WATER_IMAGE.width,height:number=WATER_IMAGE.height,startY=0,endY:number=height){
 const scale=.174/width,offsets=[.25,.75];for(let y=startY;y<endY;y++)for(let x=0;x<width;x++){
  let red=0,green=0,blue=0;
  for(const dy of offsets)for(const dx of offsets){const h=(height/2-y-dy)*scale,p:Vec3=[(x+dx-width/2)*scale,up[1]*h-dir[1]*.20,.026+up[2]*h-dir[2]*.20],rgb=ray(q,p);red+=rgb[0];green+=rgb[1];blue+=rgb[2];}
  const i=4*(y*width+x);output[i]=lut[Math.max(0,Math.min(8192,Math.round(red*1024)))];output[i+1]=lut[Math.max(0,Math.min(8192,Math.round(green*1024)))];output[i+2]=lut[Math.max(0,Math.min(8192,Math.round(blue*1024)))];output[i+3]=255;
 }
}
