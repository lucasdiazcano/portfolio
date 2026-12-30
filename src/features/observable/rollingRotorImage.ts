import {angularCoverage,bladeProfile,rotorAngularSpan,rotorPhaseAtRow,type RotorSettings} from './rollingRotor';
export const ROTOR_IMAGE={width:460,height:460} as const;
type RGB=readonly [number,number,number];
const TAU=2*Math.PI;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));

const scale=(a:RGB,t:number):RGB=>[a[0]*t,a[1]*t,a[2]*t];
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function metalShade(a:number,tilt:number,roughness=.32){const nx=Math.sin(tilt)*Math.cos(a),ny=Math.sin(tilt)*Math.sin(a),nz=Math.cos(tilt),diff=Math.max(0,-.38*nx-.45*ny+.808*nz),h=Math.max(0,-.20*nx-.239*ny+.950*nz),spec=h**(2/(roughness**2));return .39+.39*diff+.77*spec;}
const srgb=(v:number)=>{const c=v/(1+.16*v);return Math.round(255*clamp(c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055))};
const lut=Uint8Array.from({length:16385},(_,i)=>srgb(i/8192));
type Sample={base:RGB;angle:number;start:number;width:number;blade:RGB;lead:RGB;trail:RGB};
const none=(base:RGB):Sample=>({base,angle:0,start:0,width:0,blade:base,lead:base,trail:base});
/** Procedural original face-on industrial rotor with stationary housing. All moving blade material
 * within each angular band depends only on radius; this makes exact exposure integration possible. */
function sample(x:number,y:number):Sample{
 const r=Math.hypot(x,y),a=Math.atan2(y,x),grain=.985+.009*Math.sin(540*r)+.006*Math.sin(1190*r+.5*Math.sin(23*a));
 const mat=(b:RGB,f=1)=>scale(b,f*grain);
 const backdrop:RGB=[.018+.016*smooth(1.1,1.45,r),.028+.016*smooth(1.1,1.45,r),.041+.02*smooth(1.1,1.45,r)];
 if(r>1.15)return none(scale(backdrop,1-.23*Math.exp(-(((r-1.17)/.075)**2))));
 // Outer flange with distinct concentric bevels and eight static fasteners.
 if(r>=.94){
  const bevel=(r<.962?-.84*(1-smooth(.94,.962,r)):r>1.10?.78*smooth(1.10,1.15,r):.09*Math.sin(130*r));
  const shade=metalShade(a,bevel);let c=mat([.20,.25,.29],shade);
  if(r>1.122)c=mat([.34,.40,.44],shade*.95);
  else if(r>1.10)c=mat([.055,.077,.091],shade);
  else if(r<.962)c=mat([.45,.53,.57],shade*.95);
  else if(r<.982)c=mat([.07,.095,.12],shade);
  const boltAngle=Math.round(a/(TAU/8))*(TAU/8),bx=x-1.045*Math.cos(boltAngle),by=y-1.045*Math.sin(boltAngle),br=Math.hypot(bx,by);
  if(br<.052){c=scale(c,.52);if(br<.043){const ang=Math.atan2(by,bx),hex=.037*Math.cos(Math.PI/6)/Math.cos(((ang+Math.PI/6)%(Math.PI/3)+Math.PI/3)%(Math.PI/3)-Math.PI/6);if(br<hex)c=mat([.36,.42,.46],metalShade(ang,br>.032?.65:0,.27));if(br<.015||Math.abs(by+.27*bx)<.003&&br<.03)c=mat([.055,.071,.084],1)}}
  return none(c);
 }
 if(r>=.89)return none(mat([.038,.056,.069],.8+.2*Math.cos(a+1)));
 // Axisymmetric central hub: stationary appearance even while rotating.
 if(r<=.19){
  let c=mat([.22,.29,.34],.85+.15*Math.cos(150*r));if(r>.177)c=mat([.55,.60,.63]);else if(r>.151)c=mat([.09,.13,.16]);else if(r>.134)c=mat([.35,.42,.46]);else if(r<.045)c=mat([.06,.088,.11]);else c=mat([.28,.35,.40],.88+.12*Math.cos(100*r));return none(c);
 }
 const u=(r-.19)/.70,back:RGB=mat([.035,.055,.071],.65+.35*smooth(.20,.8,r));
 const {start,width}=bladeProfile(r);
 // Radial brushing and bounded relief bands, diffuse + metallic studio response in fixed axisymmetric illumination.
 const sheen=.76+.20*Math.cos(TAU*(u-.30))+.016*Math.sin(147*r)+.018*Math.sin(950*r);
 const shoulder=.78+.22*smooth(.19,.32,r),tip=1-.22*smooth(.82,.89,r);
 const body=scale([.54,.60,.65],sheen*shoulder*tip),lead=scale([.93,1.01,1.08],(.93+.07*Math.sin(37*r))*shoulder*tip),trail=scale([.17,.25,.31],(.93+.07*Math.cos(41*r))*tip);
 return {base:back,angle:a,start,width,blade:body,lead,trail};
}
type Grid={width:number;height:number;startY:number;endY:number;offsets:Uint32Array;staticRGB:Float32Array;geometry:Float64Array;color:Float32Array};
export const ROTOR_CHUNK_ROWS=12;
let cacheWidth=0,cacheHeight=0;const grids=new Map<number,Grid>();
/** Sparse packed cache in independent 12-row blocks: pay initialization only as drawn,
 * rather than blocking a mobile frame to allocate and prepare every ray. */
function getGrid(width:number,height:number,startY:number):Grid{
 if(cacheWidth!==width||cacheHeight!==height){grids.clear();cacheWidth=width;cacheHeight=height;}
 const found=grids.get(startY);if(found)return found;
 const endY=Math.min(height,startY+ROTOR_CHUNK_ROWS),count=width*(endY-startY),k=2.54/Math.min(width,height),offsets=new Uint32Array(count+1),staticRGB=new Float32Array(count*3);let n=0;
 for(let y=startY;y<endY;y++)for(let x=0;x<width;x++){const pixel=(y-startY)*width+x;offsets[pixel]=n;for(const dy of [.25,.75])for(const dx of [.25,.75]){const r=Math.hypot((x+dx-width/2)*k,(y+dy-height/2)*k);if(r>.19&&r<.89)n++;}}
 offsets[count]=n;const geometry=new Float64Array(n*3),color=new Float32Array(n*12);
 n=0;for(let y=startY;y<endY;y++)for(let x=0;x<width;x++){const pixel=(y-startY)*width+x;for(const dy of [.25,.75])for(const dx of [.25,.75]){const q=sample((x+dx-width/2)*k,(y+dy-height/2)*k);
 if(q.width===0){staticRGB[pixel*3]+=q.base[0];staticRGB[pixel*3+1]+=q.base[1];staticRGB[pixel*3+2]+=q.base[2];}
 else{geometry.set([q.angle,q.start,q.width],n*3);color.set([...q.base,...q.lead,...q.blade,...q.trail],n*12);n++;}
 }}
 const grid={width,height,startY,endY,offsets,staticRGB,geometry,color};grids.set(startY,grid);return grid;
}
export function rotorCacheBytes(){let bytes=0;for(const g of grids.values())bytes+=g.offsets.byteLength+g.staticRGB.byteLength+g.geometry.byteLength+g.color.byteLength;return bytes;}
export function clearRotorCache(){grids.clear();}
/** For each row, four geometrical subpixel rays share the same physical row-center exposure.
 * Integrate occupancy separately for bevel/body/bevel; average linear radiance once then encode. */
export function renderRotor(settings:RotorSettings,output:Uint8ClampedArray,width:number=ROTOR_IMAGE.width,height:number=ROTOR_IMAGE.height,startY=0,endY:number=height){
 const span=rotorAngularSpan(settings.rpm,settings.exposureMs);
 for(let y=startY;y<endY;y++){const g=getGrid(width,height,Math.floor(y/ROTOR_CHUNK_ROWS)*ROTOR_CHUNK_ROWS),phase=rotorPhaseAtRow(settings,y,height);for(let x=0;x<width;x++){
  const pixel=(y-g.startY)*width+x,st=pixel*3;let R=g.staticRGB[st],G=g.staticRGB[st+1],B=g.staticRGB[st+2];
  for(let k=g.offsets[pixel];k<g.offsets[pixel+1];k++){const j=k*3,i=k*12,center=g.geometry[j]-phase,start=g.geometry[j+1],width=g.geometry[j+2],la=width*.11,ta=width*.14,body=width-la-ta;
   const l=angularCoverage(center,span,start,la),b=angularCoverage(center,span,start+la,body),t=angularCoverage(center,span,start+la+body,ta),rest=1-l-b-t;
   R+=g.color[i]*rest+g.color[i+3]*l+g.color[i+6]*b+g.color[i+9]*t;G+=g.color[i+1]*rest+g.color[i+4]*l+g.color[i+7]*b+g.color[i+10]*t;B+=g.color[i+2]*rest+g.color[i+5]*l+g.color[i+8]*b+g.color[i+11]*t;
  }const i=4*(y*width+x);output[i]=lut[Math.min(16384,Math.max(0,Math.round(R*2048)))];output[i+1]=lut[Math.min(16384,Math.max(0,Math.round(G*2048)))];output[i+2]=lut[Math.min(16384,Math.max(0,Math.round(B*2048)))];output[i+3]=255;
 }}
}
