/** Analytic studio optics for the single-pass matter hero. */
export const HERO_GLASS = /* glsl */ `
float hgFresnel(float ci,float eta){
 ci=clamp(ci,.0001,1.);
 float t2=eta*eta*(1.-ci*ci);
 if(t2>=1.)return 1.;
 float ct=sqrt(max(0.,1.-t2));
 float s=(eta*ci-ct)/(eta*ci+ct),p=(ci-eta*ct)/(ci+eta*ct);
 return .5*(s*s+p*p);
}
bool hgExit(vec3 p,vec3 d,float solidness,float crystalRatio,out float depth){
 float lo=0.,flo=heroSurfaceMacro(p,solidness,crystalRatio);
 depth=.028;
 if(flo>=0.)return false;
 int budget=uQuality==0?7:9;
 for(int j=0;j<9;j++){
  if(j>=budget)break;
  float hi=lo+max(.036+.028*float(j),min(.53,abs(flo)*.70));
  float fhi=heroSurfaceMacro(p+d*hi,solidness,crystalRatio);
  if(fhi>=0.){
   for(int k=0;k<3;k++){
    float m=(lo+hi)*.5,fm=heroSurfaceMacro(p+d*m,solidness,crystalRatio);
    if(fm<0.){lo=m;flo=fm;}else{hi=m;fhi=fm;}
   }
   depth=mix(lo,hi,clamp(-flo/max(1.e-7,fhi-flo),0.,1.));
   return true;
  }
  lo=hi;flo=fhi;
 }
 depth=clamp(lo,.028,2.8);return false;
}
vec3 hgThrough(vec3 d,vec3 exitN,float ior,float lenRay,vec3 sigma){
 float f=hgFresnel(-dot(d,exitN),ior);
 vec3 outD=refract(d,exitN,ior),bounce=reflect(d,exitN);
 vec3 bounced=hgStudio(bounce)*exp(-sigma*(lenRay+.24))*.72;
 if(dot(outD,outD)<1.e-6)return bounced;
 return mix(hgStudio(outD)*exp(-sigma*lenRay),bounced,f);
}
// Index table is a design prescription: rock habits do not guarantee a material.
// Quartz uses the visible ordinary/extraordinary split reported by Ghosh (1999).
vec2 hgCrystalIndex(){
 if(uRegime.z==0)return vec2(1.544,.009);
 if(uRegime.z==1)return vec2(2.05,0.);
 if(uRegime.z==2)return vec2(1.77,0.);
 if(uRegime.z==3)return vec2(1.544,0.);
 return vec2(1.52,.010);
}
float hgChemistry(vec3 p){
 vec3 q=uOrient*p;
 // BZ-inspired kinematic scroll wave, not a reaction-diffusion solve. Integer
 // winding makes the azimuth branch cut invisible, and the core is regularized.
 if(uChem.x<.5){
  float rad=length(q.xz);
  float az=rad>1.e-5?atan(q.z,q.x):0.;
  float arms=1.+floor(clamp(uChem.y,0.,.99999)*3.);
  float v=cos(5.8*rad-3.*uDrift.z+arms*az+mix(1.6,4.2,uChem.z)*q.y);
  return .5+.5*v*smoothstep(.03,.22,rad);
 }
 // Four equal-norm tetrahedral Fourier modes near the instability shell,
 // sharpened to illustrate domains without claiming a phase-field evolution.
 vec3 b=q*mix(4.3,7.2,uChem.y)*.577350269;
 float v=cos(b.x+b.y+b.z+uDrift.x)
        +cos(b.x-b.y-b.z-uDrift.y)
        +cos(-b.x+b.y-b.z+uDrift.z)
        +cos(-b.x-b.y+b.z-uDrift.w);
 return .5+.5*tanh(v*mix(.35,.65,uChem.z));
}
vec3 hgFilm(float ci,float no,vec3 p){
 // Coherent symmetric Airy slab, as a restrained spectral tint on studio
 // reflections only. Wavelengths and coating thickness are both in microns.
 const float nf=1.36;
 float ct=sqrt(max(0.,1.-(1.-ci*ci)/(nf*nf)));
 float refl=clamp(hgFresnel(ci,1./nf),.001,.83);
 float finesse=4.*refl/((1.-refl)*(1.-refl));
 float h=mix(.22,.39,uChem.w)+.018*sin(dot(p,vec3(.9,-.7,.55))+uDrift.w);
 vec3 phase=(6.283185307*nf*h*ct)/vec3(.64,.55,.46);
 vec3 wave=sin(phase);
 vec3 airy=(finesse*wave*wave)/(1.+finesse*wave*wave);
 float graze=(1.-smoothstep(.14,.52,ci))*smoothstep(.006,.085,ci);
 vec3 band=mix(vec3(1.,.67,.27),vec3(.29,.72,1.),airy.b);
 return mix(vec3(1.),band,graze*.16*airy.g*clamp(no-1.,0.,1.));
}
float hgCleavage(vec3 p){
 vec3 q=uOrient*p;
 // Three broad persistent internal lamellae; avoid subpixel repeated bands.
 float a=abs(dot(q,vec3(.786,.619,0.))-.23);
 float b=abs(dot(q,vec3(-.393,.619,.681))+.16);
 float c=abs(dot(q,vec3(-.393,.619,-.681))-.06);
 return 1.-smoothstep(.014,.056,min(a,min(b,c)));
}
vec3 hgAiry(float ci,float thicknessNm){
 // Air / nondispersive soap / air. Unpolarized, wavelength-specific
 // multi-bounce power reflectance for one physical slab (not its air cavity).
 const float nf=1.35;
 ci=clamp(ci,.001,1.);
 float ct=sqrt(max(0.,1.-(1.-ci*ci)/(nf*nf)));
 float rs=(ci-nf*ct)/(ci+nf*ct);
 float rp=(nf*ci-ct)/(nf*ci+ct);
 float rs2=min(.998,rs*rs),rp2=min(.998,rp*rp);
 float fs=4.*rs2/((1.-rs2)*(1.-rs2));
 float fp=4.*rp2/((1.-rp2)*(1.-rp2));
 vec3 phi=(6.28318530718*nf*thicknessNm*ct)/vec3(645.,541.,457.);
 vec3 q=sin(phi);q*=q;
 return .5*(fs*q/(1.+fs*q)+fp*q/(1.+fp*q));
}
float hgFilmThickness(vec3 p){
 vec3 q=uOrient*p;
 #if HERO_ATLAS == 1
  float m=texture(uVolumeNoise3D,q*.46+sin(uDrift.xyz*vec3(4.,5.,6.))*.09).b;
 #else
  float m=heroCoarse(q*1.28);
 #endif
 float sweep=.5+.5*sin(7.2*q.x+4.3*q.z+6.*uDrift.w+2.5*m);
 return mix(260.,880.,clamp(.52*m+.48*sweep,0.,1.));
}
vec3 hgSpectral(float ci,float thicknessNm){
 vec3 R=hgAiry(ci,thicknessNm);
 #if HERO_ATLAS == 1
  // Atlas RGB carries the integrated display tint. Keep the analytically
  // bounded Airy energy and gently resolve the three-band metamer.
  vec3 tint=texture(uThinFilmLUT,vec2(clamp(ci,0.,1.),(thicknessNm-100.)/1300.)).rgb;
  float mean=max(.08,dot(tint,vec3(.2126,.7152,.0722)));
  R=min(vec3(.995),R*mix(vec3(1.),tint/mean,.20));
 #endif
 return R;
}
vec3 hgFilmStudio(vec3 r){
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
