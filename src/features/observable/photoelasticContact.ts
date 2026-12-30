import {DISK,diskStress,orientationFactor,transmission,makePhotoelasticLut,lookupPhotoelasticLut,type Polariscope,type SpectralMode} from './photoelasticDisk';
import {srgbCode} from './sceneLinearLightMix';
export const CONTACT_ANGLES=[5,15,30,45] as const;
export const CONTACT_RASTER={size:440,centre:220,radius:181};
export function contactPressure(load:number,halfAngleDeg:number){
 if(!Number.isFinite(load)||load<0||load>DISK.maxLoad||!Number.isFinite(halfAngleDeg)||halfAngleDeg<=0||halfAngleDeg>45)throw new RangeError('Invalid contact load/angle');
 const alpha=halfAngleDeg*Math.PI/180;
 return load/(2*DISK.thickness*DISK.radius*Math.sin(alpha));
}
/** Exact integrated Flamant diametral radial point-pair stress over two arcs.
 * The applied radial traction is uniform; P is vertical resultant per jaw.
 * No singular-neighborhood mask; endpoint traction discontinuities excluded. */
function finiteKernel(x:number,y:number,load:number,alpha:number,s:number,c:number,pressurePerN:number){
 if(load===0)return {xx:0,yy:0,xy:0,difference:0,angle:null,retardanceNm:0};
 const C=2*load*pressurePerN/Math.PI;
 // Complex endpoint differences without subtracting nearly equal antiderivatives.
 // Four stable factors (1-conj(w)a), for upper and lower arc endpoints.
 const xs=x*s,yc=y*c,xc=x*c,ys=y*s;
 const ar=1-xs-yc,ai=-xc+ys,br=1+xs-yc,bi=-xc-ys;
 const cr=1+xs+yc,ci=xc-ys,dr=1-xs+yc,di=xc+ys;
 const tr=ar*br-ai*bi,ti=ar*bi+ai*br,td=tr*tr+ti*ti;
 const ur=cr*dr-ci*di,ui=cr*di+ci*dr,ud=ur*ur+ui*ui;
 if(td<1e-28||ud<1e-28)return null; // only exact arc endpoints at numeric resolution
 const tn=-2*s*(c-y),un=-2*s*(c+y);
 const trace=-C*(2*alpha+Math.atan2(-bi,br)-Math.atan2(-ai,ar)+Math.atan2(-di,dr)-Math.atan2(-ci,cr));
 const re=-C*(tn*tr/td+un*ur/ud),im=C*(tn*ti/td+un*ui/ud);
 const xx=(trace+re)/2,yy=(trace-re)/2,xy=im/2,difference=Math.hypot(re,im);
 return {xx,yy,xy,difference,angle:difference>1e-8?.5*Math.atan2(im,re):null,retardanceNm:DISK.stressOptic*DISK.thickness*difference*1e9};
}
export function finiteContactStress(x:number,y:number,load:number,halfAngleDeg:number){
 if(![x,y].every(Number.isFinite)||x*x+y*y>1+1e-10)throw new RangeError('Invalid disk point');
 contactPressure(load,halfAngleDeg);
 const alpha=halfAngleDeg*Math.PI/180,s=Math.sin(alpha),c=Math.cos(alpha);
 return finiteKernel(x,y,load,alpha,s,c,1/(2*DISK.thickness*DISK.radius*s));
}
type Geometry={delta:Float32Array;angle:Float32Array;mask:Uint8Array};
const geometries=new Map<number,Geometry>();let lut:Float32Array|undefined;
export function contactGeometry(halfAngleDeg:number|null):Geometry{
 const key=halfAngleDeg??0,old=geometries.get(key);if(old)return old;
 const {size:S,centre:C,radius:R}=CONTACT_RASTER,delta=new Float32Array(S*S),angle=new Float32Array(S*S),mask=new Uint8Array(S*S);
 const radians=(halfAngleDeg??15)*Math.PI/180,s=Math.sin(radians),cos=Math.cos(radians),pressurePerN=contactPressure(1,halfAngleDeg??15);
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){
  const x=(i+.5-C)/R,y=(C-j-.5)/R,k=j*S+i;if(x*x+y*y>=1)continue;
  const p=halfAngleDeg===null?diskStress(x,y,1):finiteKernel(x,y,1,radians,s,cos,pressurePerN);
  if(!p){if(halfAngleDeg!==null)throw new Error('Finite-contact interior endpoint');mask[k]=2;continue;}
  mask[k]=1;delta[k]=p.retardanceNm;angle[k]=p.angle??0;
 }
 const g={delta,angle,mask};geometries.set(key,g);return g;
}
export function paintContactRaster(out:Uint8ClampedArray,g:Geometry,load:number,mode:Polariscope,polarizer:number,spectrum:SpectralMode){
 const {size:S}=CONTACT_RASTER;if(out.length!==S*S*4||!Number.isFinite(load)||load<0||load>DISK.maxLoad)throw new RangeError('Invalid contact raster');
 if(spectrum==='white')lut??=makePhotoelasticLut();
 const tmp:[number,number,number]=[0,0,0];
 for(let k=0;k<S*S;k++){
  const i=k*4;
  if(g.mask[k]===0){out[i]=7;out[i+1]=16;out[i+2]=26;}
  else if(g.mask[k]===2){const hatch=(Math.floor(k/S)+k%S)%9<3;out[i]=hatch?83:38;out[i+1]=hatch?77:39;out[i+2]=hatch?63:40;}
  else if(load===0){out[i]=out[i+1]=out[i+2]=0;}
  else{
   const d=load*g.delta[k],factor=orientationFactor(g.angle[k],polarizer,mode);
   if(spectrum==='white'){lookupPhotoelasticLut(lut!,d,tmp);out[i]=srgbCode(tmp[0]*factor);out[i+1]=srgbCode(tmp[1]*factor);out[i+2]=srgbCode(tmp[2]*factor);}
   else {const v=srgbCode(transmission(d,spectrum)*factor);out[i]=out[i+1]=out[i+2]=v;}
  }
  out[i+3]=255;
 }
}
