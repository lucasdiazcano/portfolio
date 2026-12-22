/** Bounded macro-surface exit bracket. Caller supplies heroSurfaceMacro and uQuality. */
export const OPTICS_SURFACE_TRACE = /* glsl */ `bool hgExit(vec3 p,vec3 d,float solidness,float crystalRatio,out float depth){
 float lo=0.,flo=heroSurfaceMacro(p,solidness,crystalRatio);
 depth=.028;
 if(flo>=0.)return false;
 int budget=uQuality==0?7:9;
 for(int j=0;j<9;j++){
  if(j>=budget)break;
  float hi=lo+max(.036+.028*float(j),min(.53,abs(flo)*.70));
  float fhi=heroSurfaceMacro(p+d*hi,solidness,crystalRatio);
  if(fhi>=0.){
   for(int k=0;k<3;k++){
    float m=(lo+hi)*.5,fm=heroSurfaceMacro(p+d*m,solidness,crystalRatio);
    if(fm<0.){lo=m;flo=fm;}else{hi=m;fhi=fm;}
   }
   depth=mix(lo,hi,clamp(-flo/max(1.e-7,fhi-flo),0.,1.));
   return true;
  }
  lo=hi;flo=fhi;
 }
 depth=clamp(lo,.028,2.8);return false;
}
`;
