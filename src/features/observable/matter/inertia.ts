/**
 * Thin-film impact model in local scene units and phase seconds.
 * lqInertia(p, sourceXZ, phase, meanPoolTop) is a signed-distance bound to
 * the crown, its attached recoil ligament, and the separated droplet.
 * Positive > surface, negative < surface. Returns 4 when inactive.
 * Art-directed inertial and capillary approximations, not a fluid solve.
 */
export function liquidInertiaGLSL(): string {
  return `
float lqInertia(vec3 p,vec2 source,float phase,float poolTop){
  vec2 xz=p.xz-source;
  float y=p.y-poolTop;
  if(y < -.09 || y>.89 || abs(xz.x)>.89 || abs(xz.y)>.85) return 4.0;
  float d=4.0;
  float age=phase-.91;
  if(age>0.0 && age<1.22){
    // Initial radial momentum feeds a decelerating capillary ring.
    float scale=smoothstep(.0,.16,age)*(1.0-smoothstep(.70,1.22,age));
    float radial=.125+.57*age-.19*age*age;
    vec2 q=xz*vec2(.91,1.095);
    float r=length(q), invR=1.0/max(r,.015);
    vec2 v=q*invR;
    float bias=smoothstep(-.86,.69,dot(v,vec2(-.36,.933)));
    float c3=4.*v.x*v.x*v.x-3.*v.x;
    float s3=3.*v.y-4.*v.y*v.y*v.y;
    float c5=16.*pow(abs(v.x),4.)*v.x-20.*v.x*v.x*v.x+5.*v.x;
    float c7=c3*(8.*pow(abs(v.x),4.)-8.*v.x*v.x+1.)
             -(8.*v.x*v.x*v.x*v.y-4.*v.x*v.y)*s3;
    float ripple=.71+.18*c3*cos(1.4*age)-.13*s3*sin(1.4*age)+.11*c5+.08*c7;
    // Ejected lip approximates gravity after launch, modulated by the
    // impact direction and the capillary restoring envelope.
    float H=max(.003,(.85*age-.49*age*age)*scale*ripple*(.32+.81*bias));
    float u=clamp((y+.018)/(H+.018),0.0,1.0);
    float wallR=radial+(.044+.17*H)*u*u
      +(.025*c3+.013*c5+.009*c7)*u*u;
    wallR-=.026*exp(-90.*(u-.45)*(u-.45))*bias;
    // Fixed first-order sheet volume V proportional to r H thickness.
    // The contact flare length is proportional to sheet thickness; the
    // shallow apparent contact angle is an authored boundary condition.
    float slab=clamp(.0014/max(.031,radial*(H+.052)),.0065,.033)*scale;
    float contact=1.0-smoothstep(0.0,.060,max(y,0.0));
    float bead=.011*scale*smoothstep(.72,1.0,u)*(.65+.35*bias);
    float halfWidth=slab*(.66+.49*contact)+bead;
    float crown=max(abs(r-wallR)-halfWidth,max(-.040-y,y-H));
    // One natural opening on the low side, not a synchronized crown of spikes.
    crown=max(crown,(-.72-dot(v,vec2(-.36,.933)))*.076);
    d=min(d,crown*.72);
  }

  const float pinch=2.19;
  if(phase>1.10 && phase<3.15){
    float launch=smoothstep(1.10,1.75,phase);
    float recoil=1.0-smoothstep(2.02,2.84,phase);
    float ageAfter=max(0.0,phase-pinch);
    float H=(.04+.51*launch)*(.47+.53*recoil);
    float neckRise=H*(1.0-smoothstep(2.06,2.68,phase));
    float u=clamp((y+.019)/max(neckRise,.025),0.0,1.0);
    vec2 line=vec2(.016,.008)+vec2(.260,-.113)*launch*u*u
                 +vec2(-.040,.060)*(u*(1.0-u));
    float remain=clamp((pinch-phase)/.37,0.0,1.0);
    float throat=pow(remain,.6666667);
    float base=.038*exp(-5.9*u);
    float invNeck=1.0-smoothstep(.0,.24,abs(u-.71));
    float radius=(.019+.018*(1.0-u)+base)
      *(1.0-invNeck*(1.0-throat))*(.38+.62*launch);
    float tube=max(length(xz-line)-max(radius,.002),
                    max(-.027-y,y-neckRise-.004))*.64;
    if(phase<2.74) d=min(d,tube+smoothstep(2.46,2.74,phase)*.045);

    // Ballistic trajectory starts where the neck would let go. The droplet
    // remains a rounded oblate/prolate component and shrinks only on reentry.
    float ballY=mix(neckRise,.405,smoothstep(1.87,pinch,phase));
    ballY+=.57*ageAfter-1.41*ageAfter*ageAfter;
    vec2 ballXZ=vec2(.269,-.106)*launch+vec2(.206,-.091)*ageAfter;
    float ballFade=smoothstep(1.55,1.96,phase)*(1.0-smoothstep(2.97,3.12,phase));
    if(ballFade>.004){
      vec3 e=vec3(xz.x-ballXZ.x,y-ballY,xz.y-ballXZ.y);
      float stretch=.90+.39*abs(.57-2.82*ageAfter);
      vec3 rad=max(.002,.050*ballFade)*vec3(inversesqrt(stretch),stretch,inversesqrt(stretch));
      float ell=(length(e/rad)-1.0)*min(rad.x,rad.y);
      float k=.023*(1.0-smoothstep(2.09,2.22,phase));
      float h=max(k-abs(d-ell),0.0)/max(k,.0001);
      d=min(d,ell)-.25*k*h*h;
    }
  }
  return d;
}
`;
}
