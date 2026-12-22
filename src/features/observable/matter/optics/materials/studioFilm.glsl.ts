/** Rainbow thin-film tint for studio materials. Requires Fresnel, uChem and uDrift. */
export const OPTICS_STUDIO_FILM = /* glsl */ `vec3 hgFilm(float ci,float no,vec3 p){
 // Coherent symmetric Airy slab, as a restrained spectral tint on studio
 // reflections only. Wavelengths and coating thickness are both in microns.
 const float nf=1.36;
 float ct=sqrt(max(0.,1.-(1.-ci*ci)/(nf*nf)));
 float refl=clamp(hgFresnel(ci,1./nf),.001,.83);
 float finesse=4.*refl/((1.-refl)*(1.-refl));
 float h=mix(.22,.39,uChem.w)+.018*sin(dot(p,vec3(.9,-.7,.55))+uDrift.w);
 vec3 phase=(6.283185307*nf*h*ct)/vec3(.64,.55,.46);
 vec3 wave=sin(phase);
 vec3 airy=(finesse*wave*wave)/(1.+finesse*wave*wave);
 float graze=(1.-smoothstep(.14,.52,ci))*smoothstep(.006,.085,ci);
 vec3 band=mix(vec3(1.,.67,.27),vec3(.29,.72,1.),airy.b);
 return mix(vec3(1.),band,graze*.16*airy.g*clamp(no-1.,0.,1.));
}
`;
