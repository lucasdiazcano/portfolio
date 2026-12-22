/**
 * A background-oriented schlieren witness inside the current hero draw.
 * K is for dry air in visible light; the shape is a procedural density
 * proxy (one world unit = one modeled metre), not a thermodynamic solution.
 * See NASA's Twenty-Five Years of Background-Oriented Schlieren (2025):
 * https://ntrs.nasa.gov/citations/20240014988
 */
export const HERO_SCHLIEREN = /* glsl */ `
const float hsGladstoneDale = 2.26e-4;

vec4 hsDensityGradient(vec3 p,vec4 drift){
  // Compact C1 ellipsoidal envelope; density and gradient vanish at its edge.
  vec3 q=p*vec3(.49,.78,.85);
  float r=1.-dot(q,q);
  if(r<=0.)return vec4(1.18,0.,0.,0.);
  vec3 a=vec3(3.5,4.2,-1.9),b=vec3(2.2,-3.1,3.4);
  vec3 c=vec3(-1.9,2.5,3.7);
  float v=dot(p,b)+3.*drift.y;
  float u=dot(p,a)-2.*drift.x+.67*sin(v);
  float w=dot(p,c)+4.*drift.z;
  float interior=.31*sin(u)+.17*sin(w);
  vec3 gradInterior=.31*cos(u)*(a+.67*cos(v)*b)+.17*cos(w)*c;
  vec3 gradWeight=-4.*r*q*vec3(.49,.78,.85);
  return vec4(1.18+r*r*interior,gradWeight*interior + r*r*gradInterior);
}

vec3 hsRayAcceleration(vec4 d,vec3 ray,float K){
  vec3 gradient=K*d.yzw;
  return (gradient-ray*dot(ray,gradient))/(1.+K*d.x);
}

// Returns exit-angle deviation; displacement is relative to undeflected
// straight propagation, before adding the virtual observation distance.
// Five fixed midpoint steps bound shader cost even in an exaggerated mode.
vec3 heroSchlierenDeviation(vec3 eye,vec3 rd,float enter,float exitRay,float vapor,float gain,vec4 drift,out vec3 displacement){
  displacement=vec3(0.);
  float K=hsGladstoneDale*clamp(gain,0.,64.)*clamp(vapor,0.,1.);
  float span=min(exitRay-enter,5.2);
  if(K<=0.||span<=0.)return vec3(0.);
  float ds=span/5.;
  vec3 x=eye+rd*enter,ray=rd;
  for(int i=0;i<5;i++){
    // Split midpoint: first half of the cell in the current direction;
    // evaluate analytic density and its gradient at the spatial midpoint.
    vec3 m=x+.5*ds*ray;
    vec3 a=hsRayAcceleration(hsDensityGradient(m,drift),ray,K);
    vec3 rr=normalize(ray+ds*a);
    x+=ds*normalize(ray+rr);
    ray=rr;
  }
  displacement=x-(eye+rd*(enter+span));
  return ray-rd;
}

vec4 heroSchlieren(vec3 eye,vec3 rd,float enter,float exitRay,float vapor,float gain,vec4 drift){
  if(vapor<=.001||gain<=0.)return vec4(0.);
  vec3 shift;
  vec3 delta=heroSchlierenDeviation(eye,rd,enter,exitRay,vapor,gain,drift,shift);
  // Differential image of a broad backlit studio probe. Sample only the
  // difference so flat air is completely clear; no panel/DOM pixels.
  vec3 detector=normalize(vec3(.88,-.30,.21));
  vec3 vertical=normalize(vec3(.22,.95,-.13));
  float d=dot(shift+3.4*delta,detector);
  float v=dot(shift+3.4*delta,vertical);
  vec3 endpoint=eye+rd*(enter+exitRay)*.5;
  float carrier=dot(endpoint,detector)*3.2-dot(endpoint,vertical)*1.4+.6*sin(2.*drift.w);
  float signal=(sin(carrier+5.8*d-3.2*v)-sin(carrier))*.47
                +.53*tanh(8.2*d+2.1*v);
  float mag=smoothstep(.012,.29,abs(signal));
  float a=min(.24,.27*mag)*clamp(vapor,0.,1.);
  vec3 cool=vec3(.035,.23,.44),warm=vec3(.58,.29,.12);
  return vec4(mix(cool,warm,smoothstep(-.09,.09,signal)),a);
}
`;
