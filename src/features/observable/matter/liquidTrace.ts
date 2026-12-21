/** GLSL for a negative-inside implicit liquid field in object space.
 * Insert after liquidField(vec3, float). rd must have unit local length.
 * Uniform brackets (rather than sphere tracing) do not assume a unit-Lipschitz SDF.
 * Each ray uses at most budget+1 scan samples and 8 refinements.
 */
export function liquidTraceGLSL(): string {
  return /* glsl */`
float liquidTraceBoundary(vec3 ro, vec3 rd, float time,
                          float a, float b, float fa, float fb) {
  // Refine the sign bracket before a final secant estimate. A pure secant
  // can stall at one endpoint, especially where sheets meet.
  for (int k=0; k<4; ++k) {
    float m=(a+b)*.5;
    float fm=liquidField(ro+rd*m,time);
    if ((fm<0.) == (fa<0.)) { a=m; fa=fm; }
    else { b=m; fb=fm; }
  }
  float denom=abs(fa)+abs(fb);
  return denom>1e-8 ? mix(a,b,abs(fa)/denom) : (a+b)*.5;
}

bool traceLiquid(vec3 ro, vec3 rd, float time, int budget,
                 out float hitT, out float insideLen) {
  hitT=0.; insideLen=0.;
  vec3 raySign=mix(vec3(-1.),vec3(1.),greaterThanEqual(rd,vec3(0.)));
  vec3 inv=raySign/max(abs(rd),vec3(1e-6));
  vec3 a=(vec3(-.87,-.82,-.87)-ro)*inv, b=(vec3(.87,.90,.87)-ro)*inv;
  vec3 lo=min(a,b), hi=max(a,b);
  float start=max(0.,max(lo.x,max(lo.y,lo.z)));
  float end=min(hi.x,min(hi.y,hi.z));
  if (end <= start) return false;

  int count=clamp(budget,1,80);
  float dt=(end-start)/float(count);
  float lastT=start;
  float lastF=liquidField(ro+rd*start,time);
  bool entered=lastF<0.;
  // Camera inside: shade the exit surface instead of using the eye as a hit.
  bool cameraInside=entered && start==0.;
  if (entered) hitT=start;

  for (int i=0; i<80; ++i) {
    if (i>=count) break;
    float s=i==count-1 ? end : start+float(i+1)*dt;
    float f=liquidField(ro+rd*s,time);
    if (!entered && f<0.) {
      hitT=liquidTraceBoundary(ro,rd,time,lastT,s,lastF,f);
      entered=true;
    } else if (entered && f>=0.) {
      float exitT=liquidTraceBoundary(ro,rd,time,lastT,s,lastF,f);
      insideLen=max(0.,exitT-hitT);
      if (cameraInside) hitT=exitT;
      return true;
    }
    lastF=f;
    lastT=s;
  }

  // If the supplied field crosses a proxy boundary, treat the measured
  // optical length as a lower bound, rather than evaluating outside the box.
  if (entered && !cameraInside) {
    insideLen=max(0.,end-hitT);
    return true;
  }
  return false;
}

vec3 liquidNormal(vec3 p, float time, float eps) {
  eps=max(eps,1e-4);
  vec2 e=vec2(eps,0.);
  vec3 g=vec3(liquidField(p+e.xyy,time)-liquidField(p-e.xyy,time),
              liquidField(p+e.yxy,time)-liquidField(p-e.yxy,time),
              liquidField(p+e.yyx,time)-liquidField(p-e.yyx,time));
  float g2=dot(g,g);
  return g2>1e-12 ? g*inversesqrt(g2) : vec3(0.,0.,1.);
}
`;
}
