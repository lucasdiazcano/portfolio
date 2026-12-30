/** Analytic geometric optics in an ideal horizontally stratified dry atmosphere. */
export const MIRAGE=Object.freeze({P:101325,R:287.058,K:2.271e-4,Ttop:293.15,H:.10,eye:1.2,
  width:640,height:300,verticalHalfAngle:.65});
export const DEFAULT_MIRAGE={delta:50,distance:400};
const {P,R,K,Ttop,H,eye}=MIRAGE;
const RAD=Math.PI/180;
export type MirageRay={kind:'plane'|'ground';x:number;y:number;entry:number|null;turnX:number|null;turnY:number|null;exit:number|null;inverted:boolean};
export function mirageProfile(delta:number){
  if(!Number.isFinite(delta)||delta<0||delta>50)throw new RangeError('Mirage temperature contrast out of range');
  const nt=1+K*P/(R*Ttop),ng=1+K*P/(R*(Ttop+delta)),G=(nt*nt-ng*ng)/H;
  return {nt,ng,G,critical:Math.acos(ng/nt)/RAD};
}
export function airTemperature(y:number,delta:number){
  const p=mirageProfile(delta),n=Math.sqrt(p.ng*p.ng+p.G*Math.min(H,Math.max(0,y)));
  return K*P/(R*(n-1))-273.15;
}
/** x is horizontal path length along the ray's vertical plane, not slant length.
 * Ground is absorbing for ray tracing. The parabolic path in the linear n²
 * layer follows p=n cos(theta); no artificial reflection at y=0. */
export function traceMirage(theta:number,d:number,profile:ReturnType<typeof mirageProfile>):MirageRay{
  if(!Number.isFinite(theta)||Math.abs(theta)>=Math.PI/2||!Number.isFinite(d)||d<0)throw new RangeError('Invalid mirage ray');
  const tan=Math.tan(theta),none={entry:null,turnX:null,turnY:null,exit:null,inverted:false};
  if(tan>=0)return {kind:'plane',x:d,y:eye+d*tan,...none};
  const s=-tan,entry=(eye-H)/s;
  if(d<=entry)return {kind:'plane',x:d,y:eye-d*s,...none};
  if(profile.G===0){
    const ground=eye/s;
    return d>=ground?{kind:'ground',x:ground,y:0,...none,entry}:{kind:'plane',x:d,y:eye-d*s,...none,entry};
  }
  const p=profile.nt*Math.cos(theta),a=profile.G/(4*p*p),u=d-entry;
  const discriminant=s*s-4*a*H;
  // At exact grazing the ground terminates the ray; use an ulp-sized guard
  // only to avoid falsely reflecting a mathematically tangent ground ray.
  if(discriminant>=-16*Number.EPSILON*Math.max(s*s,4*a*H)){
    const groundU=2*H/(s+Math.sqrt(Math.max(0,discriminant)));
    if(u>=groundU)return {kind:'ground',x:entry+groundU,y:0,...none,entry};
    return {kind:'plane',x:d,y:H-s*u+a*u*u,...none,entry};
  }
  const turnU=s/(2*a),turnY=H-s*s/(4*a),exitU=s/a,turnX=entry+turnU,exit=entry+exitU;
  return {kind:'plane',x:d,y:u<=exitU?H-s*u+a*u*u:H+s*(u-exitU),entry,turnX,turnY,exit,
    inverted:u>=turnU};
}
export function sourcePoint(thetaDegrees:number,distance:number,delta:number,azimuthDegrees=0){
  const az=azimuthDegrees*RAD,ray=traceMirage(thetaDegrees*RAD,distance/Math.cos(az),mirageProfile(delta));
  return {...ray,lateral:ray.x*Math.sin(az)};
}
/** Invert a target above the layer. On the returning branch,
 * Y(s)=2H-eye+D*s-4 nt²*s²/(G*(1+s²)), s=-tan(theta).
 * Y is concave on the tiny supported angular interval; its increasing
 * branch is the inverted image (dY/dtheta<0). Split at its exact stationary
 * point and bisect. A ground-grazing solution is excluded, not reflected. */
export function inferiorImages(height:number,distance:number,delta:number){
  const p=mirageProfile(delta);
  if(p.G===0||height<=H||!Number.isFinite(height)||!Number.isFinite(distance)||distance<=0)return [];
  const maxS=Math.tan(p.critical*RAD),coefficient=4*p.nt*p.nt/p.G;
  const f=(s:number)=>2*H-eye+distance*s-coefficient*s*s/(1+s*s)-height;
  const derivative=(s:number)=>distance-2*coefficient*s/(1+s*s)**2;
  let upper=maxS;
  if(derivative(upper)<0){
    let a=0,b=upper;
    for(let i=0;i<60;i++){const m=(a+b)/2;if(derivative(m)>0)a=m;else b=m}
    upper=(a+b)/2;
  }
  if(f(upper)<=0)return [];
  let a=0,b=upper;
  for(let i=0;i<60;i++){const m=(a+b)/2;if(f(m)<0)a=m;else b=m}
  const theta=-Math.atan((a+b)/2)/RAD,q=sourcePoint(theta,distance,delta);
  return q.kind==='plane'&&q.inverted&&Math.abs(q.y-height)<1e-8?[theta]:[];
}
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const inside=(x:number,y:number,cx:number,cy:number,rx:number,ry:number)=>Math.abs(x-cx)<=rx&&Math.abs(y-cy)<=ry;
type RGB=[number,number,number];
const hash=(x:number)=>{let z=Math.imul(x|0,0x9e3779b1)+0x632be59b;z=Math.imul(z^(z>>>16),0x21f0aaad);z=Math.imul(z^(z>>>15),0x735a2d97);return ((z^(z>>>15))>>>0)/4294967296};
function noise(x:number){const i=Math.floor(x),f=x-i,t=f*f*(3-2*f);return hash(i)+(hash(i+1)-hash(i))*t}
function terrain(x:number){return .55*noise(x*.23+8)+.30*noise(x*.59-3)+.15*noise(x*1.67+11)}
const lerp=(a:RGB,b:RGB,t:number):RGB=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
/** Authored finite planar scene. The original content is sampled at the ray's
 * actual intersection, not flipped or copied in screen space. Colors are
 * display-code illustrative radiance; no measured asphalt BRDF or atmosphere. */
export function sourceColor(x:number,y:number):RGB{
  let sky=lerp([218,209,183],[69,130,166],smooth(1,6,y));
  const veil=smooth(.53,.8,noise(x*.23+y*1.4)+.08*Math.sin(y*4))*smooth(2.4,3.2,y)*(1-smooth(4.5,6,y));
  sky=lerp(sky,[211,213,209],veil*.16);
  const farRidge=1.10+1.08*terrain(x+18),ridge=.56+.86*terrain(x-6);
  let col:RGB=y<farRidge?lerp([171,159,140],[117,138,145],smooth(.4,2,y)):sky;
  if(y<ridge){const grain=3*(noise(x*5+y*2)-.5);col=lerp([138+grain,120+grain,90+grain],[153+grain,152+grain,132+grain],smooth(0,1.4,y))}
  const scrub=.07+.47*Math.pow(noise(x*2.9+19),2)+.06*noise(x*11);
  if(y<scrub){const d=18*noise(x*9+y*5);col=[65+d,75+d,52+d*.6]}
  // Distinct sparse tree silhouettes on the original source plane.
  for(const [cx,cy,rx,ry] of TREES){
    if(Math.abs(x-cx)<.026&&y>=0&&y<cy)col=[79,74,52];
    const dist=((x-cx)/rx)**2+((y-cy)/ry)**2;
    if(dist<1+.12*(noise(x*32+y*18)-.5))col=lerp([65,79,55],[99,105,67],smooth(0,1,dist));
  }
  if(y<.07)col=[119,109,91];
  // Two clearly asymmetric, fixed landmark signs with posts.
  if(inside(x,y,-2.45,.74,.037,.74)||inside(x,y,-.05,.74,.037,.74))col=[70,73,70];
  if(inside(x,y,-1.25,1.82,1.48,.39)){
    col=[206,174,91];if(inside(x,y,-1.25,1.82,1.42,.33))col=[28,82,88];
    const xx=x+1.25,yy=y-1.82;
    // A large right arrow and one upper-left pale stripe are intentionally
    // asymmetric so orientation can be recognized in both ray branches.
    if((xx>-1.05&&xx<.46&&Math.abs(yy)<.075)||(xx>=.38&&xx<1.06&&Math.abs(yy)<(.27*(1.06-xx)/.68))||
        (xx>-1.20&&xx<-.85&&yy>.16&&yy<.25))col=[244,236,199];
  }
  if(inside(x,y,3.1,.96,.042,.96))col=[73,65,52];
  if(x>3.1&&x<4.18&&y>1.57&&y<2.23-.20*(x-3.1)){
    col=y>1.98-.20*(x-3.1)?[212,125,57]:[229,217,177];
  }
  // A slim utility mast/insulator silhouette gives additional orientation.
  if(inside(x,y,6.5,1.35,.035,1.35)||inside(x,y,6.5,2.55,.34,.025))col=[83,77,70];
  return col;
}
const TREES:readonly (readonly [number,number,number,number])[]=[[-6.5,.44,.26,.31],[1.5,.37,.20,.25],[5.05,.49,.30,.35]];
function groundColor(x:number,d:number):RGB{
  const asphalt=Math.abs(x)<3.6;
  const coarse=2*noise(x*2.1+d*.045)-1;
  if(!asphalt)return [127+coarse*7,113+coarse*6,83+coarse*4];
  const base=64+7*coarse+9*smooth(40,400,d),dash=Math.floor(d/8)%2===0;
  if(Math.abs(x)<.045&&dash)return [160,147,113];
  if(Math.abs(Math.abs(x)-3.3)<.035)return [181,173,148];
  return [base,base+1,base+2];
}
let referenceCache:{distance:number;pixels:Uint8ClampedArray}|undefined;
export function mirageRaster(delta:number,distance:number,bytes=new Uint8ClampedArray(MIRAGE.width*MIRAGE.height*4),reference=false){
  const {width:w,height:h,verticalHalfAngle}=MIRAGE,profile=mirageProfile(delta);
  if(!Number.isFinite(distance)||distance<200||distance>400||bytes.length!==w*h*4)throw new RangeError('Invalid mirage raster');
  const t=Math.tan(verticalHalfAngle*RAD);
  if(!reference){
    if(!referenceCache||referenceCache.distance!==distance)referenceCache={distance,pixels:mirageRaster(0,distance,new Uint8ClampedArray(w*h*4),true)};
    bytes.set(referenceCache.pixels);if(delta===0)return bytes;
  }
  // True central perspective: direction=(1, v, u), horizontal distance
  // D sqrt(1+u²), elevation atan(v/sqrt(1+u²)). Sample one finite plane.
  for(let i=0;i<w;i++){
    const u=(2*(i+.5)/w-1)*t*w/h,cosAz=1/Math.hypot(1,u),sinAz=u*cosAz,d=distance/cosAz;
    for(let j=0;j<h;j++){
      const v=(1-2*(j+.5)/h)*t,theta=Math.atan(v*cosAz);
      if(!reference&&v*cosAz*d>=H-eye)continue;
      const ray=traceMirage(theta,d,profile);
      const x=ray.x*sinAz,col=ray.kind==='ground'?groundColor(x,ray.x*cosAz):sourceColor(x,ray.y);
      const k=4*(j*w+i);bytes[k]=col[0];bytes[k+1]=col[1];bytes[k+2]=col[2];bytes[k+3]=255;
    }
  }
  return bytes;
}
