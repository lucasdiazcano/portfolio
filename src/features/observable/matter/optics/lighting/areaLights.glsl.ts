/** Asset-local GLSL composed into the existing WebGL material. */
export const HERO_AREA_LIGHTS= /* glsl */ `float hgPanel(vec3 d,vec3 a,vec2 size){
 vec3 right=normalize(cross(vec3(0.,1.,0.),a)),up=cross(a,right);
 float f=dot(d,a);
 vec2 x=abs(vec2(dot(d,right),dot(d,up)))/(size*max(.05,f));
 return step(.001,f)*(1.-smoothstep(.77,1.12,max(x.x,x.y)));
}
vec3 hgStudio(vec3 d){
 vec2 s=clamp(uLightShift,vec2(-1.),vec2(1.));
 vec3 key=normalize(vec3(-.48+.13*s.x,.62+.10*s.y,.62));
 vec3 rim=normalize(vec3(.53+.10*s.x,.38+.10*s.y,-.72));
 vec3 fill=normalize(vec3(.71+.08*s.x,-.19+.10*s.y,.58));
 vec3 sky=mix(vec3(.004,.008,.015),vec3(.020,.040,.066),smoothstep(-.50,.58,d.y));
 sky+=vec3(.093,.164,.225)*pow(max(0.,dot(d,key)),4.);
 return sky+vec3(8.4,7.8,7.0)*hgPanel(d,key,vec2(.58,.095))
           +vec3(7.3,5.9,4.1)*hgPanel(d,rim,vec2(.069,.55))
           +vec3(1.45,4.60,7.4)*hgPanel(d,fill,vec2(.074,.53));
}
`;
