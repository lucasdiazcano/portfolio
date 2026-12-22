/**
 * Signed procedural field families for the Observable hero. Negative values
 * denote material. These bounded visual models do not integrate the governing
 * fluid, phase-change or electromagnetic equations. No samplers or textures.
 */
export const heroRegimesGLSL = /* glsl */ `
const float hrPi = 3.141592653589793;
const float hrTau = 6.283185307179586;

float heroSminC2(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - (k / 6.0) * h * h * h;
}
float heroSmaxC2(float a, float b, float k) { return -heroSminC2(-a, -b, k); }

// An ellipsoid's scaled implicit function is a conservative understep outside.
float hrEllipsoid(vec3 p, vec3 radii) {
  return (length(p / radii) - 1.0) * min(radii.x, min(radii.y, radii.z));
}
float heroRegimeCage(vec3 p) { return hrEllipsoid(p, vec3(1.88, 1.14, 1.04)); }

float heroRegimeCumulus(vec3 p, vec4 m, vec3 lobes[6]) {
  float shear = p.y + .45;
  p.x -= (0.07 + .09*m.y) * shear * shear;
  float d = hrEllipsoid(p - vec3(.14,.14,  .12) - lobes[0], vec3(.68,.66,.60));
  d = heroSminC2(d,hrEllipsoid(p - vec3(-.58,.08,-.14) - lobes[1],vec3(.58,.54,.50)),.26);
  d = heroSminC2(d,hrEllipsoid(p - vec3(.72,.04,  .28) - lobes[2],vec3(.50,.46,.46)),.26);
  d = heroSminC2(d,hrEllipsoid(p - vec3(-.70,.48, .20) - lobes[3],vec3(.44,.44,.40)),.25);
  d = heroSminC2(d,hrEllipsoid(p - vec3(.22,.62, -.14) - lobes[4],vec3(.48,.52,.45)),.25);
  d = heroSminC2(d,hrEllipsoid(p - vec3(-.18,-.36,.10) - lobes[5],vec3(.82,.30,.46)),.28);
  return d * .66;
}

// Real regular solid harmonics (normalizations omitted for display). For the
// 4d branch rhoTwice=2*(2r/na0), so L^5_1 is proportional to 12-rhoTwice.
// Shape-space units are scaled for the artwork, not in angstroms.
float heroRegimeWave(vec3 p, vec4 m) {
  // Put the polar axis in the image plane at the resting camera so the
  // opposite-sign belt does not project directly over the axial lobes.
  vec3 q = vec3(p.x,-p.z,p.y) * mix(.88, 1.08, m.y);
  float r2 = dot(q,q);
  float r = sqrt(r2);
  float d = 3.0*q.z*q.z - r2;
  if (m.x < .25) return 14.5 * d * exp(-4.2*r);
  if (m.x < .50) return 1.5 * d * (12.0 - 12.8*r) * exp(-3.2*r);
  if (m.x < .75) return 258.0 * q.x*q.y*q.z * exp(-4.2*r);
  float z3 = q.z*(5.0*q.z*q.z - 3.0*r2);
  float x3 = q.x*(q.x*q.x - 3.0*q.y*q.y);
  // Independently normalized angular basis for 4f_0 and real 4f_3:
  // sqrt(35/32pi) / sqrt(7/16pi) = sqrt(2.5).
  float eta = mix(.30, 1.20, m.z);
  return (33.0 * inversesqrt(1.0+eta*eta)) * (z3+1.58113883*eta*x3) * exp(-4.2*r);
}

vec3 hrSmokeCoords(vec3 p,vec4 m,vec4 w) {
  // Bent plumes with an irregular rising backbone, not repeated horizontal
  // noise bands. Spatially compact wavelength protects viewport headroom.
  p.x-=.19*sin(2.45*p.y-3.*w.y+m.x*hrPi)+.12*p.y;
  p.z-=.18*sin(3.10*p.y+2.*w.z+m.z*hrPi);
  p.y-=.08*sin(2.5*p.x-w.w);
  return p;
}

float heroRegimeGas(vec3 p, int mode, vec4 m, vec4 w) {
  if (mode == 1) {
    // Stuart's steady streamfunction log(cosh(ky)+e*cos(q)) gives this
    // Hamiltonian velocity. Analytic inverse Euler displacement = visual advection.
    float k=mix(3.4,5.0,m.x);
    float e=mix(.66,.87,m.y);
    float x=k*p.x-w.x;
    float y=k*p.y;
    float h=exp(clamp(y,-6.0,6.0)), hi=1.0/h;
    float denom=max(.10,.5*(h+hi)+e*cos(x));
    vec2 v=vec2(.5*(h-hi), e*sin(x))/denom;
    vec2 xy=p.xy - .095*v;
    vec3 q=vec3(xy,p.z);
    float ribbon=hrEllipsoid(q,vec3(1.60,.38,.45));
    // Thickening around closed, translating cat's-eye separatrices.
    float psi=log(denom);
    float eye=(abs(psi+.28)-.42)*.22 + abs(p.z)*.48;
    return heroSmaxC2(heroSminC2(ribbon,eye,.28), hrEllipsoid(p,vec3(1.60,.76,.63)),.30);
  }
  if (mode == 2) {
    vec3 q=hrSmokeCoords(p,m,w);
    float d=hrEllipsoid(q-vec3(-.60,-.29,.13),vec3(.70,.35,.53));
    d=heroSminC2(d,hrEllipsoid(q-vec3(.13,-.16,-.04),vec3(.82,.47,.63)),.28);
    d=heroSminC2(d,hrEllipsoid(q-vec3(.56,.22,.16),vec3(.58,.49,.54)),.29);
    d=heroSminC2(d,hrEllipsoid(q-vec3(-.18,.51,-.12),vec3(.55,.47,.41)),.23);
    d=heroSminC2(d,hrEllipsoid(q-vec3(.37,.76,.25),vec3(.29,.32,.27)),.16);
    return d*.78;
  }
  if (mode == 3) {
    // Azimuthal displacement modulates major radius. A bounded axis fallback
    // avoids atan(0,0). Rotating the tube section preserves the ring envelope.
    float a = dot(p.xy,p.xy)>1e-8?atan(p.y,p.x):0.0;
    float r=length(p.xy*vec2(.78,1.09));
    float n=3.0+floor(3.0*m.x);
    float dy=p.z+.14*sin(n*a+w.w);
    float dx=r-(.70+.13*cos(n*a+w.x));
    return .72*(length(vec2(dx,dy))-(.28+.055*cos(a+w.z)));
  }
  float psi=heroRegimeWave(p,m);
  // Squared amplitude: opposite lobes emit differently, nodes stay empty.
  return .46*(.074-psi*psi);
}

// Low-bandwidth extinction guide used along light rays. Squared ellipsoid
// distance agrees to first order at its surface, without a square root.
// Sample only the active family's envelope, not its small-scale advection.
float hrShadowQuadric(vec3 p,vec3 inverseRadii,float halfMinRadius){
  vec3 q=p*inverseRadii;
  return (dot(q,q)-1.0)*halfMinRadius;
}
float heroRegimeGasShadow(vec3 p,int mode,vec4 m,vec4 w,vec3 lobes[6]){
  if(mode==0){
    float y=p.y+.45;
    p.x-=(.07+.09*m.y)*y*y;
    float a=hrShadowQuadric(p-vec3(.32,.28,.10)-(.58*lobes[0]+.20*lobes[2]+.22*lobes[4]),
             vec3(1.04,1.22,1.62),.310);
    float b=hrShadowQuadric(p-vec3(-.62,.24,.01)-(.56*lobes[1]+.44*lobes[3]),
             vec3(1.36,1.66,2.04),.250);
    float c=hrShadowQuadric(p-vec3(-.18,-.30,.08)-lobes[5],
             vec3(1.12,2.85,2.08),.175);
    return min(min(a,b),c)*.92;
  }
  if(mode==1){
    // The sheet controls most low-frequency shadowing; a broad traveling
    // sinusoid tracks its Stuart-roll centers with no log or cosh samples.
    float skew=.13*sin(mix(3.4,5.0,m.x)*p.x-w.x);
    p.y-=skew;
    return hrShadowQuadric(p,vec3(.652,2.08,1.96),.24);
  }
  if(mode==2){
    vec3 q=hrSmokeCoords(p,m,w);
    float body=hrShadowQuadric(q-vec3(-.29,-.22,.04),vec3(.77,2.14,1.53),.29);
    float curl=hrShadowQuadric(q-vec3(.47,.27,.12),vec3(1.42,1.26,1.67),.26);
    float lift=hrShadowQuadric(q-vec3(.02,.60,.04),vec3(1.75,1.70,2.04),.22);
    return heroSminC2(heroSminC2(body,curl,.19),lift,.22);
  }
  if(mode==3){
    float r=length(p.xy*vec2(.78,1.09));
    float dr=r-.70;
    return (dr*dr+p.z*p.z-.31*.31)*1.17;
  }
  // Squared orbital density vacates nodes even on low-step shadow rays.
  float psi=heroRegimeWave(p,m);
  return (.072-psi*psi)*.48;
}

vec3 hrABCInverse(vec3 p, vec4 m, vec4 w) {
  vec3 q=p;
  float s=mix(1.8,2.75,m.y);
  float a=mix(.17,.26,m.x);
  float b=.80*a, c=.70*a;
  // One phase per coordinate preserves curl(ABC)=s*ABC. Each exact
  // coordinate shear has det=1; their symmetric split is time reversible.
  q.z-=.5*(c*sin(s*q.y+w.y)+b*cos(s*q.x+w.x));
  q.y-=.5*(b*sin(s*q.x+w.x)+a*cos(s*q.z+w.z));
  q.x-=a*sin(s*q.z+w.z)+c*cos(s*q.y+w.y);
  q.y-=.5*(b*sin(s*q.x+w.x)+a*cos(s*q.z+w.z));
  q.z-=.5*(c*sin(s*q.y+w.y)+b*cos(s*q.x+w.x));
  return q;
}
float hrKnotBranch(vec3 p,float theta,float n,float turns,float r,float w) {
  float phi=theta*turns/n;
  float major=r+.25*cos(phi);
  float dz=.31*sin(phi);
  return length(vec2(length(p.xy)-major,p.z-dz))-(.15+.034*cos(phi+w));
}

float heroRegimeLiquid(vec3 p, int mode, vec4 m, vec4 w) {
  if (mode == 0) {
    // Organic zero-gravity natural liquid: buoyant surface-tension lobes with
    // gentle capillary undulation and floating detached satellite droplets.
    vec3 a0=vec3(.44*sin(w.x+m.x*4.2),.24*cos(w.y+m.y*3.8),.20*sin(w.z));
    vec3 a1=vec3(-.52*cos(w.y*.9+m.z*4.5),-.26*sin(w.x+m.w*3.1),.22*cos(w.w));
    vec3 a2=vec3(.18*cos(w.z+m.y*5.1),.38*sin(w.w+m.x*4.4),-.28*sin(w.x));
    float d=hrEllipsoid(p-a0,vec3(.78,.62,.58)*mix(.88,1.12,m.x));
    d=heroSminC2(d,hrEllipsoid(p-a1,vec3(.68,.54,.52)*mix(.88,1.12,m.y)),.34);
    d=heroSminC2(d,hrEllipsoid(p-a2,vec3(.56,.64,.50)*mix(.86,1.10,m.z)),.32);
    // Gentle natural capillary wave modulation along the fluid skin.
    float ripple=.028*sin(3.4*p.x+2.6*p.y+w.x)*cos(2.9*p.z-2.1*p.y+w.y);
    d+=ripple;
    // Floating satellite water droplets pinched off around the main body.
    d=heroSminC2(d,length(p-vec3(.92+.14*sin(w.y),.46+.11*cos(w.x),.18))-(.11+.04*m.w),.085);
    d=heroSminC2(d,length(p-vec3(-.98+.12*cos(w.z),-.34+.13*sin(w.w),-.20))-(.13+.04*m.x),.09);
    d=heroSminC2(d,length(p-vec3(.24+.16*cos(w.w),-.72+.09*sin(w.y),.32))-(.095+.035*m.y),.075);
    return d*.72;
  }
  if (mode == 1) {
    // kR<1 in the seeded range. The clipped negative radius pinches off
    // instead of allowing the signed field to invent negative droplets.
    float center=.36*sin(1.77*p.x+.50*sin(w.y));
    vec2 q=vec2(p.y-center,p.z-.16*cos(2.1*p.x+w.z));
    float k=mix(3.7,4.4,m.x);
    float a=.20+.07*sin(w.x);
    float u=k*p.x+w.z;
    float neck=.218+a*cos(u)+.062*cos(2.0*u-.58+w.w);
    float d=heroSmaxC2(length(q)-neck, (abs(p.x)-1.43)*.85,.13);
    d=heroSminC2(d,length(p-vec3(.94,.44,.15))-(.12+.048*m.z),.095);
    d=heroSminC2(d,length(p-vec3(-1.28,-.37,-.13))-(.14+.045*m.w),.10);
    return d*.43;
  }
  if (mode == 2) {
    vec3 q=hrABCInverse(p,m,w);
    float az=dot(q.xy,q.xy)>1e-8?atan(q.y,q.x):0.0;
    float r=length(q.xy*vec2(.85,1.12));
    float a=3.0*az+.36*sin(w.y);
    vec2 z=vec2(r-(.78+.22*sin(a)),q.z-.24*cos(a));
    float dBase=(length(z)-(.30+.065*cos(2.0*a)))*.39;
    // The physical film geometry is |dBase|-.018. The view bracket uses
    // its identical exterior boundary, signed into the hollow region;
    // this cannot step entirely over the film at compact ray strides.
    // heroGlass then intersects the far wall in the same outer field.
    return dBase-.018;
  }
  if (mode == 3) {
    // The nodal approximation is not an exact H=0 solution. For sin·cos the
    // Euclidean gradient bound is 2*sqrt(3)*frequency; for Schwarz-P sqrt(3).
    float f=mix(2.2,3.8,m.y);
    vec3 q=f*p+vec3(.38*sin(w.x),.35*cos(w.y),.28*sin(w.w));
    float env=hrEllipsoid(p,vec3(1.40,.81,.77));
    float wave=m.x<.55? dot(sin(q),cos(q.yzx)):dot(cos(q),vec3(1.0));
    float lip=(m.x<.55?3.46410162:1.73205081)*f;
    return heroSmaxC2((abs(wave)-mix(.51,.68,m.w))/lip,env,.12);
  }
  if (m.x < .55) {
    // A continuous, scaled L^p enclosure modulated by regular Cartesian
    // solid harmonics. Scale caps the gradient including the angular term.
    vec3 q=p/vec3(1.21,.73,.67);
    float r=length(q);
    vec3 u=q/max(.48,r);
    float lp=mix(1.75,4.4,m.y);
    vec3 z=pow(abs(q),vec3(lp));
    float ell=pow(z.x+z.y+z.z,1.0/lp);
    float choice=floor(m.z*4.0);
    float h=3.0*u.z*u.z-1.0;
    if (choice==1.0) h=u.z*(u.x*u.x-u.y*u.y)*3.0;
    if (choice==2.0) h=u.x*(u.x*u.x-3.0*u.y*u.y);
    if (choice>=3.0) h=dot(u.xy*u.xy,u.xy*u.xy)-6.0*u.x*u.x*u.y*u.y;
    return (ell-.84-h*mix(.12,.21,m.w))*.32;
  }
  float u2=dot(p.xy,p.xy);
  float ri=mix(.62,.78,m.y);
  if (u2<.0324) return .25*(ri-.25-.184-sqrt(u2));
  float theta=atan(p.y,p.x);
  float n=m.z>.68?3.0:2.0;
  float turns=m.z>.34?5.0:3.0;
  float d=hrKnotBranch(p,theta,n,turns,ri,w.y);
  d=heroSminC2(d,hrKnotBranch(p,theta+hrTau,n,turns,ri,w.y),.055);
  if(n>2.0) d=heroSminC2(d,hrKnotBranch(p,theta+2.0*hrTau,n,turns,ri,w.y),.055);
  // ±pi branch permutation preserves the complete minimum. At the central
  // azimuth singularity the cheap radial understep keeps the ray conservative.
  return max(.17-sqrt(u2),d*.25);
}

vec3 hrSortAbs(vec3 p) {
  vec3 a=abs(p);
  float hi=max(a.x,max(a.y,a.z)),lo=min(a.x,min(a.y,a.z));
  return vec3(hi,a.x+a.y+a.z-hi-lo,lo);
}

// The unrounded Wulff support-plane max is the exact polytope implicit
// boundary (not a global Euclidean SDF). C2 blends round edges by ~.004 units.
float heroRegimeCrystal(vec3 p, int mode, vec4 c, vec4 w) {
  vec3 a=hrSortAbs(p);
  if (mode==0) {
    // Trigonal {10-10}/{10-11} with continuous c/a habit elongation.
    float stretch=mix(.82,1.24,c.x);
    vec3 ps=vec3(p.x,p.y/stretch,p.z);
    float b=.8660254038*abs(ps.z);
    float rA=max(ps.x,-.5*ps.x+b),rB=max(-ps.x,.5*ps.x+b);
    float r=max(rA,rB);
    float height=mix(.63,.86,c.y);
    float asym=mix(.022,.072,c.w);
    float tipA=.7856*rA+abs(.6187*ps.y+asym)-height;
    float tipB=.7856*rB+abs(.6187*ps.y-asym)-height;
    float tip=heroSmaxC2(tipA,tipB,.024);
    return heroSmaxC2(r-mix(.50,.68,c.z),tip,.024)*.66;
  }
  if (mode==1) {
    // Octahedron {111} graded continuously into truncated {100}.
    float d=dot(a,vec3(.577350269)) - mix(.62,.78,c.y);
    return heroSmaxC2(d,a.x-mix(.61,.86,c.z),.024);
  }
  if (mode==2) {
    float rhy=dot(a.xy,vec2(.707106781)) - mix(.65,.80,c.y);
    float tri=dot(a,vec3(.816496581,.408248290,.408248290))-mix(.70,.90,c.z);
    return heroSmaxC2(rhy,tri,.024);
  }
  if (mode==3) {
    // Continuous hopper terraces: a soft staircase in concentric square
    // radius, limited to the face interior rather than globally clipping.
    float size=mix(.63,.78,c.y);
    float inner=(a.y/size);
    float ph=hrTau*inner*mix(3.3,4.7,c.z);
    float stair=.30*(1.0-inner) + .023*sin(ph);
    float rim=1.0-smoothstep(.62,.97,inner);
    float terr=a.x-size+rim*stair;
    return heroSmaxC2(terr,a.x-size,.024)*.53;
  }
  // Monoclinic oblique crystal with genome-driven twin-law angle (38°..68°).
  float twinAng=mix(.66,1.19,c.w);
  float ct=cos(twinAng),st=sin(twinAng);
  vec3 p2=vec3(ct*p.x+st*p.y,-st*p.x+ct*p.y,p.z);
  vec3 n=vec3(.8855,.4646,0);
  vec3 nn=vec3(-.3894,.9211,0);
  float d1=heroSmaxC2(abs(dot(p,n))-mix(.76,.96,c.y),abs(dot(p,nn))-mix(.20,.28,c.z),.024);
  float d2=heroSmaxC2(abs(dot(p2,n))-mix(.68,.84,c.x),abs(dot(p2,nn))-mix(.20,.27,c.z),.024);
  d1=heroSmaxC2(d1,abs(p.z)-.50,.024);
  d2=heroSmaxC2(d2,abs(p2.z)-.48,.024);
  return heroSminC2(d1,d2,.055);
}

// Chord tracing uses the same family, dropping only the fine stair relief.
// The independent shard contours are exact miniatures of the selected habit.
float hrCrystalMacro(vec3 p,int mode,vec4 c,vec4 w,bool fine){
  if(mode==3&&!fine){
    vec3 a=hrSortAbs(p);
    return (a.x-mix(.63,.78,c.y))*.53;
  }
  return heroRegimeCrystal(p,mode,c,w);
}

float heroCrystalField(vec3 p,int mode,vec4 c,vec4 w,bool fine){
  float d=hrCrystalMacro(p,mode,c,w,fine);
  for(int j=0;j<5;j++){
    float k=float(j);
    float ph=k*2.39996323+2.0*c.x;
    vec3 center=vec3(1.12*cos(ph),.68*sin(ph)+.10*cos(w.y+k),
          .44*sin(k*1.72+c.z)+.09*sin(w.z+k));
    float radius=.154+.066*sin(k*2.15+5.0*c.w)*sin(k*2.15+5.0*c.w);
    vec3 q=p-center;
    float outside=(length(q)-1.67*radius)*.45;
    if(outside<d+.095){
      float a=ph;
      float sa=sin(a),ca=cos(a);
      q.xz=mat2(ca,sa,-sa,ca)*q.xz;
      d=heroSminC2(d,radius*hrCrystalMacro(q/radius,mode,c,w,fine),.08);
    }
    else d=min(d,outside);
  }
  return d;
}

vec3 heroRegimeCloudNoise(vec3 p,int mode,vec4 w) {
  if(mode==2) return hrSmokeCoords(p,vec4(.45,.22,.64,.1),w)*vec3(1.07,1.19,1.04);
  if(mode==3){
    float r=length(p.xy);
    float a=r>1e-4?atan(p.y,p.x):0.0;
    vec2 z=vec2(r-.77,p.z);
    float c=cos(w.z+a),s=sin(w.z+a);
    vec2 u=mat2(c,s,-s,c)*z;
    return vec3(p.xy/max(r,1e-4)*(u.x+.77),u.y);
  }
  return p;
}
`
