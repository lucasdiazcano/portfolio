import {DataTexture,HalfFloatType,RGBAFormat,NoColorSpace,LinearFilter,ClampToEdgeWrapping,Vector3,Color} from 'three';
import {SCENIC_LIGHT_DIRS} from './mojaveLighting';
export const ATMOSPHERE_PATH='/pipboy/mojave-materials/atmosphere-single-scatter';
export const ATM_W=128,ATM_H=64,ATM_LAYERS=4,ATM_ATLAS_H=(ATM_H+2)*ATM_LAYERS;
export const ATM_R=6371000,ATM_TOP=80000,ATM_EYE=1360.1149618411764,ATM_VISUAL_RANGE=70000,ATM_G=.76;
export const ATM_BETA_R=[5.802e-6,13.558e-6,33.1e-6] as const;
export const ATM_BETA_M_EXT=.00013806776226535605,ATM_BETA_M_SCAT=ATM_BETA_M_EXT*.9;
export const getMojaveAtmosphereMode=(search:string)=>new URLSearchParams(search).get('mojaveAtmosphere')!=='artist';
interface AtmosphereManifest{
 version:number;width:number;height:number;layers:number;gutter:number;sha256:string;sunDirections:number[][];dayTop:string;dayReferenceRadiance:number[];dayTargetLuminance:number;displayScale:number;observerAltitude:number;earthRadius:number;topAltitude:number;rayleighScale:number;aerosolScale:number;betaR:number[];betaMExt:number;betaMScat:number;visualRange:number;g:number;demScale:number;
}
const near=(a:number,b:number)=>Number.isFinite(a)&&Math.abs(a-b)<=Math.max(1e-10,Math.abs(b)*1e-10);
async function sha(bytes:ArrayBuffer){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
export async function fetchVerifiedMojaveAtmosphere(signal:AbortSignal,dayTop:string){
 const get=async(path:string)=>{const r=await fetch(path,{signal});if(!r.ok)throw Error('Atmosphere LUT unavailable');return r;};
 const [raw,metadata]=await Promise.all([get(ATMOSPHERE_PATH+'.rgba16f'),get(ATMOSPHERE_PATH+'.json')]);
 const bytes=await raw.arrayBuffer(),m=await metadata.json() as AtmosphereManifest;
 if(m.version!==1||m.width!==ATM_W||m.height!==ATM_H||m.layers!==ATM_LAYERS||m.gutter!==1||bytes.byteLength!==ATM_W*ATM_ATLAS_H*8||await sha(bytes)!==m.sha256)throw Error('Atmosphere atlas mismatch');
 if(m.dayTop!==dayTop||!near(m.observerAltitude,ATM_EYE)||!near(m.earthRadius,ATM_R)||!near(m.topAltitude,ATM_TOP)||m.rayleighScale!==8000||m.aerosolScale!==1200||m.visualRange!==ATM_VISUAL_RANGE||m.g!==ATM_G||m.demScale!==.034||!m.betaR?.every((x,i)=>near(x,ATM_BETA_R[i]))||m.betaR.length!==3||!near(m.betaMExt,ATM_BETA_M_EXT)||!near(m.betaMScat,ATM_BETA_M_SCAT)||!Number.isFinite(m.displayScale)||m.displayScale<=0||m.displayScale>100)throw Error('Atmosphere physical constants changed');
 const luma=(v:number[])=>v[0]*.2126+v[1]*.7152+v[2]*.0722;const target=luma(new Color(dayTop).toArray());
 if(m.dayReferenceRadiance?.length!==3||!m.dayReferenceRadiance.every(x=>Number.isFinite(x)&&x>0)||!near(m.dayTargetLuminance,target)||!near(m.displayScale,target/luma(m.dayReferenceRadiance)))throw Error('Atmosphere fixed exposure anchor changed');
 if(m.sunDirections?.length!==SCENIC_LIGHT_DIRS.length||!m.sunDirections.every((d,i)=>d.length===3&&d.every((x,j)=>near(x,new Vector3(...SCENIC_LIGHT_DIRS[i]).normalize().toArray()[j]))))throw Error('Atmosphere actual light preset changed');
 // Explicit LE decoder works even on a non-little-endian JS host.
 const view=new DataView(bytes),bits=new Uint16Array(bytes.byteLength/2);for(let i=0;i<bits.length;i++){
  const value=view.getUint16(2*i,true);if((value&0x7c00)===0x7c00||(value&0x8000)!==0)throw Error('Atmosphere nonfinite/negative sample');if(i%4===3&&value!==15360)throw Error('Atmosphere alpha changed');if(i>=3*(ATM_H+2)*ATM_W*4&&i%4!==3&&value>15360)throw Error('Atmosphere transmittance exceeds one');bits[i]=value;
 }
 return {bits,displayScale:m.displayScale};
}
export function makeMojaveAtmosphereTexture(bits:Uint16Array){
 if(bits.length!==ATM_W*ATM_ATLAS_H*4)throw Error('Atmosphere half float length');
 const t=new DataTexture(bits,ATM_W,ATM_ATLAS_H,RGBAFormat,HalfFloatType);t.colorSpace=NoColorSpace;t.minFilter=t.magFilter=LinearFilter;t.wrapS=t.wrapT=ClampToEdgeWrapping;t.generateMipmaps=false;t.needsUpdate=true;return t;
}

/** Shared physical daytime LUT lookup and finite terrain path.
 * No atmosphere global scene mutations, no extra draw. Sky LUT only samples
 * raw single-scattered spectral RGB proxy, not a photographed image. */
export const atmosphereGLSL=`
#ifdef MOJAVE_ATMOSPHERE
uniform sampler2D uAtmosphereMap;uniform float uAtmosphereScale,uAtmosphereMode;
const float ATM_R=6371000.,ATM_TOP=80000.,ATM_EYE=1360.1149618411764,ATM_PI=3.141592653589793;
const vec3 ATM_BR=vec3(.000005802,.000013558,.0000331);
const float ATM_BME=.00013806776226535605,ATM_BMS=ATM_BME*.9,ATM_G=.76;
vec2 atmAtlasUV(vec2 q,float layer){
 return vec2((.5+clamp(q.x,0.,1.)*127.)/128.,(layer*66.+1.5+clamp(q.y,0.,1.)*63.)/264.);
}
vec3 atmRead(vec2 q,float layer){return texture2D(uAtmosphereMap,atmAtlasUV(q,layer)).rgb;}
float atmMuUv(float mu){return .5+.5*sign(mu)*sqrt(clamp(abs(mu),0.,1.));}
// Same ground-horizon/top-distance parameterization as CPU, factored radius
// differences avoid catastrophic float32 loss of low altitude precision.
vec3 atmSunT(float h,float mu){
 h=clamp(h,0.,ATM_TOP);mu=clamp(mu,-1.,1.);float r=ATM_R+h;
 float rho2=h*(2.*ATM_R+h),rmu=r*mu;
 if(mu<0.&&rmu*rmu>=rho2)return vec3(0.);
 float topDiff=(ATM_TOP-h)*(2.*ATM_R+ATM_TOP+h);
 float root=sqrt(max(0.,rmu*rmu+topDiff));
 float distance=mu>=0.?topDiff/max(root+rmu,1.e-6):root-rmu;
 float rho=sqrt(max(0.,rho2)),H=sqrt(ATM_TOP*(2.*ATM_R+ATM_TOP));
 float dmin=ATM_TOP-h,dmax=rho+H;
 return atmRead(vec2((distance-dmin)/max(dmax-dmin,1.e-6),rho/H),3.);
}
// Fixed scene-display shoulder, not atmospheric physics or per-time exposure.
// Identity below knee, continuous value/slope at knee, monotone and bounded.
// Scale RGB together to preserve channel ratios rather than clipping colors.
vec3 atmDisplayShoulder(vec3 rgb){
 float peak=max(rgb.r,max(rgb.g,rgb.b)),knee=.62,cap=.94;
 if(peak<=knee)return rgb;
 float x=peak-knee,range=cap-knee;
 return rgb*((knee+range*x/(x+range))/peak);
}
float atmRayleigh(float nu){return 3./(16.*ATM_PI)*(1.+nu*nu);}
float atmMie(float nu){return (1.-ATM_G*ATM_G)/(4.*ATM_PI*pow(max(1.+ATM_G*ATM_G-2.*ATM_G*nu,1.e-6),1.5));}
vec3 atmSky(vec3 d,vec3 sun,float dayIndex){
 float vh=length(d.xz),sh=length(sun.xz);
 float az=(vh>1.e-6&&sh>1.e-6)?acos(clamp(dot(d.xz,sun.xz)/(vh*sh),-1.,1.))/ATM_PI:0.;
 vec3 light=atmRead(vec2(az,atmMuUv(d.y)),clamp(dayIndex,0.,2.))*uAtmosphereScale;
 // A finite .266 degree solar-radius display disc, separate from LUT aureole.
 // HDR display cap deliberately illustrative, not a calibrated retinal exposure.
 float sd=dot(d,sun),edge=max(fwidth(sd),1.e-7),disc=smoothstep(.9999892-edge,.9999892+edge,sd);
 light+=disc*min(vec3(8.),atmSunT(ATM_EYE,sun.y)*uAtmosphereScale/(ATM_PI*.00465*.00465));
 return atmDisplayShoulder(light);
}
float atmColumn(float h0,float h1,float d,float H){
 float z=(h1-h0)/H;
 float mean=abs(z)<.001?1.-.5*z+z*z/6.:(1.-exp(-z))/z;
 return d*exp(-h0/H)*mean;
}
vec3 atmAerial(vec3 rgb,vec3 artistHaze,vec3 p,vec3 eye,vec3 sun){
 vec3 delta=p-eye;float localDistance=length(delta),vDepth=max(0.,-p.z);
 // Exact original artist foreground by scenic axial depth, even off-axis. True relative DEM metric once beyond
 // the staged transition; near composite is not surveyed geography.
 if(vDepth<=14.)return artistHaze;
 float metric=mix(1.,1./.034,smoothstep(28.,54.,-p.z));
 float d=localDistance*metric,h0=ATM_EYE+(eye.y-1.9)/.034;
 float h1=max(0.,h0+delta.y*metric),hm=.5*(h0+h1);
 vec3 direction=delta/max(localDistance,1.e-6);
 float cr=atmColumn(h0,h1,d,8000.),cm=atmColumn(h0,h1,d,1200.);
 vec3 tau=ATM_BR*cr+ATM_BME*cm,T=exp(-tau);
 // Local solar direction relative to midpoint radial; spherical correction
 // matters for long shallow paths, finite density column remains flat-path approximation.
 vec3 midpointRadial=normalize(vec3(0.,ATM_R+h0,0.)+direction*(.5*d));
 vec3 sunMid=atmSunT(hm,dot(midpointRadial,sun));
 float nu=clamp(dot(direction,sun),-1.,1.);
 vec3 kernel=mix(vec3(1.),(vec3(1.)-T)/max(tau,vec3(1.e-7)),step(vec3(1.e-7),tau));
 vec3 scatter=sunMid*(ATM_BR*cr*atmRayleigh(nu)+ATM_BMS*cm*atmMie(nu))*kernel*uAtmosphereScale;
 return mix(artistHaze,atmDisplayShoulder(rgb*T+scatter),smoothstep(14.,64.,vDepth));
}
#endif
`;
