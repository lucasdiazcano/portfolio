/** Linear-light local studio rig. Exit normal is sampled along the incident
 * chord; a second bent-ray intersection and the real DOM behind the canvas
 * are deliberately not traced. This is a preview material, not path tracing. */
export function liquidOpticsGLSL(): string {
  return /* glsl */ `
float liquidWindow(vec3 d,vec3 aim,vec2 spread){
  vec3 u=normalize(cross(vec3(0.,1.,0.),aim)),v=cross(aim,u);
  float w=max(.1,dot(d,aim));
  vec2 q=abs(vec2(dot(d,u),dot(d,v))/w)/spread;
  return float(dot(d,aim)>0.)*(1.-smoothstep(.38,1.14,max(q.x,q.y)));
}

vec3 liquidStudio(vec3 d,vec3 p){
  vec3 a=normalize(vec3(-.53,.63,.55));
  vec3 b=normalize(vec3(.75,.24,-.62));
  vec3 c=normalize(vec3(.22,-.47,-.85));
  float key=.7*liquidWindow(d,a,vec2(.52,.26))+.3*pow(max(dot(a,d),0.),7.);
  float strip=liquidWindow(d,b,vec2(.14,.75));
  float rim=liquidWindow(d,c,vec2(.60,.16));
  float bounce=pow(max(0.,dot(d,normalize(vec3(-.30,-.55,.77)))),5.);
  float grade=.5+.5*tanh((d.y+.10-.18*p.y)*2.6);
  return mix(vec3(.018,.005,.035),vec3(.086,.078,.165),grade)
       +key*vec3(3.7,3.6,4.9)+strip*vec3(1.65,.88,3.15)
       +rim*vec3(1.85,.57,1.44)+bounce*vec3(.30,.017,.13);
}

vec3 liquidOptics(vec3 position, vec3 outwardNormal, vec3 exitNormal,
                  vec3 viewDir,float pathLength) {
  vec3 N=faceforward(outwardNormal,-viewDir,outwardNormal);
  const float ior=1.333;
  float cosI=clamp(dot(N,viewDir),1e-4,1.);
  float cosT=sqrt(max(0.,1.-(1.-cosI*cosI)/(ior*ior)));
  float rs=(cosI-ior*cosT)/(cosI+ior*cosT);
  float rp=(ior*cosI-cosT)/(ior*cosI+cosT);
  float F=.5*(rs*rs+rp*rp);
  vec3 reflected=reflect(-viewDir,N);
  vec3 inRay=refract(-viewDir,N,1./ior);
  vec3 endN=dot(exitNormal,inRay)<0. ? exitNormal : -exitNormal;
  vec3 through=refract(inRay,endN,ior);
  float hasOut=dot(through,through);
  float tir=1.-step(.001,hasOut);
  through=mix(through,reflect(inRay,endN),tir);
  float d=clamp(pathLength,0.,2.);
  float concentration=mix(.58,1.22,1.-smoothstep(-.59,-.23,position.y));
  vec3 T=exp(-vec3(.62,3.35,1.42)*d*concentration);
  vec3 ground=vec3(.07,.006,.041)*(1.-smoothstep(-.60,-.22,position.y));
  vec3 broad=vec3(.048,.020,.09)+vec3(.123,.135,.242)*pow(max(dot(inRay,normalize(vec3(.14,-.68,-.72))),0.),5.);
  // A soft environment dominates the uncertain straight-chord exit direction.
  vec3 transmission=(liquidStudio(through,position)*.15+liquidStudio(inRay,position)*.26+broad)*T;
  return (1.-F)*(transmission+ground*(1.-T))+F*liquidStudio(reflected,position);
}
`;
}
