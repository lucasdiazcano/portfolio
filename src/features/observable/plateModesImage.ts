import {PLATE,normalize,plateMode,platePoint,plateRay,type PlatePose,type PlateVec} from './plateModes';
export const PLATE_IMAGE={width:480,height:350} as const;
const d=normalize([-.35,.46,-.815]),right=normalize([d[1],-d[0],0]),up=normalize([right[1]*d[2],-right[0]*d[2],right[0]*d[1]-right[1]*d[0]]);
// Keep screen up toward the far edge, not down the instrument.
const U:PlateVec=[-up[0],-up[1],-up[2]];
const dot=(a:PlateVec,b:PlateVec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const light=normalize([-.4,-.55,.9]);
function environment(p:PlateVec,r:PlateVec):PlateVec{
 if(r[2]<=.001)return [.035,.06,.085];
 const t=(.24-p[2])/r[2],q=platePoint(p,r,t),panel=(cx:number,cy:number,wx:number,wy:number)=>smooth(0,.006,wx-Math.abs(q[0]-cx))*smooth(0,.006,wy-Math.abs(q[1]-cy));
 const a=panel(-.075,.20,.023,.20),b=panel(.005,.20,.018,.20),c=panel(.080,.20,.014,.20);
 return [.07+.82*a+.75*b+.50*c,.115+1.0*a+.83*b+.63*c,.18+1.12*a+.92*b+.74*c];
}
function plateColor(p:PlateVec,n:PlateVec):PlateVec{
 const reflec=platePoint(d,n,-2*dot(d,n)),e=environment(p,reflec),diff=.47+.53*Math.max(0,dot(n,light)),grain=.97+.018*Math.sin(p[0]*4300)+.012*Math.sin(p[0]*9600+p[1]*57);
 return [(e[0]*.65+.09*diff)*grain,(e[1]*.70+.11*diff)*grain,(e[2]*.73+.14*diff)*grain];
}
function frameColor(p:PlateVec):PlateVec{
 const x=p[0]-.1,y=p[1]-.1,r=Math.max(Math.abs(x),Math.abs(y));let col:PlateVec=[.05,.079,.105];if(r>.116)col=[.15,.20,.24];else if(r>.112)col=[.047,.066,.084];else if(r<.103)col=[.22,.29,.33];
 const xx=Math.abs(x)-.1105,yy=Math.abs(y)-.1105,b=Math.hypot(xx,yy);
 if(b<.0048){const a=Math.atan2(yy,xx);col=b>.004?[.043,.058,.073]:[.3+.1*Math.cos(a),.38+.08*Math.cos(a),.43+.08*Math.cos(a)];if(b<.0016||Math.abs(yy+.2*xx)<.0004&&b<.0035)col=[.045,.06,.075];}
 const sh=(.84+.16*Math.sin(x*17+y*13))*(.985+.012*Math.sin((x+y)*2800));return [col[0]*sh,col[1]*sh,col[2]*sh];
}
function ray(p:PlateVec,pose:PlatePose):PlateVec{
 const t0=-p[2]/d[2],flat=platePoint(p,d,t0),r=Math.max(Math.abs(flat[0]-.1),Math.abs(flat[1]-.1));if(r<.105){const hit=plateRay(p,d,pose);if(hit)return plateColor(hit.point,hit.normal);}
 if(r<=.12)return frameColor(flat);
 // Top-lit side faces of the original square instrument housing, with a recessed base.
 const sideT=(axis:0|1,sign:number)=>(.1+sign*.12-p[axis])/d[axis];let best=Infinity,axis:0|1=0;
 for(const i of [0,1] as const)for(const sign of [-1,1]){const t=sideT(i,sign),q=platePoint(p,d,t);if(t>=0&&t<best&&q[2]<0&&q[2]>-.013&&Math.abs(q[1-i]-.1)<=.12){best=t;axis=i;}}
 if(best!==Infinity){const sh=axis===0?.68:.85;return [.066*sh,.095*sh,.128*sh];}
 return [.018,.031,.049];
}
const encode=(v:number)=>{const x=v/(1+.20*v);return Math.round(255*clamp(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));};
const lut=Uint8ClampedArray.from({length:8193},(_,i)=>encode(i/4096));
/** Actual orthographic camera rays through the phase-specific analytic height field. */
export function renderPlate(pose:PlatePose,out:Uint8ClampedArray,width:number=PLATE_IMAGE.width,height:number=PLATE_IMAGE.height,startY=0,endY:number=height){
 const scale=.425/width;for(let y=startY;y<endY;y++)for(let x=0;x<width;x++){
 const sx=(x+.5-width/2)*scale,sy=(height/2-y-.5)*scale,p:PlateVec=[.1+sx*right[0]+sy*U[0]-d[0]*.5,.1+sx*right[1]+sy*U[1]-d[1]*.5,sx*right[2]+sy*U[2]-d[2]*.5],rgb=ray(p,pose),i=4*(y*width+x);for(let j=0;j<3;j++)out[i+j]=lut[Math.min(8192,Math.max(0,Math.round(rgb[j]*4096)))];out[i+3]=255;
 }
}
export const NODAL_SIZE=240;
/** Persistent spatial field (does not multiply the temporal phase). White nodes from actual mode sign changes
 * with derivative-distance antialias, fixed coefficient scale across mode combinations. */
export function renderPlateNodes(pair:PlatePose['pair'],betaDeg:number,out:Uint8ClampedArray,size=NODAL_SIZE){
 const dx=PLATE.L/size,b=betaDeg*Math.PI/180;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 const f=plateMode(pair,b,(x+.5)*dx,(y+.5)*dx),v=f.value/Math.SQRT2,amount=Math.abs(v),d=Math.abs(f.value)/Math.max(1e-10,Math.hypot(f.dx,f.dy)),line=1-smooth(.25*dx,1.0*dx,d),rgb:PlateVec=v>=0?[.08+.13*amount,.15+.36*amount,.22+.46*amount]:[.12+.50*amount,.12+.18*amount,.14+.055*amount];
 const i=4*(y*size+x);for(let k=0;k<3;k++)out[i+k]=lut[Math.min(8192,Math.max(0,Math.round((rgb[k]*(1-line)+.93*line)*4096)))];out[i+3]=255;
 }
}
