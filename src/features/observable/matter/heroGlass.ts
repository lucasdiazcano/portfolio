import { OPTICS_FRESNEL } from './optics/core/fresnel.glsl';
import { OPTICS_SURFACE_TRACE } from './optics/transport/surfaceTrace.glsl';
import { OPTICS_INTERNAL_BOUNCE } from './optics/transport/internalBounce.glsl';
import { OPTICS_CRYSTAL_INDEX } from './optics/materials/birefringence.glsl';
import { OPTICS_CHEMISTRY, OPTICS_CLEAVAGE } from './optics/materials/materialPatterns.glsl';
import { OPTICS_STUDIO_FILM } from './optics/materials/studioFilm.glsl';
import { OPTICS_THIN_FILM } from './optics/materials/thinFilm.glsl';

/** Material-specific composition for the Observatory hero. The physical
 * primitives are emitted with this adapter into the same shader program.
 */
const HERO_SURFACE_SHADING = /* glsl */ `vec3 hgFilmStudio(vec3 r){
 // A broad upper strip and restrained cool fill light the two film
 // reflections, not their transparent cavity. Light strength is multiplied
 // by spectral reflectance; the transmitted background remains visible.
 vec3 softBox=normalize(vec3(.19,.64,.75));
 float soft=pow(max(0.,dot(r,softBox)),3.);
 return hgStudio(r)+hgLightTint(uFillLight)*.12+hgLightTint(uKeyLight)*.54*soft;
}
vec3 hgSoap(vec3 p,vec3 n,vec3 ray,float ci,float solidness,float ratio,bool singleWall,out float coverage){
 vec3 R1=hgSpectral(ci,hgFilmThickness(p));
 vec3 T1=(1.-R1)*.94;
 vec3 lit=hgFilmStudio(reflect(ray,n));
 // Broad fill just above black: at normal incidence the membrane can
 // almost disappear rather than filling the cavity with opaque blue.
 vec3 outLight=R1*(lit+hgLightTint(uFillLight)*.026);
 float throughDepth;
 vec3 frontInterior=p+ray*.009;
 vec3 T=T1;
 if(!singleWall&&hgExit(frontInterior,ray,solidness,ratio,throughDepth)){
  vec3 rear=frontInterior+ray*throughDepth;
  vec3 exitN=heroExitNormal(rear,solidness,ratio);
  if(dot(exitN,ray)>0.)exitN=-exitN;
  vec3 R2=hgSpectral(clamp(-dot(exitN,ray),0.,1.),hgFilmThickness(rear));
  outLight+=T1*R2*(hgFilmStudio(reflect(ray,exitN))+hgLightTint(uFillLight)*.026);
  T=T1*(1.-R2)*.94;
 }
 coverage=clamp(1.-dot(T,vec3(.2126,.7152,.0722)),.0001,1.);
 return outLight/coverage;
}
vec3 heroGlass(vec3 p,vec3 n,vec3 ray,float solidness,float crystalRatio,out float coverage){
 float cry=heroLocalCrystal(p,crystalRatio);
 coverage=1.;
 if(dot(n,ray)>0.)n=-n;
 float ci=clamp(-dot(n,ray),0.,1.);
 #if HERO_HULL != 1
  // Soap thin-film shell (mode 2) transitions smoothly into solid crystal.
  float mineral=smoothstep(.018,.29,cry);
  float fluidCoverage=1.;
  vec3 fluid=vec3(0.);
  bool special=(uRegime.y==2)&&mineral<.9999;
  if(special){
   fluid=hgSoap(p,n,ray,ci,solidness,crystalRatio,mineral>.0001,fluidCoverage);
   if(mineral<=.0001){coverage=fluidCoverage;return fluid;}
  }
 #endif
 float liquidIor=mix(1.333,1.385,uChem.z);
 vec2 crystalIndex=hgCrystalIndex();
 float ior=mix(liquidIor,crystalIndex.x,cry);
 vec3 iors=vec3(ior)+mix(vec3(-.007,0.,.013),vec3(-.028,0.,.028),cry);
 vec3 key=normalize(vec3(-.48+.13*uLightShift.x,.62+.10*uLightShift.y,.62));
 vec3 rim=normalize(vec3(.53+.10*uLightShift.x,.38+.10*uLightShift.y,-.72));
 vec3 r=reflect(ray,n);
 float f=hgFresnel(ci,1./ior);
 vec3 gIn=refract(ray,n,1./ior),start=p-n*.008+gIn*.002;
 float chord;
 bool hit=hgExit(start,gIn,solidness,crystalRatio,chord);
 vec3 midP=start+gIn*(chord*.5);
 float pigment=hgChemistry(midP);
 // Continuous Beer-Lambert absorption derived from the cycle's shared ChromophoreSeed:
 // dilute in natural zero-G liquid, concentrated in mineral crystal, with natural
 // bi-colored internal zoning (uChemSigma) along the chemical field.
 vec3 baseSigma=mix(uLiquidSigma,uCrystalSigma,cry);
 vec3 sigma=mix(baseSigma,uChemSigma,pigment*.48),transmitted;
 vec3 interior=vec3(0.);
 if(hit){
  vec3 exitN=heroExitNormal(start+gIn*chord,solidness,crystalRatio);
  if(dot(gIn,exitN)>0.)exitN=-exitN;
  transmitted=hgThrough(gIn,exitN,iors.g,chord,sigma);
  interior=uCrystalAccent*pow(max(0.,dot(-exitN,key)),mix(4.2,7.,cry))*exp(-sigma*chord*.45)*(.34+.26*cry);
  if(uQuality!=0){
   vec3 redT=hgThrough(refract(ray,n,1./iors.r),exitN,iors.r,chord,sigma);
   vec3 blueT=hgThrough(refract(ray,n,1./iors.b),exitN,iors.b,chord,sigma);
   transmitted=mix(transmitted,vec3(redT.r,transmitted.g,blueT.b),mix(.60,.82,cry));
   if(cry>1.e-4&&abs(crystalIndex.y)>1.e-5){
    float axis=clamp((uOrient*gIn).y,-1.,1.);
    float extraordinary=ior+cry*crystalIndex.y*(1.-axis*axis);
    // A second optical evaluation at the ordinary exit, not a second trace.
    vec3 ex=hgThrough(refract(ray,n,1./extraordinary),exitN,extraordinary,chord,sigma);
    transmitted=mix(transmitted,ex,.25*cry);
   }
  }
 }else transmitted=hgStudio(gIn)*exp(-sigma*chord)*.72;
 float frost=4.*cry*(1.-cry)*smoothstep(.23,.48,cry)*(1.-smoothstep(.55,.77,cry));
 // Anisotropic frost needles confined to the transient crystallization band.
 vec3 ice=uOrient*p;
 vec2 v=vec2(ice.x*.86+ice.z*.50,ice.y)*4.5;
 float arm=max(0.,1.-abs(sin(v.x+v.y))*.94);
 float branch=max(0.,1.-abs(sin(v.x-v.y*1.73))*.96);
 float needles=smoothstep(.62,.99,arm)*(.42+.58*smoothstep(.39,.97,branch));
 vec3 freeze=mix(hgLightTint(uKeyLight)*.92,uCrystalAccent,.35)*frost*(.12+.45*f)*(.42+.45*needles+.13*heroCoarse(p*3.));
 // Broad studio transmission keeps both liquid volumes and crystal facets legible in their own chromophore hue.
 float glaze=pow(max(0.,dot(n,normalize(vec3(.19,.42,.89)))),1.6);
 vec3 liquidGlow=uCrystalAccent*.26*(1.-cry)*(.24+.76*glaze)*exp(-sigma*min(chord,2.0)*.38);
 vec3 glacial=uCrystalAccent*.24*cry*(.28+.72*glaze)*exp(-sigma*min(chord,2.2)*.48)+liquidGlow;
 vec3 star=pow(max(0.,dot(r,rim)),48.)*mix(hgLightTint(uRimLight)*1.95,uCrystalAccent*2.4,.35)*cry*.45;
 float cleavage=hgCleavage(midP)*cry*(hit?1.:0.);
 vec3 cleavageLight=uCrystalAccent*.58*cleavage*(.15+.85*pow(max(0.,dot(r,key)),12.))*exp(-sigma*chord*.65);
 vec3 specular=hgStudio(r);
 vec3 strip=mix(hgLightTint(uFillLight)*1.25,uCrystalAccent*1.65,.42)*hgPanel(r,normalize(vec3(.28,.67,.69)),vec2(.082,.40));
 if(uRegime.y==2||uRegime.y==4){
  // Interference along the transparent ribbon, using wavelength-specific
  // phase differences in a varying film, never a rainbow overlay.
  float nf=clamp(uFilmParams.z,1.31,1.52);
  float thickness=.001*mix(uFilmParams.x,uFilmParams.y,.5+.5*sin(dot(uOrient*p,vec3(3.7,-2.1,1.5))+6.*uDrift.w));
  float phase=6.283185307*nf*thickness*sqrt(max(.005,1.-(1.-ci*ci)/(nf*nf)));
  vec3 fringe=.5-.5*cos(2.*phase/vec3(.65,.53,.447));
  float rim=(1.-smoothstep(.19,.67,ci))*smoothstep(.015,.105,ci);
  specular=mix(specular,specular*(.40+1.45*fringe),rim*(1.-cry)*.72);
  strip*=.40+.92*fringe;
 }
 specular+=(1.-cry)*strip;
 vec3 color=(1.-f)*transmitted+f*specular*hgFilm(ci,ior,p)+interior*mix(.68,1.,cry)+freeze+glacial+star+cleavageLight;
 #if HERO_HULL != 1
  if(special){
   coverage=mix(fluidCoverage,1.,mineral);
   return mix(fluid*fluidCoverage,color,mineral)/max(.0001,coverage);
  }
 #endif
 return color;
}
`;

export const HERO_GLASS = OPTICS_FRESNEL
  + OPTICS_SURFACE_TRACE
  + OPTICS_INTERNAL_BOUNCE
  + OPTICS_CRYSTAL_INDEX
  + OPTICS_CHEMISTRY
  + OPTICS_CLEAVAGE
  + OPTICS_THIN_FILM
  + OPTICS_STUDIO_FILM
  + HERO_SURFACE_SHADING;
