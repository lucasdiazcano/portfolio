/** Asset-local GLSL composed into the existing WebGL material. */
export const HERO_AREA_LIGHTS= /* glsl */ `float hgPanel(vec3 d,vec3 a,vec2 size){
 vec3 right=normalize(cross(vec3(0.,1.,0.),a)),up=cross(a,right);
 float f=dot(d,a);
 vec2 x=abs(vec2(dot(d,right),dot(d,up)))/(size*max(.05,f));
 return step(.001,f)*(1.-smoothstep(.77,1.12,max(x.x,x.y)));
}
vec3 hgLightTint(vec3 c){
 return c/max(dot(c,vec3(.2126,.7152,.0722)),.001);
}
vec3 hgStudio(vec3 d){
 vec2 s=clamp(uLightShift,vec2(-1.),vec2(1.));
 vec3 key=normalize(vec3(-.48+.13*s.x,.62+.10*s.y,.62));
 vec3 rim=normalize(vec3(.53+.10*s.x,.38+.10*s.y,-.72));
 vec3 fill=normalize(vec3(.71+.08*s.x,-.19+.10*s.y,.58));
 vec3 sky=hgLightTint(uFillLight)*mix(.006,.025,smoothstep(-.50,.58,d.y));
 // Preserve the old directional halo's measured linear Y (~.153),
 // separately from the low-luminance sky, so glass does not go black.
 sky+=hgLightTint(uKeyLight)*.1533*pow(max(0.,dot(d,key)),4.);
   return sky+uKeyLight*hgPanel(d,key,vec2(.58,.095))
             +uRimLight*hgPanel(d,rim,vec2(.069,.55))
             +uFillLight*hgPanel(d,fill,vec2(.074,.53));
}
`;
