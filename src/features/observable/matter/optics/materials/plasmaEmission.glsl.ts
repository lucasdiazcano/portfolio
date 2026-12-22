/** Asset-local GLSL composed into the existing WebGL material. */
export const HERO_PLASMA_EMISSION= /* glsl */ `#if HERO_PLASMA
vec3 heroPlasmaSource(vec3 p,vec4 detail,float density,vec3 scatter){
 // A local source function for the existing extinction integrator.
 // Concentrate power at slowly advected ridge intersections, with a
 // diffuse low-excitation floor. These are not electron temperatures.
 vec3 q=heroCldWarp(p);
 float thread=sin(9.3*q.y+4.8*q.z+2.0*sin(4.7*q.x+4.*uDrift.z)-5.*uDrift.x);
 float ribbon=exp(-8.5*abs(thread));
 float hotspot=smoothstep(.18,.79,.54*detail.w+.24*detail.y+.31*heroCoarse(q*1.8));
 float excited=clamp(hotspot*.80+ribbon*.24,0.,1.);
 float spine=pow(hotspot,1.9)*(.26+.74*ribbon);
 vec3 A=mix(uAtomicA,uAtomicAHot,excited);
 vec3 B=mix(uAtomicB,uAtomicBHot,excited);
 float power=(.07+2.8*spine+.58*detail.y)*(.49+.51*smoothstep(.08,1.5,density));
 // Broadband scatter stays understated while line-driven hues dominate
 // the radiance. Alpha remains unchanged.
 return .23*scatter+mix(A,B,uCloudBlend)*power;
}
#endif

`;
