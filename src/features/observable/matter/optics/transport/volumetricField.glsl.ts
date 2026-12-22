/** Asset-local GLSL composed into the existing WebGL material. */
export const HERO_ATMOSPHERE_FIELD= /* glsl */ `vec3 heroCldWarp(vec3 p){
 float t=3.*uDrift.x;
 vec3 v=cos(vec3(1.23*p.y+.81*p.z+t,1.16*p.z+.70*p.x-uDrift.y,1.30*p.x+.78*p.y+uDrift.z+.71));
 vec3 curl=vec3(.78*v.z-1.16*v.y,.81*v.x-1.30*v.z,.70*v.y-1.23*v.x);
 vec3 q=p+.19*curl+.070*vec3(cos(t),sin(t),sin(3.*uDrift.w));
 float swirl=5.2*q.y-4.8*q.z+3.*uDrift.z;
 return q+.090*vec3(cos(swirl),sin(4.9*q.x+2.5*q.z-3.*uDrift.y),sin(swirl));
}
float heroCoarse(vec3 p){
 float t=uDrift.x;
 return .5+.28*sin(dot(p,vec3(2.7,1.48,-1.97))+t)*cos(dot(p,vec3(-.74,2.66,1.48))-uDrift.y)
          +.18*sin(dot(p,vec3(5.3,-3.3,3.1))+t+.6);
}
`;
