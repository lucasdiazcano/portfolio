/** Single internal optical bounce with absorption. Requires Fresnel and hgStudio. */
export const OPTICS_INTERNAL_BOUNCE = /* glsl */ `vec3 hgThrough(vec3 d,vec3 exitN,float ior,float lenRay,vec3 sigma){
 float f=hgFresnel(-dot(d,exitN),ior);
 vec3 outD=refract(d,exitN,ior),bounce=reflect(d,exitN);
 vec3 bounced=hgStudio(bounce)*exp(-sigma*(lenRay+.24))*.72;
 if(dot(outD,outD)<1.e-6)return bounced;
 return mix(hgStudio(outD)*exp(-sigma*lenRay),bounced,f);
}
`;
