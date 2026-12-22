/** Asset-local GLSL composed into the existing WebGL material. */
export const HERO_PLASMA_EMISSION= /* glsl */ `#if HERO_PLASMA
vec3 heroPlasmaSource(vec3 p,vec4 detail,float density,vec3 scatter){
 // A local source function for the existing extinction integrator.
 // Only excited filaments emit appreciably. Broadband scattering in the
 // surrounding cloud stays intact. These are not electron temperatures.
 vec3 q=heroCldWarp(p);
 float thread=sin(9.3*q.y+4.8*q.z+2.0*sin(4.7*q.x+4.*uDrift.z)-5.*uDrift.x);
 float ribbon=exp(-10.2*abs(thread));
 float hotspot=smoothstep(.23,.78,.54*detail.w+.24*detail.y+.31*heroCoarse(q*1.8));
 float excited=clamp(hotspot*.80+ribbon*.24,0.,1.);
 float spine=pow(hotspot,1.65)*max(.72*ribbon,.60*smoothstep(.36,.84,detail.y));
 float interior=smoothstep(.18,1.18,density);
 vec3 A=mix(uAtomicA,uAtomicAHot,excited);
 vec3 B=mix(uAtomicB,uAtomicBHot,excited);
 float power=min(.54,.86*spine)*interior;
 // Add a bounded source to the previous radiance; do not replace the
 // cloud's daylight color or tint silhouettes outside the excited gas.
 return scatter+mix(A,B,uCloudBlend)*power;
}
#endif

`;
