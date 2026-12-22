/** Asset-local GLSL composed into the existing WebGL material. */
export const HERO_VOLUME_TRANSPORT= /* glsl */ `vec4 heroTextureDetail(vec3 p){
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

`;
