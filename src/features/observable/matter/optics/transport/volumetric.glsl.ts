/** Asset-local GLSL composed into the existing WebGL material. */
export const HERO_VOLUME_TRANSPORT= /* glsl */ `vec4 heroTextureDetail(vec3 p){
 #if HERO_ATLAS
  vec3 drift=sin(uDrift.xyz+vec3(.3,1.1,2.6))*.092;
  vec4 c1=texture(uCurl3D,p*.28+drift);
  vec3 p1=p-(2.*c1.rgb-1.)*.42;
  vec4 c2=texture(uCurl3D,p1*.68-drift.yzx*.8);
  vec3 silk=p1-(2.*c2.rgb-1.)*.16;
  vec4 a=texture(uVolumeNoise3D,silk*.61+drift);
  vec4 b=texture(uVolumeNoise3D,silk*1.05+drift.yzx);
  float lace=smoothstep(.51,.94,b.b)*smoothstep(.12,.48,b.g);
  return vec4(mix(a.r,b.r,.21),lace,b.a,mix(a.g,c1.a*c2.a,.22));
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
 // Low-frequency cellular billows shape the silhouette; high frequencies
 // are reserved for faint strands instead of punching holes in every crest.
 float f=mix(.52+.16*(coarse-.5),noise.r,smoothstep(-.30,.06,d));
 float erosion=(f-.46)*mix(mix(.82,.53,vapor),.36,billow)+.13*(coarse-.5)+.042*billow;
 float shell=smoothstep(-.04,mix(.25,.17,billow),-d+erosion);
 float bulk=smoothstep(.07,.43,-d+.05*(coarse-.50));
 float strands=noise.y*exp(-11.*abs(d+.025))*.18;
 float soft=1.-smoothstep(-.06,.17,heroRegimeCage(p));
 soft*=1.-smoothstep(.18,.30,d);
 float rho=mix(5.15,7.35,billow)*max(shell*(.62+.56*f),bulk*.91);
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
   float details=mix(.52,1.24,smoothstep(.16,.64,n.r));
   tau+=heroShadowDensity(q)*widths[j]*details*(1.+.32*smoothstep(.55,.9,n.a));
  }
 #else
  for(int j=0;j<3;j++)tau+=heroShadowDensity(p+key*((float(j)+.60)*.43))*.43;
 #endif
 return tau;
}
vec3 heroScatter(vec3 p,float density,float wave,float tau,float phase,vec3 body,vec3 stream,vec3 rimBase,vec3 sublBase,vec4 detail){
 float beer=exp(-tau),powder=1.-exp(-2.2*tau);
 float t0=beer*mix(1.,1.85*powder,.60);
 float t1=.50*exp(-.50*tau),t2=.25*exp(-.25*tau);
 vec3 q=heroCldWarp(p);
 float ribbons=sin(3.1*q.y+2.5*q.z+2.*uDrift.y);
 float seam=q.x+.32*ribbons+.15*sin(7.*q.y-4.*q.z+5.*uDrift.w);
 float filaments=detail.y;
 float split=smoothstep(-.30,.48,seam+.77*(detail.w-.46)+.28*(filaments-.25));
 float dust=smoothstep(.57,.84,detail.z)*smoothstep(.12,.52,density);
 vec3 pigment=mix(body,stream,split);
 float bright=smoothstep(.58,.97,beer);
 vec3 rim=mix(pigment,rimBase,.08+.31*bright);
 float above=smoothstep(-.85,1.04,p.y);
 float directional=.31+.69*min(phase,2.4);
 float edge=1.-smoothstep(.54,2.65,density);
 float orbital=sign(wave)*smoothstep(.002,.058,abs(wave));
 vec3 orbitalTint=orbital<0.?body:stream;
 pigment=mix(pigment,orbitalTint,abs(orbital));
 rim=mix(rim,mix(orbitalTint,rimBase,.30),abs(orbital));
 vec3 sublimating=sublBase*edge*uStates.w*.16*t0*min(phase,2.);
 float folds=.73+.27*sin(9.1*q.y-4.9*q.z+.9*sin(4.2*q.x)+4.*uDrift.z);
 float veil=mix(1.,folds,.20+.16*edge)*(1.-.19*dust);
 // Broad curl shading supports the shadow march, without an extra atlas fetch.
 float billow=smoothstep(.21,.74,detail.w);
 float ceiling=smoothstep(-.95,.88,p.y+.27*p.x);
 return pigment*(.028+.23*t1+.20*t2)*(.66+.34*above)
       +rim*(1.24*t0*directional+(.14+.27*edge)*t1)*(.63+.37*ceiling)*veil*mix(.46,1.38,billow)+sublimating
       +rim*(.04+.07*edge)*filaments*powder;
}

`;
