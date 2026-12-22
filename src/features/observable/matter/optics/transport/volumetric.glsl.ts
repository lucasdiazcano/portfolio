/** Asset-local GLSL composed into the existing WebGL material. */
export const HERO_VOLUME_TRANSPORT= /* glsl */ `vec4 heroTextureDetail(vec3 p){
 #if HERO_ATLAS
  vec3 drift=sin(uDrift.xyz+vec3(.3,1.1,2.6))*.085;
  // Gentle divergence-free curl keeps Worley cauliflower lobes plump & convex.
  vec4 c1=texture(uCurl3D,p*.26+drift);
  vec3 pBillow=p-(2.*c1.rgb-1.)*.13;
  vec4 a=texture(uVolumeNoise3D,pBillow*.50+drift);
  vec4 b=texture(uVolumeNoise3D,pBillow*1.12-drift.yzx*.65);
  float macroShape=mix(a.r,b.r,.26);
  float puffs=clamp(a.g*.68+b.g*.32,0.,1.);
  float cauliflower=mix(macroShape,puffs,.38);
  // Wispy silk filaments reserved for the outer translucent skirt.
  float lace=smoothstep(.46,.92,b.b)*smoothstep(.10,.46,b.g);
  return vec4(cauliflower,lace,b.a,puffs);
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
 float billow=mix(float(uGasModes.x==0),float(uGasModes.y==0),uCloudBlend);
 // Deep Worley-Perlin cauliflower sculpting at the silhouette; dense core inside.
 float f=mix(.52+.14*(coarse-.5),noise.x,smoothstep(-.34,.04,d));
 float puff=noise.w;
 float erosion=(f-.44)*mix(mix(.76,.56,vapor),.62,billow)
              +(puff-.48)*mix(.18,.26,billow)
              +.08*(coarse-.5)+.05*billow;
 float shell=smoothstep(-.02,mix(.145,.095,billow),-d+erosion);
 float bulk=smoothstep(.14,.46,-d+.14*(puff-.48));
 // Translucent wisps trailing outside the puffy cauliflower boundary.
 float skirt=exp(-9.5*abs(d-.035))*(1.-.72*shell);
 float strands=noise.y*skirt*.42;
 float soft=1.-smoothstep(-.05,.17,heroRegimeCage(p));
 soft*=1.-smoothstep(.19,.30,d);
 float rho=mix(7.6,10.2,billow)*max(shell*(.68+.54*puff),bulk*.96);
 return (rho+strands)*soft;
}
float heroShadowDensity(vec3 p){
 if(heroRegimeCage(p)>.17)return 0.;
 vec3 q=heroGasDomain(p);
 float d=uCloudBlend>=1.?heroRegimeGasShadow(uGasOrientB*q,uGasModes.y,uGasB,uDrift,uLobes)
  :heroRegimeGasShadow(uGasOrientA*q,uGasModes.x,uGasA,uDrift,uLobes);
 if(uCloudBlend>0.&&uCloudBlend<1.)d=mix(d,heroRegimeGasShadow(uGasOrientB*q,uGasModes.y,uGasB,uDrift,uLobes),uCloudBlend);
 float coarse=heroCoarse(p);
 float vapor=uStates.x>=.9999?1.:(1.-smoothstep(.35,.92,heroLocalPhase(p,coarse)));
 return smoothstep(-.07,.38,-d+.14*(coarse-.5))*(3.35+.85*coarse)*vapor;
}
float heroCldHG(float c,float g){
 float k=max(.04,1.+g*g-2.*g*c);
 return (1.-g*g)/(k*sqrt(k));
}
float heroSunDepth(vec3 p,vec3 key){
 float tau=0.;
 #if HERO_ATLAS
  const float taps[6]=float[6](.035,.095,.20,.40,.75,1.28);
  const float widths[6]=float[6](.075,.11,.17,.28,.40,.52);
  vec3 drift=sin(uDrift.xyz+vec3(.3,1.1,2.6))*.085;
  for(int j=0;j<6;j++){
   float lod=float(j)*.42;
   vec3 q=p+key*taps[j];
   vec4 n=textureLod(uVolumeNoise3D,q*.50+drift,lod);
   float puffOcc=mix(n.r,n.g,.42);
   float details=mix(.22,1.62,smoothstep(.20,.74,puffOcc));
   tau+=heroShadowDensity(q)*widths[j]*details*(1.+.28*smoothstep(.52,.88,n.a));
  }
 #else
  for(int j=0;j<3;j++)tau+=heroShadowDensity(p+key*((float(j)+.55)*.38))*.48;
 #endif
 return tau;
}
vec3 heroScatter(vec3 p,float density,float wave,float tau,float phase,float sunCos,vec3 body,vec3 stream,vec3 rimBase,vec3 sublBase,vec4 detail){
 float beer=exp(-tau),powder=1.-exp(-2.0*tau);
 // Schneider Beer-Powder: keep sunlit crests luminous, deepen side/back crevices.
 float powderMix=smoothstep(.45,-.35,sunCos)*.55;
 float t0=beer*mix(1.,1.90*powder,powderMix);
 // 3-octave Wrenninge multi-scattering energy conservation.
 float t1=.44*exp(-.42*tau),t2=.22*exp(-.18*tau);
 vec3 q=heroCldWarp(p);
 float ribbons=sin(2.9*q.y+2.3*q.z+2.*uDrift.y);
 float seam=q.x+.28*ribbons+.14*sin(6.5*q.y-3.8*q.z+5.*uDrift.w);
 float filaments=detail.y;
 float split=smoothstep(-.30,.48,seam+.72*(detail.w-.46)+.24*(filaments-.25));
 float dust=smoothstep(.58,.86,detail.z)*smoothstep(.16,.65,density);
 vec3 pigment=mix(body,stream,split);
 float bright=smoothstep(.42,.92,beer);
 vec3 rim=mix(pigment,rimBase,.12+.44*bright);
 float above=smoothstep(-.95,1.05,p.y);
 float directional=.34+.66*min(phase,2.2);
 float edge=1.-smoothstep(.65,3.60,density);
 float orbital=sign(wave)*smoothstep(.002,.058,abs(wave));
 vec3 orbitalTint=orbital<0.?body:stream;
 pigment=mix(pigment,orbitalTint,abs(orbital));
 rim=mix(rim,mix(orbitalTint,rimBase,.30),abs(orbital));
 vec3 sublimating=sublBase*edge*uStates.w*.16*t0*min(phase,2.);
 float folds=.76+.24*sin(8.5*q.y-4.6*q.z+.8*sin(4.0*q.x)+4.*uDrift.z);
 float veil=mix(1.,folds,.16+.14*edge)*(1.-.18*dust);
 // Cauliflower crevice AO + height-dependent sky bounce + backlit silver lining.
 float puffCrest=smoothstep(.20,.78,detail.w);
 float puffAO=mix(.24,1.0,puffCrest);
 float ceiling=smoothstep(-.88,.92,p.y+.28*p.x);
 float silver=smoothstep(.15,.92,sunCos);
 // Three-band attenuation is a chromatic modifier of the existing scalar
 // Beer-Powder envelope, not a second density or shadow calculation.
 vec3 beerRGB=exp(-tau*vec3(.86,1.00,1.18));
 vec3 beerTint=mix(vec3(1.),beerRGB/max(beer,.08),.35);
 vec3 yWeights=vec3(.2126,.7152,.0722);
 vec3 chromaticRim=rim*beerTint;
 rim=chromaticRim*dot(rim,yWeights)/max(dot(chromaticRim,yWeights),.001);
 vec3 fillTint=uFillLight/max(dot(uFillLight,yWeights),.001);
 vec3 keyTint=uKeyLight/max(dot(uKeyLight,yWeights),.001);
 vec3 crevicePigment=pigment*mix(vec3(1.),fillTint,(1.-puffCrest)*(1.-above)*.30);
 crevicePigment*=dot(pigment,yWeights)/max(dot(crevicePigment,yWeights),.001);
 vec3 silverRim=rim*mix(vec3(1.),keyTint,.34*silver);
 silverRim*=dot(rim,yWeights)/max(dot(silverRim,yWeights),.001);
 vec3 multiScatter=crevicePigment*(.018+.22*t1+.19*t2)*mix(.38,1.0,above)*puffAO;
 vec3 direct=silverRim*(1.38*t0*directional+(.12+.32*edge)*t1*(1.+.55*silver))*mix(.42,1.0,ceiling)*veil*mix(.40,1.28,puffCrest);
 vec3 wisps=silverRim*(.05+.11*edge)*filaments*(.45+.55*powder);
 return multiScatter+direct+sublimating+wisps;
}

`;
