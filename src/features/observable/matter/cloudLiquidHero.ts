import { BackSide, BoxGeometry, Group, Mesh, Scene, ShaderMaterial, Euler, Matrix3, Matrix4, Vector2, Vector3, Vector4, type Camera, type WebGLRenderer } from 'three';
import {createMatterGrains} from './matterGrains';
import type {MatterAtlas} from './matterAtlas';
import type {HeroStates} from './homeMatter';
import type {MatterGenomeFrame} from './matterGenome';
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
uniform vec4 uDrift,uMorph,uCrystal,uChem,uGasA,uGasB;
uniform ivec3 uRegime;
uniform ivec2 uGasModes,uPresets;
uniform float uFrame;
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
 // A broader envelope with coupled shears, not a screen-space scale. Y
 // pulls the plume up while the counterflow opens a second filament.
 vec3 q=(p-vec3(.075,.10,0.))*vec3(.79,.77,.86);
 q.z-=.15*sin(3.2*q.y-3.0*uDrift.x);
 q.x-=.19*sin(3.9*q.y+2.1*q.z+4.0*uDrift.y);
 q.y-=.105*sin(4.3*q.z-2.5*q.x+4.0*uDrift.z);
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
vec3 heroCldWarp(vec3 p){
 float t=3.*uDrift.x;
 vec3 v=cos(vec3(1.23*p.y+.81*p.z+t,1.16*p.z+.70*p.x-uDrift.y,1.30*p.x+.78*p.y+uDrift.z+.71));
 vec3 curl=vec3(.78*v.z-1.16*v.y,.81*v.x-1.30*v.z,.70*v.y-1.23*v.x);
 vec3 q=p+.19*curl+.070*vec3(cos(t),sin(t),sin(3.*uDrift.w));
 float swirl=5.2*q.y-4.8*q.z+3.*uDrift.z;
 return q+.090*vec3(cos(swirl),sin(4.9*q.x+2.5*q.z-3.*uDrift.y),sin(swirl));
}
float heroCoarse(vec3 p){
 float t=uDrift.x;
 return .5+.28*sin(dot(p,vec3(2.7,1.48,-1.97))+t)*cos(dot(p,vec3(-.74,2.66,1.48))-uDrift.y)
          +.18*sin(dot(p,vec3(5.3,-3.3,3.1))+t+.6);
}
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
vec4 heroTextureDetail(vec3 p){
 #if HERO_ATLAS
  vec3 drift=sin(uDrift.xyz+vec3(.3,1.1,2.6))*.092;
  vec4 c1=texture(uCurl3D,p*.28+drift);
  vec3 p1=p-(2.*c1.rgb-1.)*.48;
  vec4 c2=texture(uCurl3D,p1*.68-drift.yzx*.8);
  vec3 silk=p1-(2.*c2.rgb-1.)*.20;
  vec4 a=texture(uVolumeNoise3D,silk*.42+drift);
  vec4 b=texture(uVolumeNoise3D,silk*1.05+drift.yzx);
  float lace=smoothstep(.51,.94,b.b)*smoothstep(.12,.48,b.g);
  return vec4(mix(a.r,b.r,.22),lace,b.a,(c1.a*c2.a)*.81+.19*b.b);
 #else
  // Cheap analytic witness when no complete atlas is available.
  vec3 q=heroCldWarp(p);
  float r=.50+.21*sin(4.6*q.x+2.9*q.z)*sin(5.1*q.y-3.7*q.z);
  float y=.50+.28*sin(8.1*q.y-5.2*q.z+sin(5.2*q.x))*cos(3.1*q.x-2.8*q.z);
  return vec4(r,smoothstep(.52,.86,y),.45+.18*sin(7.*q.z-3.2*q.x),r*y);
 #endif
}
float heroDensity(vec3 p,float coarse,float d,vec4 noise){
 if(d>.30)return 0.;
 float vapor=1.-uStates.x;
 float edgeMask=smoothstep(-.32,-.04,d);
 float f=mix(.53+.095*(coarse-.5),noise.r,edgeMask);
 float erosion=(f-.40)*mix(.87,.55,vapor)+.13*(coarse-.5);
 float shell=smoothstep(-.015,.24,-d+erosion);
 float bulk=smoothstep(.06,.47,-d+.065*(coarse-.50));
 float strands=noise.y*exp(-20.*abs(d+.02))*.72;
 float soft=1.-smoothstep(-.04,.17,heroRegimeCage(p));
 float rho=4.65*max(shell*(.53+.70*f),bulk*.92);
 return (rho+strands*1.8)*soft;
}
float heroShadowDensity(vec3 p){
 if(heroRegimeCage(p)>.17)return 0.;
 vec3 q=heroGasDomain(p);
 float d=uCloudBlend>=1.?heroRegimeGasShadow(uGasOrientB*q,uGasModes.y,uGasB,uDrift,uLobes)
  :heroRegimeGasShadow(uGasOrientA*q,uGasModes.x,uGasA,uDrift,uLobes);
 if(uCloudBlend>0.&&uCloudBlend<1.)d=mix(d,heroRegimeGasShadow(uGasOrientB*q,uGasModes.y,uGasB,uDrift,uLobes),uCloudBlend);
 float coarse=heroCoarse(p);
 float vapor=uStates.x>=.9999?1.:(1.-smoothstep(.35,.92,heroLocalPhase(p,coarse)));
 return smoothstep(-.065,.43,-d+.17*(coarse-.5))*(2.15+.68*coarse)*vapor;
}
float heroCldHG(float c,float g){
 float k=max(.04,1.+g*g-2.*g*c);
 return (1.-g*g)/(k*sqrt(k));
}
float heroSunDepth(vec3 p,vec3 key){
 float tau=0.;
 #if HERO_ATLAS
  const float taps[6]=float[6](.06,.14,.28,.55,.95,1.50);
  const float widths[6]=float[6](.10,.11,.205,.335,.475,.55);
  vec3 drift=sin(uDrift.xyz+vec3(.3,1.1,2.6))*.092;
  for(int j=0;j<6;j++){
   float lod=float(j)*.55;
   vec3 q=p+key*taps[j];
   vec4 n=textureLod(uVolumeNoise3D,q*.42+drift,lod);
   float details=mix(.55,1.05,smoothstep(.13,.48,n.r));
   tau+=heroShadowDensity(q)*widths[j]*details*(1.+.32*smoothstep(.55,.9,n.a));
  }
 #else
  for(int j=0;j<3;j++)tau+=heroShadowDensity(p+key*((float(j)+.60)*.43))*.43;
 #endif
 return tau;
}
void heroDye(int mode,vec4 g,out vec3 body,out vec3 stream){
 // Curated scene-linear colors. Families are selected independently
 // from geometric cloud habits; amber never carries the retired teal stripe.
 if(mode==0){body=vec3(.95,.04,.11);stream=vec3(.01,.62,1.05);}
 else if(mode==1){body=vec3(.13,.15,.20);stream=vec3(.11,.40,.79);}
 else if(mode==2){body=mix(vec3(.61,.40,.83),vec3(.76,.60,.89),g.y);stream=vec3(.14,.37,.64);}
 else if(mode==3){body=vec3(.98,.42,.03);stream=vec3(.17,.14,.12);}
 else{body=vec3(.34,.04,.92);stream=vec3(.92,.08,.58);}
}
vec3 heroScatter(vec3 p,float density,float wave,float tau,float phase,vec3 body,vec3 stream,vec4 detail){
 float beer=exp(-tau),powder=1.-exp(-2.2*tau);
 float t0=beer*mix(1.,1.85*powder,.60);
 float t1=.50*exp(-.50*tau),t2=.25*exp(-.25*tau);
 vec3 q=heroCldWarp(p);
 float ribbons=sin(3.1*q.y+2.5*q.z+2.*uDrift.y);
 float seam=q.x+.32*ribbons+.15*sin(7.*q.y-4.*q.z+5.*uDrift.w);
 float filaments=detail.y;
 float split=smoothstep(-.14,.30,seam+.85*(detail.w-.39)+.56*(filaments-.25)+.50*(detail.x-.35));
 float dust=smoothstep(.57,.84,detail.z)*smoothstep(.12,.52,density);
 vec3 pigment=mix(body,stream,split);
 float bright=smoothstep(.42,1.,beer);
 vec3 rim=mix(pigment,vec3(.92,.77,.68),.065+.10*bright);
 float above=smoothstep(-.85,1.04,p.y);
 float directional=.31+.69*min(phase,2.4);
 float edge=1.-smoothstep(.54,2.65,density);
 float orbital=sign(wave)*smoothstep(.002,.058,abs(wave));
 vec3 orbitalTint=orbital<0.?vec3(.85,.32,.068):vec3(.055,.48,.92);
 pigment=mix(pigment,orbitalTint,abs(orbital));
 rim=mix(rim,mix(orbitalTint,vec3(.82,.90,.96),.27),abs(orbital));
 vec3 sublimating=vec3(.40,.67,.98)*edge*uStates.w*.14*t0*min(phase,2.);
 float folds=.73+.27*sin(9.1*q.y-4.9*q.z+.9*sin(4.2*q.x)+4.*uDrift.z);
 float veil=mix(1.,folds,.25+.27*edge)*(1.-.44*dust);
 float ceiling=smoothstep(-.95,.88,p.y+.27*p.x);
 return pigment*(.050+.27*t1+.19*t2)*(.66+.34*above)
       +rim*(1.05*t0*directional+(.14+.27*edge)*t1)*(.63+.37*ceiling)*veil+sublimating
       +rim*(.14+.17*edge)*filaments*powder;
}

float hgPanel(vec3 d,vec3 a,vec2 size){
 vec3 right=normalize(cross(vec3(0.,1.,0.),a)),up=cross(a,right);
 float f=dot(d,a);
 vec2 x=abs(vec2(dot(d,right),dot(d,up)))/(size*max(.05,f));
 return step(.001,f)*(1.-smoothstep(.77,1.12,max(x.x,x.y)));
}
vec3 hgStudio(vec3 d){
 vec2 s=clamp(uLightShift,vec2(-1.),vec2(1.));
 vec3 key=normalize(vec3(-.48+.13*s.x,.62+.10*s.y,.62));
 vec3 rim=normalize(vec3(.53+.10*s.x,.38+.10*s.y,-.72));
 vec3 fill=normalize(vec3(.71+.08*s.x,-.19+.10*s.y,.58));
 vec3 sky=mix(vec3(.004,.008,.015),vec3(.020,.040,.066),smoothstep(-.50,.58,d.y));
 sky+=vec3(.093,.164,.225)*pow(max(0.,dot(d,key)),4.);
 return sky+vec3(8.4,7.8,7.0)*hgPanel(d,key,vec2(.58,.095))
           +vec3(7.3,5.9,4.1)*hgPanel(d,rim,vec2(.069,.55))
           +vec3(1.45,4.60,7.4)*hgPanel(d,fill,vec2(.074,.53));
}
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
 float phaseHG=mix(heroCldHG(sunCos,.72),heroCldHG(sunCos,-.25),.30);
 vec3 body=vec3(0.),stream=vec3(0.);
 if(hasCloud){
  heroDye(uPresets.x,uGasA,body,stream);
  if(uCloudBlend>0.){
   vec3 a,b;heroDye(uPresets.y,uGasB,a,b);
   body=mix(body,a,uCloudBlend);stream=mix(stream,b,uCloudBlend);
  }
 }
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
     // Separate sign (hue only) from the squared amplitude (extinction).
     // Normalize display exposure, not the quantum mechanical units.
     float probability=wave2/max(.001,weight);
     float envelope=1.-smoothstep(-.04,.17,dBound);
     rho=mix(rho,min(3.25,7.0*probability)*envelope,weight);
    }
    rho*=vapor;
    if(rho>.019){
     alphaVapor=1.-exp(-rho*nextStep);
     // Share the smooth shadow envelope only across nearby samples of this
     // same view ray; feature erosion and absorption still update per sample.
     if(t-shadowT>=max(.11,baseStep*1.95)){sunDepth=heroSunDepth(p,sunDir);shadowT=t;}
     scatter=heroScatter(p,rho,wave,sunDepth,phaseHG,body,stream,detail);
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
  uRegime:{value:new Vector3()},uOrient:{value:new Matrix3()},
  uGasA:{value:new Vector4()},uGasB:{value:new Vector4()},uGasModes:{value:new Vector2()},uPresets:{value:new Vector2()},
  uVolumeNoise3D:{value:atlas?.volumeNoise3D??null},uCurl3D:{value:atlas?.curl3D??null},uThinFilmLUT:{value:atlas?.thinFilmLUT??null},uFrame:{value:0},
  uGasOrientA:{value:new Matrix3()},uGasOrientB:{value:new Matrix3()},
  uLobes:{value:Array.from({length:6},()=>new Vector3())},uCloudBlend:{value:0}};
 function orient(out:Matrix3,axes:readonly number[]){
  euler.set((axes[12]-.5)*.56,(axes[13]-.5)*.8,(axes[14]-.5)*.65+(axes[15]-.5)*.18);
  out.setFromMatrix4(rotation.makeRotationFromEuler(euler));
 }
 let activeId='',cloudPair='';
 const programs=new Map<number,ShaderMaterial>();
 function materialAt(media:number,hull:number){
  const baked=atlas?.ready?1:0;
  const key=9*baked+3*media+hull;
  let material=programs.get(key);
  if(!material){
   material=new ShaderMaterial({
    vertexShader,fragmentShader,defines:{HERO_MEDIA:media,HERO_HULL:hull,HERO_ATLAS:baked},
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
   tempScene.clear();
  },
  update(frame:MatterGenomeFrame,states:HeroStates,q:0|1,x=0,y=0,sublimation=0,seconds=0,compact=false,pixelRatio=1){
   if(disposed)return;
   root.visible=true;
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
   grains?.update(seconds,[states.cloud,states.liquid,states.crystal,sublimation],current.preset,compact,x,y,pixelRatio,next.preset,cloudBlend);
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
   if(cloudPair!==pair){
    cloudPair=pair;
    uniforms.uGasA.value.fromArray(current.axes);
    uniforms.uGasB.value.fromArray(next.axes);
    uniforms.uGasModes.value.set(current.regime[0],next.regime[0]);
    uniforms.uPresets.value.set(current.preset,next.preset);
    orient(uniforms.uGasOrientA.value,current.axes);
    orient(uniforms.uGasOrientB.value,next.axes);
   }
   for(let i=0;i<6;i++){
    const d=drift[i%4]+i*2.399963229728653;
    uniforms.uLobes.value[i].set(.11*Math.sin(d),.08*Math.cos(d+drift[(i+1)%4]),.09*Math.sin(d+drift[(i+2)%4]));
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
