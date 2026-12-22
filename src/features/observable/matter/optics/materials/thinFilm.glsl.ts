/** Airy slab reflectance and optional atlas-backed spectral tint. Requires current material uniforms and heroCoarse when using the atlas-free path. */
export const OPTICS_THIN_FILM = /* glsl */ `vec3 hgAiry(float ci,float thicknessNm){
 // Air / nondispersive soap / air. Unpolarized, wavelength-specific
 // multi-bounce power reflectance for one physical slab (not its air cavity).
 float nf=clamp(uFilmParams.z,1.31,1.52);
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
 float f=max(3.5,uFilmParams.w);
 float sweep=.5+.5*sin(f*q.x+(f*.62)*q.z+6.*uDrift.w+2.5*m);
 return mix(uFilmParams.x,uFilmParams.y,clamp(.52*m+.48*sweep,0.,1.));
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
`;
