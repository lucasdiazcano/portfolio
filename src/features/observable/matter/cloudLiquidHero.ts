import {HERO_AREA_LIGHTS} from "./optics/lighting/areaLights.glsl";
import {HERO_PLASMA_EMISSION} from "./optics/materials/plasmaEmission.glsl";
import {HERO_VOLUME_TRANSPORT} from "./optics/transport/volumetric.glsl";
import {HERO_ATMOSPHERE_FIELD} from "./optics/transport/volumetricField.glsl";
import { BackSide, BoxGeometry, Group, Mesh, Scene, ShaderMaterial, Euler, Matrix3, Matrix4, Vector2, Vector3, Vector4, type Camera, type WebGLRenderer } from 'three';
import {createMatterGrains} from './matterGrains';
import type {MatterAtlas} from './matterAtlas';
import type {HeroStates} from './homeMatter';
import type {MatterGenomeFrame} from './matterGenome';
import {ATOMIC_EMISSION_RGB,ATOMIC_EMISSION_RGB_EXCITED} from './optics/materials/emissionSpectra';
import {chromophoreFromAxes,studioLightsFromAxes,spectralDrift,type MatterChromophore} from './optics/materials/chromophore';
import {HERO_SCHLIEREN} from './optics/transport/gradientIndex.glsl';
import {NO_MATTER_EXPERIMENT,type MatterExperiment} from './opticalExperiments';
import {heroRegimesGLSL} from './heroRegimes';
import {HERO_GLASS} from './heroGlass';

/**
 * One object-space proxy and one analytic fragment program. Both optical states
 * use the same bounded field; this module has no texture or simulation state.
 * References and acceptance evidence: docs/observable/cloud-liquid-hero.md.
 */
const vertexShader = /* glsl */ `
varying vec3 vLocal,vEye;
void main(){
 vLocal=position;
 vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const fragmentShader = /* glsl */ `
varying vec3 vLocal,vEye;
uniform vec4 uStates;
uniform vec4 uDrift,uMorph,uCrystal,uChem,uGasA,uGasB,uFilmParams;
uniform vec3 uGasBodyA,uGasStreamA,uGasRimA,uSublTintA;
uniform vec3 uGasBodyB,uGasStreamB,uGasRimB,uSublTintB;
uniform vec3 uLiquidSigma,uCrystalSigma,uChemSigma,uCrystalAccent;
uniform vec3 uKeyLight,uRimLight,uFillLight;
uniform ivec3 uRegime;
uniform ivec2 uGasModes;
uniform float uFrame;
#if HERO_PLASMA
 uniform vec3 uAtomicA,uAtomicAHot,uAtomicB,uAtomicBHot;
#endif
#if HERO_REFRACTION
 uniform float uSchlierenGain;
 ${HERO_SCHLIEREN}
#endif
#if HERO_ATLAS
 uniform highp sampler3D uVolumeNoise3D,uCurl3D;
 uniform sampler2D uThinFilmLUT;
#endif
uniform mat3 uOrient,uGasOrientA,uGasOrientB;
uniform vec3 uLobes[6];
uniform vec2 uLightShift;
uniform float uCloudBlend;
uniform int uQuality;
const vec3 heroExtent=vec3(2.30,1.45,1.35);
${heroRegimesGLSL}
vec3 heroGasDomain(vec3 p){
 // Broad envelope with gentle convective shears that preserve rounded domes.
 vec3 q=(p-vec3(.05,.08,0.))*vec3(.78,.72,.84);
 q.z-=.09*sin(2.8*q.y-3.0*uDrift.x);
 q.x-=.11*sin(3.2*q.y+1.8*q.z+4.0*uDrift.y);
 q.y-=.065*sin(3.6*q.z-2.2*q.x+4.0*uDrift.z);
 return q;
}
float heroGas(vec3 p,int mode,mat3 axes,vec4 morph){
 vec3 q=axes*(mode==4?p*vec3(.84,.82,.90):heroGasDomain(p));
 if(mode==0)return heroRegimeCumulus(q,morph,uLobes);
 return heroRegimeGas(q,mode,morph,uDrift);
}
float heroMacro(vec3 p){
 float cage=heroRegimeCage(p);
 if(cage>.30)return cage;
 if(uCloudBlend>=1.)return heroSmaxC2(heroGas(p,uGasModes.y,uGasOrientB,uGasB),cage,.22);
 float a=heroGas(p,uGasModes.x,uGasOrientA,uGasA);
 if(uCloudBlend>0.){
  float b=heroGas(p,uGasModes.y,uGasOrientB,uGasB);
  // Interpolate signed envelope values inside the same march. Dampen the
  // midpoint contraction where two nonmatching silhouettes transition.
  float f=uCloudBlend;
  a=mix(a,b,f)-.18*4.*f*(1.-f)*exp(-5.*abs(a-b));
 }
 return heroSmaxC2(a,cage,.22);
}
// Nubis-inspired procedural gradient/cellular erosion; no density textures.
${HERO_ATMOSPHERE_FIELD}
float heroLocalCrystal(vec3 p,float crystalRatio){
 if(crystalRatio<=.0001)return 0.;
 if(crystalRatio>=.9999)return 1.;
 float sweep=dot(vec3(.705,.598,-.380),p)*.30;
 float dendrite=(heroCoarse(p*1.45)-.5)*.36;
 float local=clamp(crystalRatio*1.55-.27+sweep+dendrite,0.,1.);
 // Fade the spatial bias at the two ends so pure state does not pop.
 return mix(crystalRatio,local,smoothstep(0.,.17,crystalRatio)*(1.-smoothstep(.83,1.,crystalRatio)));
}
#if HERO_HULL != 1
float heroFlowingLiquid(vec3 q,float motion,bool fine){
 // Inverse composing three coordinate shears. Each has determinant one
 // before the cage intersection; motion travels through the volume rather
 // than scaling the entire object like a gel. Integer phase harmonics
 // stay continuous when a long-running drift angle wraps at 2π.
 vec4 w=uDrift*vec4(8.,7.,9.,10.);
 float shearMotion=motion*(uRegime.y==0?.42:1.);
 vec3 b=q;
 b.y-=shearMotion*.26*sin(3.7*b.x+w.x+.55*sin(2.6*b.z-w.y));
 b.z-=shearMotion*.19*sin(3.3*b.y-4.4*b.x+w.z);
 b.x-=shearMotion*.20*sin(4.2*b.z-2.8*b.y+w.y);
 float d=heroRegimeLiquid(b,uRegime.y,uMorph,w);
 if(fine){
  // Traveling capillary corrugation, from a slower body wave to finer
  // ripples; the macro chord deliberately omits the high frequencies.
  float wave=sin(11.6*b.x-7.4*b.z-w.w)*sin(8.2*b.y+5.1*b.z+w.z);
  d+=.010*shearMotion*wave;
 }
 // Rounded satellites follow separate paths, stretching at the attachment
 // point via smooth min. Bound checks avoid evaluating tiny shapes far away.
 for(int j=0;j<3;j++){
  float k=float(j),a=uDrift.x*6.+k*2.399963;
  vec3 c=vec3((1.13+.16*sin(w.y+k))*cos(a),.65*sin(a)+.11*cos(w.z+k),.39*sin(w.w+k*1.7));
  float size=(.065+.07*(.5+.5*sin(w.y-k*1.37)))*motion*motion;
  if(size>.002){
   float drop=length(q-c)-size;
   d=heroSminC2(d,drop*.69,.09*motion);
  }
 }
 return .76*d;
}
#endif
float heroSurfaceField(vec3 p,float solidness,float ratio,bool fine){
 float cage=heroRegimeCage(p);
 // Outside the cage the lower bound is independent of the material.
 if(cage>.18)return cage;
 vec3 q=uOrient*p;
 float lc=heroLocalCrystal(p,ratio);
 float shrink=mix(.91,mix(.86,.90,lc),solidness);
 q/=shrink;
 float f=0.;
 #if HERO_HULL == 0
  f=heroFlowingLiquid(q,1.,fine);
 #elif HERO_HULL == 1
  f=heroCrystalField(q,uRegime.z,uCrystal,uDrift,fine);
 #else
  if(lc<=.0001)f=heroFlowingLiquid(q,1.,fine);
  else if(lc>=.9999)f=heroCrystalField(q,uRegime.z,uCrystal,uDrift,fine);
  else{
   float liquid=heroFlowingLiquid(q,1.-lc,fine);
   float ice=heroCrystalField(q,uRegime.z,uCrystal,uDrift,fine);
   f=mix(liquid,ice,lc);
   if(fine){
    float front=4.*lc*(1.-lc);
    // Small cuts along crystallographic axes at the moving interface only.
    vec3 needles=abs(sin(q*23.+.3*sin(q.yzx*9.)));
    float dendrite=pow(max(needles.x,max(needles.y,needles.z)),7.);
    f-=.003*front*dendrite;
   }
  }
 #endif
 return heroSmaxC2(f*shrink,cage,.22);
}
float heroSurface(vec3 p,float solidness,float crystalRatio){
 return heroSurfaceField(p,solidness,crystalRatio,true);
}
float heroSurfaceMacro(vec3 p,float solidness,float crystalRatio){
 return heroSurfaceField(p,solidness,crystalRatio,false);
}
vec3 heroGradient(vec3 p,float solidness,float crystalRatio,bool fine){
 const vec3 a=vec3(1.,-1.,-1.),b=vec3(-1.,-1.,1.),c=vec3(-1.,1.,-1.),d=vec3(1.,1.,1.);
 const float e=.0025;
 vec3 g=a*heroSurfaceField(p+e*a,solidness,crystalRatio,fine)+b*heroSurfaceField(p+e*b,solidness,crystalRatio,fine)
       +c*heroSurfaceField(p+e*c,solidness,crystalRatio,fine)+d*heroSurfaceField(p+e*d,solidness,crystalRatio,fine);
 float m=dot(g,g);return m>1.e-12?g*inversesqrt(m):vec3(0.,1.,0.);
}

vec3 heroNormal(vec3 p,float solidness,float crystalRatio){
 return heroGradient(p,solidness,crystalRatio,true);
}
vec3 heroExitNormal(vec3 p,float solidness,float crystalRatio){
 return heroGradient(p,solidness,crystalRatio,false);
}

float heroLocalPhase(vec3 p,float coarse){
 return clamp((uStates.y+uStates.z)*1.45-.22+(.28-p.y*.22)-coarse*.26,0.,1.);
}
${HERO_VOLUME_TRANSPORT}
${HERO_PLASMA_EMISSION}
${HERO_AREA_LIGHTS}
${HERO_GLASS}

float heroIGN(vec2 pixel){
 return fract(52.9829189*fract(dot(pixel,vec2(.06711056,.00583715))));
}
float heroEntry(vec3 ro,vec3 rd,float lo,float hi,float a,float b,float solidness,float crystalRatio){
 int n=uQuality>0?4:3;
 for(int j=0;j<4;j++){
  if(j>=n)break;
  float m=(lo+hi)*.5,f=heroSurface(ro+rd*m,solidness,crystalRatio);
  if(f>0.){lo=m;a=f;}else{hi=m;b=f;}
 }
 return mix(lo,hi,clamp(a/max(a-b,1.e-7),0.,1.));
}
void main(){
 vec3 rd=normalize(vLocal-vEye);
 vec3 sg=mix(vec3(-1.),vec3(1.),greaterThanEqual(rd,vec3(0.)));
 vec3 iv=sg/max(abs(rd),vec3(1.e-6));
 vec3 nearT=(-heroExtent-vEye)*iv,farT=(heroExtent-vEye)*iv;
 vec3 lo=min(nearT,farT),hi=max(nearT,farT);
 float enter=max(0.,max(lo.x,max(lo.y,lo.z)));
 float exitRay=min(hi.x,min(hi.y,hi.z));
 if(exitRay<=enter)discard;
 float solidness=uStates.y+uStates.z;
 float crystalRatio=solidness>1.e-4?uStates.z/solidness:0.;
 // Static specialization only removes dead paths. Each frame uses the same
 // traversal with one material, and never draws the endpoint variants together.
 const bool hasCloud=HERO_MEDIA!=1;
 const bool hasSurface=HERO_MEDIA!=0;
 // Analytic ray/containment-ellipsoid clipping. Everything outside this
 // padded cage has exactly zero density and no surface. Empty proxy pixels
 // never enter the march, even while two media coexist.
 vec3 cageR=vec3(1.88,1.14,1.04)*(hasCloud?1.166:1.002);
 vec3 o=vEye/cageR,v=rd/cageR;
 float aa=dot(v,v),bb=dot(o,v),cc=dot(o,o)-1.;
 float delta=bb*bb-aa*cc;
 if(delta<=0.)discard;
 float sd=sqrt(delta);
 enter=max(enter,(-bb-sd)/aa);
 exitRay=min(exitRay,(-bb+sd)/aa);
 if(exitRay<=enter)discard;
 bool mixedCrystal=crystalRatio>.0001&&crystalRatio<.9999;
 int count=uQuality>0?40:24;
 #if HERO_ATLAS
 if(hasCloud)count=hasSurface?(uQuality>0?52:30):(uQuality>0?72:36);
 #endif
 // A little extra range per nominal step leaves room for shell refinement.
 float baseStep=(exitRay-enter)/float(count)*(hasCloud?1.16:1.);
 float jitter=.19+.62*heroIGN(gl_FragCoord.xy + (hasCloud&&HERO_ATLAS==1?fract(uFrame*.6180339)*64.:0.));
 float t=enter+(hasCloud?baseStep*jitter:0.),previousT=enter;
 float lastD=1.;
 bool surfaceHit=false;
 vec3 accum=vec3(0.);
 float T=1.;
 vec3 sunDir=normalize(vec3(-.48+.21*uLightShift.x,.68+.16*uLightShift.y,-.53));
 float sunCos=dot(rd,sunDir);
 float phaseHG=mix(heroCldHG(sunCos,.65),heroCldHG(sunCos,-.25),.32);
 vec3 body=mix(uGasBodyA,uGasBodyB,uCloudBlend);
 vec3 stream=mix(uGasStreamA,uGasStreamB,uCloudBlend);
 vec3 rimBase=mix(uGasRimA,uGasRimB,uCloudBlend);
 vec3 sublBase=mix(uSublTintA,uSublTintB,uCloudBlend);
 float shadowT=-1.e4,sunDepth=0.;
 for(int i=0;i<72;i++){
  if(i>=count||t>exitRay||T<.008)break;
  vec3 p=vEye+rd*t;
  float macro=hasCloud?heroMacro(p):-1.;
  float dBound=heroRegimeCage(p);
  bool empty=hasCloud&&macro>.35&&(!hasSurface||surfaceHit||dBound>.18);
  if(empty){
   float distanceOutside=(!hasSurface||surfaceHit)?macro-.30:min(macro-.30,dBound-.18);
   previousT=t;
   lastD=1.; // By the conservative envelope bound, this skipped sample is exterior.
   t+=max(baseStep,min(2.4*baseStep,.65*distanceOutside));
   continue;
  }
  float coarse=hasCloud?heroCoarse(p):0.;
  float local=hasSurface?(hasCloud?heroLocalPhase(p,coarse):1.):0.;
  float nextStep=baseStep;
  #if HERO_ATLAS
  if(hasCloud){
   if(abs(macro)<.25&&(!hasSurface||local<.92))nextStep=baseStep*.55;
   else if(macro>.25)nextStep=baseStep*1.85;
  }
  #endif
  float alphaVapor=0.;
  vec3 scatter=vec3(0.);
  if(hasCloud&&macro<.30){
   float vapor=hasSurface?(1.-smoothstep(.35,.92,local)):1.;
   if(vapor>.002){
    float weight=mix(float(uGasModes.x==4),float(uGasModes.y==4),uCloudBlend);
    vec4 detail=heroTextureDetail(p);
    float rho=weight<1.?heroDensity(p,coarse,macro,detail):0.;
    float wave=0.;
    if(weight>0.){
     float a=uGasModes.x==4?heroRegimeWave(uGasOrientA*(p*vec3(.84,.82,.90)),uGasA):0.;
     float b=uCloudBlend>0.&&uGasModes.y==4?heroRegimeWave(uGasOrientB*(p*vec3(.84,.82,.90)),uGasB):0.;
     wave=mix(a,b,uCloudBlend);
     float wave2=mix(a*a,b*b,uCloudBlend);
     // Sculpt the quantum orbital lobes with the same fluffy Worley-Perlin
     // cauliflower cloud detail so they never render as blurry flat blobs.
     float probability=wave2/max(.001,weight);
     float puff=detail.w;
     float cloudMod=mix(.46,1.52,smoothstep(.16,.76,detail.x))*(.58+.68*puff);
     float orbSkirt=detail.y*exp(-8.*abs(probability-.08))*.35;
     float envelope=1.-smoothstep(-.06,.17,dBound);
     float orbRho=(min(8.4,13.5*probability*cloudMod)+orbSkirt)*envelope;
     rho=mix(rho,orbRho,weight);
    }
    rho*=vapor;
    if(rho>.019){
     alphaVapor=1.-exp(-rho*nextStep);
     // Share the smooth shadow envelope only across nearby samples of this
     // same view ray; feature erosion and absorption still update per sample.
     if(t-shadowT>=max(.065,baseStep*1.15)){sunDepth=heroSunDepth(p,sunDir);shadowT=t;}
     scatter=heroScatter(p,rho,wave,sunDepth,phaseHG,sunCos,body,stream,rimBase,sublBase,detail);
     #if HERO_PLASMA
      scatter=heroPlasmaSource(p,detail,rho,scatter);
     #endif
    }
   }
  }
  if(hasSurface&&!surfaceHit){
   float d=heroSurface(p,solidness,crystalRatio);
   if(!hasCloud){
    // Artistic fields are approximate bounds. The mixed lobe interpolation is
    // steeper near the front, so it uses a shorter safety factor.
    float safety=mixedCrystal?.42:.65;
    // Thin TPMS walls and satellites need a sub-sample floor. In
    // demonstrably empty space the conservative cage bound drives the advance.
    nextStep=max(max(.010,baseStep*.24),min(.52,max(d,dBound)*safety));
    // Use a wider crossing stride only once deep enough to have bracketed it.
    if(d<-.008)nextStep=max(nextStep,baseStep*.26);
   }
   if(lastD>0.&&d<=0.&&local>.30){
    float s=heroEntry(vEye,rd,previousT,t,lastD,d,solidness,crystalRatio);
    vec3 hit=vEye+rd*s;
    float phase=hasCloud?heroLocalPhase(hit,heroCoarse(hit)):1.;
    float opacity=smoothstep(.30,.80,phase);
    if(opacity>.002){
     float vaporFront=1.-pow(max(.0001,1.-alphaVapor),clamp((s-previousT)/baseStep,0.,1.));
     accum+=T*vaporFront*scatter;T*=1.-vaporFront;
     alphaVapor=1.-(1.-alphaVapor)/max(.0001,1.-vaporFront);
     float cover;
     vec3 surface=heroGlass(hit,heroNormal(hit,solidness,crystalRatio),rd,solidness,crystalRatio,cover);
     opacity*=cover;
     accum+=T*opacity*surface;
     T*=1.-opacity;surfaceHit=true;
     if(!hasCloud)break;
    }
   }
   lastD=d;previousT=t;
  }
  accum+=T*alphaVapor*scatter;T*=1.-alphaVapor;
  t+=nextStep;
 }
 #if HERO_REFRACTION
  // Observe the curved ray against an analytic studio light field at exit.
  // Nothing in the DOM is captured; surviving cloud transmittance gates it.
  if(hasCloud&&uQuality==1&&T>.018){
   vec4 refracted=heroSchlieren(vEye,rd,enter,exitRay,uStates.x,uSchlierenGain,uDrift);
   accum+=T*refracted.a*refracted.rgb;
   T*=1.-refracted.a;
  }
 #endif
 float alpha=1.-T;
 if(alpha<.008)discard;
 gl_FragColor=vec4(accum/max(alpha,.001),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;

export function createCloudLiquidHero(atlas?:MatterAtlas){
 const root=new Group();
 let boundAtlas:MatterAtlas|undefined,grains:ReturnType<typeof createMatterGrains>|undefined;
 root.name='Matter / evolving three-state sculpture';
 const geometry=new BoxGeometry(4.6,2.9,2.7);
 const light=new Vector2(),stateWeights=new Vector4(1,0,0,0);
 const rotation=new Matrix4(),euler=new Euler();
 const uniforms={uStates:{value:stateWeights},uQuality:{value:1},uLightShift:{value:light},
  uDrift:{value:new Vector4()},uMorph:{value:new Vector4()},uCrystal:{value:new Vector4()},uChem:{value:new Vector4()},
  uFilmParams:{value:new Vector4(350,780,1.36,7.2)},
  uGasBodyA:{value:new Vector3()},uGasStreamA:{value:new Vector3()},uGasRimA:{value:new Vector3()},uSublTintA:{value:new Vector3()},
  uGasBodyB:{value:new Vector3()},uGasStreamB:{value:new Vector3()},uGasRimB:{value:new Vector3()},uSublTintB:{value:new Vector3()},
  uLiquidSigma:{value:new Vector3(.65,.34,.18)},uCrystalSigma:{value:new Vector3(.92,.40,.16)},
  uChemSigma:{value:new Vector3(.55,.48,.75)},uCrystalAccent:{value:new Vector3(.72,.88,1.)},
  uKeyLight:{value:new Vector3(8.4,7.8,7.0)},uRimLight:{value:new Vector3(7.3,5.9,4.1)},uFillLight:{value:new Vector3(1.45,4.60,7.4)},
  uRegime:{value:new Vector3()},uOrient:{value:new Matrix3()},
  uGasA:{value:new Vector4()},uGasB:{value:new Vector4()},uGasModes:{value:new Vector2()},
  uVolumeNoise3D:{value:atlas?.volumeNoise3D??null},uCurl3D:{value:atlas?.curl3D??null},uThinFilmLUT:{value:atlas?.thinFilmLUT??null},uFrame:{value:0},
  uGasOrientA:{value:new Matrix3()},uGasOrientB:{value:new Matrix3()},
  uLobes:{value:Array.from({length:6},()=>new Vector3())},uCloudBlend:{value:0},
  uAtomicA:{value:new Vector3()},uAtomicAHot:{value:new Vector3()},
  uAtomicB:{value:new Vector3()},uAtomicBHot:{value:new Vector3()},uSchlierenGain:{value:0}};
 const lobeBaseA=Array.from({length:6},()=>new Vector3());
 const lobeBaseB=Array.from({length:6},()=>new Vector3());
 function seedLobes(out:Vector3[],axes:readonly number[]){
  for(let i=0;i<6;i++){
   const ax=axes[(i*2)%axes.length];
   const ay=axes[(i*2+5)%axes.length];
   const az=axes[(i*3+11)%axes.length];
   // Bounded offsets keep all 6 fluffy cumulonimbus domes inside heroRegimeCage
   // while giving every cycle a genuinely distinct silhouette and volume.
   out[i].set((ax-.5)*.46,(ay-.5)*.34,(az-.5)*.28);
  }
 }
 function orient(out:Matrix3,axes:readonly number[]){
  euler.set((axes[12]-.5)*.56,(axes[13]-.5)*.8,(axes[14]-.5)*.65+(axes[15]-.5)*.18);
  out.setFromMatrix4(rotation.makeRotationFromEuler(euler));
 }
 let activeId='',cloudPair='',emissionPair='';
 let chromaA:MatterChromophore|undefined,chromaB:MatterChromophore|undefined;
 let experiment:MatterExperiment=NO_MATTER_EXPERIMENT;
 let desktopRefraction=false;
 const programs=new Map<number,ShaderMaterial>();
 function materialAt(media:number,hull:number){
  const baked=atlas?.ready?1:0;
  const plasma=media!==1&&(experiment.mode==='plasma'||experiment.mode==='both')?1:0;
  const refraction=media!==1&&desktopRefraction&&experiment.schlierenGain>0?1:0;
  const key=9*baked+3*media+hull+18*plasma+36*refraction;
  let material=programs.get(key);
  if(!material){
   material=new ShaderMaterial({
    vertexShader,fragmentShader,defines:{HERO_MEDIA:media,HERO_HULL:hull,HERO_ATLAS:baked,HERO_PLASMA:plasma,HERO_REFRACTION:refraction},
    uniforms,side:BackSide,transparent:true,depthWrite:false,
   });
   programs.set(key,material);
  }
  return material;
 }
 const mesh=new Mesh(geometry,materialAt(0,0));
 mesh.name='Volumetric phase field';
 root.add(mesh);
 let disposed=false;
 return {root,
  setAtlas(next?:MatterAtlas){atlas=next;},
  async precompileVariants(renderer:WebGLRenderer,camera:Camera,signal?:AbortSignal){
   if(disposed||signal?.aborted)return;
   // Pre-warm the 5 remaining phase variants in cycle order so transitions never stall on lazy compile.
   const variants:readonly [number,number][]=[[2,0],[1,0],[1,2],[1,1],[2,1]];
   const tempScene=new Scene();
   const proxy=new Mesh(geometry,materialAt(0,0));
   tempScene.add(proxy);
   for(const [media,hull] of variants){
    if(disposed||signal?.aborted)break;
    proxy.material=materialAt(media,hull);
    try{await renderer.compileAsync(tempScene,camera);}catch{break;}
    await new Promise<void>(resolve=>typeof requestAnimationFrame==='function'?requestAnimationFrame(()=>resolve()):setTimeout(resolve,0));
   }
   // Warm the instanced grain material before its first visible sublimation
   // cue. The shared geometry is not rendered or disposed by this scene.
   if(!disposed&&!signal?.aborted&&grains){
    tempScene.remove(proxy);
    tempScene.add(new Mesh(grains.root.geometry,grains.root.material));
    try{await renderer.compileAsync(tempScene,camera);}catch{/* lazy fallback */}
   }
   tempScene.clear();
  },
  update(frame:MatterGenomeFrame,states:HeroStates,q:0|1,x=0,y=0,sublimation=0,seconds=0,compact=false,pixelRatio=1,effect:MatterExperiment=NO_MATTER_EXPERIMENT){
   if(disposed)return;
   root.visible=true;
   experiment=effect;
   desktopRefraction=!compact;
   uniforms.uSchlierenGain.value=effect.schlierenGain;
   const {current,next,active,drift,cloudBlend}=frame;
   if(boundAtlas!==atlas){
    if(grains){root.remove(grains.root);grains.dispose();grains=undefined;}
    boundAtlas=atlas;
    uniforms.uVolumeNoise3D.value=atlas?.volumeNoise3D??null;
    uniforms.uCurl3D.value=atlas?.curl3D??null;
    uniforms.uThinFilmLUT.value=atlas?.thinFilmLUT??null;
    if(atlas){grains=createMatterGrains(atlas);root.add(grains.root);}
   }
   uniforms.uFrame.value=(Math.floor(seconds*60)%4096);
   if(activeId!==active.id){
    activeId=active.id;
    const a=active.axes;
    uniforms.uMorph.value.fromArray(a,0);
    uniforms.uCrystal.value.fromArray(a,4);
    uniforms.uChem.value.fromArray(a,8);
    uniforms.uRegime.value.set(...active.regime);
    orient(uniforms.uOrient.value,a);
   }
   const pair=current.id+'/'+next.id;
   if((effect.mode==='plasma'||effect.mode==='both')&&emissionPair!==pair+':'+effect.species){
    emissionPair=pair+':'+effect.species;
    // The element follows the same smoothly interpolated handoff as pigment.
    const a=effect.species??((frame.cycle+current.regime[0])%ATOMIC_EMISSION_RGB.length);
    const b=effect.species??((frame.cycle+1+next.regime[0])%ATOMIC_EMISSION_RGB.length);
    uniforms.uAtomicA.value.fromArray(ATOMIC_EMISSION_RGB[a]);
    uniforms.uAtomicAHot.value.fromArray(ATOMIC_EMISSION_RGB_EXCITED[a]);
    uniforms.uAtomicB.value.fromArray(ATOMIC_EMISSION_RGB[b]);
    uniforms.uAtomicBHot.value.fromArray(ATOMIC_EMISSION_RGB_EXCITED[b]);
   }
   if(cloudPair!==pair){
    cloudPair=pair;
    uniforms.uGasA.value.fromArray(current.axes);
    uniforms.uGasB.value.fromArray(next.axes);
    uniforms.uGasModes.value.set(current.regime[0],next.regime[0]);
    seedLobes(lobeBaseA,current.axes);
    seedLobes(lobeBaseB,next.axes);
    orient(uniforms.uGasOrientA.value,current.axes);
    orient(uniforms.uGasOrientB.value,next.axes);
   }
   // Only spectral uniforms evolve; the shape seeds above never see these
   // offsets. Both candidates share the same absolute-time drift at handoff.
   const spectral=spectralDrift(seconds);
   chromaA=chromophoreFromAxes(current.axes,current.regime[0],spectral);
   chromaB=cloudBlend>0?chromophoreFromAxes(next.axes,next.regime[0],spectral):chromaA;
   const ch=active.id===current.id?chromaA:chromaB;
   const lightA=studioLightsFromAxes(current.axes,current.regime[0],spectral);
   const lightB=cloudBlend>0?studioLightsFromAxes(next.axes,next.regime[0],spectral):lightA;
   uniforms.uGasBodyA.value.fromArray(chromaA.gasBody);
   uniforms.uGasStreamA.value.fromArray(chromaA.gasStream);
   uniforms.uGasRimA.value.fromArray(chromaA.gasRim);
   uniforms.uSublTintA.value.fromArray(chromaA.sublTint);
   uniforms.uGasBodyB.value.fromArray(chromaB.gasBody);
   uniforms.uGasStreamB.value.fromArray(chromaB.gasStream);
   uniforms.uGasRimB.value.fromArray(chromaB.gasRim);
   uniforms.uSublTintB.value.fromArray(chromaB.sublTint);
   uniforms.uLiquidSigma.value.fromArray(ch.liquidSigma);
   uniforms.uCrystalSigma.value.fromArray(ch.crystalSigma);
   uniforms.uChemSigma.value.fromArray(ch.chemSigma);
   uniforms.uCrystalAccent.value.fromArray(ch.crystalAccent);
   uniforms.uFilmParams.value.fromArray(ch.filmParams);
   const t=cloudBlend;
   for(const [uniform,k] of [[uniforms.uKeyLight,'key'],[uniforms.uRimLight,'rim'],[uniforms.uFillLight,'fill']] as const){
    const a=lightA[k],b=lightB[k];
    uniform.value.set(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t);
   }
   if(chromaA&&chromaB){
    const pureGranular=states.granular>.999&&!!atlas?.ready;
    const grainWeight=Math.min(1,states.granular+sublimation*.25);
    mesh.visible=!pureGranular;
    grains?.update(seconds,grainWeight,chromaA,compact||q===0,x,y,pixelRatio,chromaB,cloudBlend);
   }
   const invBlend=1-cloudBlend;
   for(let i=0;i<6;i++){
    const d=drift[i%4]+i*2.399963229728653;
    const ba=lobeBaseA[i],bb=lobeBaseB[i];
    uniforms.uLobes.value[i].set(
     ba.x*invBlend+bb.x*cloudBlend+.11*Math.sin(d),
     ba.y*invBlend+bb.y*cloudBlend+.08*Math.cos(d+drift[(i+1)%4]),
     ba.z*invBlend+bb.z*cloudBlend+.09*Math.sin(d+drift[(i+2)%4]),
    );
   }
   uniforms.uDrift.value.set(...drift);
   uniforms.uCloudBlend.value=cloudBlend;
   light.set(x,y);
   stateWeights.set(states.cloud,states.liquid,states.crystal,sublimation);
   uniforms.uQuality.value=q;
   const surface=states.liquid+states.crystal;
   const media=surface<=.0001?0:states.cloud<=.0001?1:2;
   const hull=states.crystal<=.0001?0:states.liquid<=.0001?1:2;
   mesh.material=materialAt(media,hull);
  },
  dispose(){
   if(disposed)return;
   disposed=true;root.visible=false;grains?.dispose();root.clear();geometry.dispose();
   for(const material of programs.values())material.dispose();programs.clear();
  },
 };
}
