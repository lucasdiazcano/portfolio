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
 return hgStudio(r)+vec3(.10,.12,.16)+vec3(.62,.53,.40)*soft;
}
vec3 hgSoap(vec3 p,vec3 n,vec3 ray,float ci,float solidness,float ratio,bool singleWall,out float coverage){
 vec3 R1=hgSpectral(ci,hgFilmThickness(p));
 vec3 T1=(1.-R1)*.94;
 vec3 lit=hgFilmStudio(reflect(ray,n));
 // Broad fill just above black: at normal incidence the membrane can
 // almost disappear rather than filling the cavity with opaque blue.
 vec3 outLight=R1*(lit+vec3(.022,.026,.035));
 float throughDepth;
 vec3 frontInterior=p+ray*.009;
 vec3 T=T1;
 if(!singleWall&&hgExit(frontInterior,ray,solidness,ratio,throughDepth)){
  vec3 rear=frontInterior+ray*throughDepth;
  vec3 exitN=heroExitNormal(rear,solidness,ratio);
  if(dot(exitN,ray)>0.)exitN=-exitN;
  vec3 R2=hgSpectral(clamp(-dot(exitN,ray),0.,1.),hgFilmThickness(rear));
  outLight+=T1*R2*(hgFilmStudio(reflect(ray,exitN))+vec3(.022,.026,.035));
  T=T1*(1.-R2)*.94;
 }
 coverage=clamp(1.-dot(T,vec3(.2126,.7152,.0722)),.0001,1.);
 return outLight/coverage;
}
vec3 hgObsidian(vec3 p,vec3 n,vec3 ray,float ci){
 vec3 F0=vec3(.90,.94,.99);
 float falloff=pow(1.-ci,4.);
 vec3 coat=F0+(1.-F0)*falloff;
 vec3 r=reflect(ray,n);
 float tilt=smoothstep(-.64,.78,n.y);
 vec3 obsidian=vec3(.012,.015,.022)*(.50+.50*tilt);
 vec3 prism=mix(vec3(1.),.50+1.2*hgSpectral(ci,hgFilmThickness(p)),.24*falloff);
 vec3 studio=hgStudio(r);
 float luminance=dot(studio,vec3(.2126,.7152,.0722));
 vec3 chrome=mix(vec3(luminance),studio,.20+.30*falloff);
 return obsidian+chrome*coat*prism+pow(1.-ci,6.)*vec3(.045,.18,.44);
}
vec3 heroGlass(vec3 p,vec3 n,vec3 ray,float solidness,float crystalRatio,out float coverage){
 float cry=heroLocalCrystal(p,crystalRatio);
 coverage=1.;
 if(dot(n,ray)>0.)n=-n;
 float ci=clamp(-dot(n,ray),0.,1.);
 #if HERO_HULL != 1
  // The locally freezing wall extinguishes the fluid treatment gradually.
  // Do not send rays through opaque magnetic liquid before this blend.
  float mineral=smoothstep(.018,.29,cry);
  float fluidCoverage=1.;
  vec3 fluid=vec3(0.);
  bool special=(uRegime.y==0||uRegime.y==2)&&mineral<.9999;
  if(special){
   fluid=uRegime.y==0?hgObsidian(p,n,ray,ci):hgSoap(p,n,ray,ci,solidness,crystalRatio,mineral>.0001,fluidCoverage);
   if(mineral<=.0001){coverage=fluidCoverage;return fluid;}
  }
 #endif
 float liquidIor=uRegime.y==0?1.60:1.333;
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
 // Positive spectral coefficients; long chords absorb more, independent of
 // display tone mapping. Keep the red/blue separation inside editorial colors.
 vec3 chemical=mix(vec3(.61,.46,.71),vec3(1.44,.32,.12),pigment);
 vec3 liquidSigma=uRegime.y==0?vec3(2.20,1.16,.62):vec3(.96,.34,.12);
 // Composition changes with the genome, not from frame to frame.
 if(uRegime.y==1)liquidSigma*=vec3(.73,.69,1.30);
 if(uRegime.y==2)liquidSigma*=vec3(.51,1.42,.84);
 if(uRegime.y==3)liquidSigma*=vec3(.42,.89,1.92);
 if(uRegime.y==4)liquidSigma*=vec3(.45,1.50,.73);
 vec3 crystalSigma=vec3(.92,.40,.16);
 if(uRegime.z==2)crystalSigma=vec3(.49,.82,.23);
 if(uRegime.z==3)crystalSigma=vec3(.36,.56,.78);
 if(uRegime.z==4)crystalSigma=vec3(.79,.41,.69);
 vec3 sigma=mix(liquidSigma,crystalSigma,cry)*mix(vec3(1.),chemical,.46),transmitted;
 vec3 interior=vec3(0.);
 if(hit){
  vec3 exitN=heroExitNormal(start+gIn*chord,solidness,crystalRatio);
  if(dot(gIn,exitN)>0.)exitN=-exitN;
  transmitted=hgThrough(gIn,exitN,iors.g,chord,sigma);
  interior=vec3(.78,.92,1.)*pow(max(0.,dot(-exitN,key)),7.)*exp(-sigma*chord*.55)*(.16+.38*cry);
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
 // The lamellae represent a morphological instability, not a heat solver.
 vec3 ice=uOrient*p;
 vec2 v=vec2(ice.x*.86+ice.z*.50,ice.y)*4.5;
 float arm=max(0.,1.-abs(sin(v.x+v.y))*.94);
 float branch=max(0.,1.-abs(sin(v.x-v.y*1.73))*.96);
 float needles=smoothstep(.62,.99,arm)*(.42+.58*smoothstep(.39,.97,branch));
 vec3 freeze=vec3(.84,.93,1.)*frost*(.12+.45*f)*(.42+.45*needles+.13*heroCoarse(p*3.));
 // Broad, cool studio transmission keeps the largest facets readable without
 // flattening their dark blue planes or baking light into a separate layer.
 float glaze=pow(max(0.,dot(n,normalize(vec3(.19,.42,.89)))),1.7);
 vec3 glacial=vec3(.064,.145,.219)*cry*(.28+.72*glaze)*exp(-sigma*min(chord,2.2)*.48);
 vec3 star=pow(max(0.,dot(r,rim)),48.)*vec3(2.4,1.9,1.25)*cry*.45;
 float cleavage=hgCleavage(midP)*cry*(hit?1.:0.);
 vec3 cleavageLight=vec3(.25,.47,.62)*cleavage*(.15+.85*pow(max(0.,dot(r,key)),12.))*exp(-sigma*chord*.65);
 // Narrow highlights move with the local normals. Remove the artificial
 // interior glow from the water branch without changing the crystal branch.
 vec3 specular=hgStudio(r);
 vec3 strip=vec3(.82,1.42,1.78)*hgPanel(r,normalize(vec3(.28,.67,.69)),vec2(.082,.40));
 if(uRegime.y==2||uRegime.y==4){
  // Interference along the transparent ribbon, using wavelength-specific
  // phase differences in a varying film, never a rainbow overlay.
  float thickness=.29+.11*sin(dot(uOrient*p,vec3(3.7,-2.1,1.5))+6.*uDrift.w);
  float phase=8.545*thickness*sqrt(max(.005,1.-(1.-ci*ci)/1.8496));
  vec3 fringe=.5-.5*cos(2.*phase/vec3(.65,.53,.447));
  float rim=(1.-smoothstep(.19,.67,ci))*smoothstep(.015,.105,ci);
  specular=mix(specular,specular*(.40+1.45*fringe),rim*(1.-cry)*.72);
  strip*=.40+.92*fringe;
 }
 specular+=(1.-cry)*strip;
 vec3 color=(1.-f)*transmitted+f*specular*hgFilm(ci,ior,p)+interior*mix(.39,1.,cry)+freeze+glacial+star+cleavageLight;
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
  + OPTICS_STUDIO_FILM
  + OPTICS_CLEAVAGE
  + OPTICS_THIN_FILM
  + HERO_SURFACE_SHADING;
