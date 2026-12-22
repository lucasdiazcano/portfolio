/** Unpolarized dielectric Fresnel power reflectance, including total internal reflection. */
export const OPTICS_FRESNEL = /* glsl */ `
float hgFresnel(float ci,float eta){
 ci=clamp(ci,.0001,1.);
 float t2=eta*eta*(1.-ci*ci);
 if(t2>=1.)return 1.;
 float ct=sqrt(max(0.,1.-t2));
 float s=(eta*ci-ct)/(eta*ci+ct),p=(ci-eta*ct)/(ci+eta*ct);
 return .5*(s*s+p*p);
}
`;
