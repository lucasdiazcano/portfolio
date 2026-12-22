/** Rainbow thin-film tint for studio materials. Requires Fresnel, uChem and uDrift. */
export const OPTICS_STUDIO_FILM = /* glsl */ `vec3 hgFilm(float ci,float no,vec3 p){
 // Same unpolarized wavelength-specific Airy power reflectance used by
 // the soap membrane, with the genome's IOR and thickness in nanometers.
 float h=clamp(mix(uFilmParams.x,uFilmParams.y,clamp(uChem.w,0.,1.))+18.*sin(dot(p,vec3(.9,-.7,.55))+uDrift.w),100.,1400.);
 vec3 airy=hgAiry(ci,h);
 float graze=(1.-smoothstep(.14,.52,ci))*smoothstep(.006,.085,ci);
 vec3 band=airy/max(max(airy.r,airy.g),max(airy.b,.04));
 vec3 illuminant=mix(hgLightTint(uRimLight),hgLightTint(uCrystalAccent),.5);
 return mix(vec3(1.),clamp(band*mix(vec3(1.),illuminant,.32),0.,1.),graze*.16*max(airy.r,max(airy.g,airy.b))*clamp(no-1.,0.,1.));
}
`;
