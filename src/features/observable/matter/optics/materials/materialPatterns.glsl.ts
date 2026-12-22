/** Procedural chemistry and cleavage cues; these are not models of atomic kinetics. */
export const OPTICS_CHEMISTRY = /* glsl */ `float hgChemistry(vec3 p){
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
`;
/** Procedural crystal cleavage mask. Requires uOrient. */
export const OPTICS_CLEAVAGE = /* glsl */ `float hgCleavage(vec3 p){
 vec3 q=uOrient*p;
 // Three broad persistent internal lamellae; avoid subpixel repeated bands.
 float a=abs(dot(q,vec3(.786,.619,0.))-.23);
 float b=abs(dot(q,vec3(-.393,.619,.681))+.16);
 float c=abs(dot(q,vec3(-.393,.619,-.681))-.06);
 return 1.-smoothstep(.014,.056,min(a,min(b,c)));
}
`;
