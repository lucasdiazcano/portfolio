/**
 * Procedural impact and recoil surface, local scene units and seconds.
 * One height-deformed shallow pool, a coherent recoil tongue, then a neck
 * pinch and three inertial drops. Kinematic, not a Navier–Stokes solution.
 * Cuff/neck topology changes are part of the implicit field, not opacity.
 */
export function liquidFieldGLSL(): string {
  return `
float lqSMin(float a, float b, float k){
  float h=max(k-abs(a-b),0.0)/max(k,0.0001);
  return min(a,b)-0.25*k*h*h;
}

float lqEllipsoid(vec3 p,vec3 radii){
  vec3 u=p/radii;
  float k0=length(u), k1=length(u/radii);
  // At the exact center the distance is approximately the shortest axis.
  return k0<0.0002 ? -min(radii.x,min(radii.y,radii.z)) : k0*(k0-1.0)/k1;
}

float lqTaper(vec3 p,vec3 a,vec3 b,float r0,float r1){
  vec3 d=b-a;
  float u=clamp(dot(p-a,d)/max(dot(d,d),0.00001),0.0,1.0);
  // Approximate tapered capsule. Small step factor compensates for taper.
  return (length(p-a-d*u)-mix(r0,r1,u))*0.72;
}

float lqRoundedPool(vec3 p,float radius,float halfHeight,float roundness){
  vec2 d=vec2(length(p.xz)-radius,abs(p.y)-halfHeight)+roundness;
  return min(max(d.x,d.y),0.0)+length(max(d,0.0))-roundness;
}

float lqWave(float r,float age,float speed,float width,float amp){
  float crest=speed*age+0.06;
  float d=(r-crest)/width;
  float mask=smoothstep(0.0,0.14,age)
     *(1.0-smoothstep(0.86,1.85,age));
  float d2=d-1.43;
  return amp*mask*(exp(-d*d)-0.49*exp(-d2*d2));
}

float liquidField(vec3 p,float t){
  float s=mod(t*1.11+0.71,4.55);
  vec2 impact=vec2(-0.115,0.037);
  vec2 fromImpact=p.xz-impact;
  float r=length(fromImpact);
  float rr=length(p.xz);
  float shore=1.0-smoothstep(0.49,0.72,rr);
  float wave=lqWave(r,s-0.88,0.53,0.073,0.122);
  wave+=lqWave(r,s-1.16,0.32,0.054,0.064);
  wave+=lqWave(length(p.xz-vec2(0.312,-0.208)),s-3.26,0.47,0.063,0.080);
  wave*=shore;
  // Quiet but non-static surface at the cycle seam. Motion is not a scale pulse.
  float fundamental=6.283185307179586/4.55;
  float residual=shore*(0.008*sin(11.0*p.x+fundamental*s)
                    *sin(10.0*p.z-2.0*fundamental*s)
                    +0.005*sin(15.0*rr-3.0*fundamental*s));
  float recoil=smoothstep(0.91,1.80,s)*(1.0-smoothstep(2.41,3.52,s));
  float top = wave+residual-0.033*recoil;
  float perimeter=0.695
    +0.021*sin(dot(p.xz,vec2(8.1,11.3))+fundamental*s)
    +0.014*sin(dot(p.xz,vec2(-13.2,6.0))-2.0*fundamental*s);
  float edge=smoothstep(0.48,0.73,rr);
  // Thin, rolled and uneven meniscus rather than a vertical cylinder wall.
  float halfDepth=max(0.042,0.080-0.030*edge+0.49*top);
  float roundness=min(0.051,0.93*halfDepth);
  float d=lqRoundedPool(vec3(p.x,p.y+0.695+0.016*edge-0.51*top,p.z),
                        perimeter,halfDepth,roundness)*0.62;


  // The impact launches a curved pocket of water along the expanding ripple.
  // A biased arc (rather than a synchronized ring of spikes) keeps a strong
  // negative space between the recoil tongue and the lower foaming lip.
  if(s>.93 && s<2.14){
    float age=s-.93;
    float riseC=smoothstep(0.,.36,age)*(1.-smoothstep(.42,1.21,age));
    float bias=clamp(dot(fromImpact,vec2(-.34,.94))/max(r,.01),-1.,1.);
    float crest=.17+.36*age;
    float edgeC=-.60+.34*riseC*(.5+.5*bias);
    float u=clamp((p.y+.61)/max(edgeC+.61,.015),0.,1.);
    float centerR=crest+.075*u*u+.026*sin(24.*p.x-16.*p.z-age*5.)*u;
    float wall=max(abs(r-centerR)-(.026-.011*u),max(-.68-p.y,p.y-edgeC));
    wall=max(wall,(-bias-.45)*.095);
    d=lqSMin(d,wall,.046*riseC+.003);
  }

  // Incoming drop: accelerates downward and widens when it joins the pool.
  if(s<1.13){
    float a=s/1.035;
    float a2=a*a;
    float y=0.88-1.65*a2;
    float squish=smoothstep(0.83,1.03,s);
    float rx=mix(0.121,0.188,squish);
    float ry=mix(0.148,0.076,squish);
    float fade=smoothstep(0.10,0.25,s); // grows into frame above its top edge
    float incoming=lqEllipsoid(p-vec3(impact.x-0.11*(1.0-a),y,impact.y),
       vec3(rx,ry,0.124+0.046*squish)*max(0.001,fade));
    d=lqSMin(d,incoming,0.091*smoothstep(0.79,0.97,s)+0.002);
  }

  if(s>0.95 && s<3.65){
    float rise=smoothstep(0.95,1.83,s);
    float release=smoothstep(2.13,2.52,s);
    float collapse=smoothstep(2.46,3.63,s);
    float depth=rise*(1.0-collapse);
    vec3 b0=vec3(impact.x,-0.630,impact.y);
    vec3 b1=vec3(-0.110+0.202*rise,-0.620+0.350*depth,0.023-0.050*rise);
    vec3 b2=vec3(-0.093+0.319*rise,-0.626+0.513*depth,0.023-0.098*rise);
    float r0=0.090+0.136*depth;
    float r1=(0.086+0.085*depth)*(1.0-0.43*collapse);
    float r2=(0.085+0.044*depth)*(1.0-0.45*collapse);
    float body=lqTaper(p,b0,b1,r0,r1);
    body=lqSMin(body,lqTaper(p,b1,b2,r1,r2),0.073);
    float sideGrowth=smoothstep(1.31,1.78,s)*(1.0-smoothstep(2.00,2.80,s));
    // A shorter curved shoulder peels sideways before the tall lobe pinches.
    // Its wide root remains part of the connected mass.
    if(sideGrowth>0.002){
      vec3 root=mix(b1,b2,0.43);
      vec3 rim=root+vec3(-0.064,0.083,0.223)*sideGrowth;
      vec3 lip=rim+vec3(-0.119,-0.057,0.061)*sideGrowth;
      float shoulder=lqTaper(p,root,rim,0.104,0.069*sideGrowth+0.008);
      shoulder=lqSMin(shoulder,lqTaper(p,rim,lip,0.073*sideGrowth+0.008,
                                      0.026*sideGrowth+0.007),0.032);
      body=lqSMin(body,shoulder,0.071);
    }
    d=lqSMin(d,body,0.11);

    // The upper bulb follows an inertial arc. Its joining neck shortens and
    // pinches where a rapidly shrinking radius can no longer span the gap.
    float after=max(s-2.39,0.0);
    float loft=0.332+0.89*after-1.76*after*after;
    vec3 bulb=vec3(0.279+0.225*after,loft,-0.103-0.091*after);
    bulb=mix(b2,bulb,0.31*rise+0.69*release);
    float exitFade=1.0-smoothstep(3.45,3.64,s);
    float bulbSize=max(0.001,(0.088+0.019*rise)*exitFade);
    float lobe=lqEllipsoid(p-bulb,vec3(1.05,1.25,0.91)*bulbSize);
    float stemLength=0.95*(1.0-release);
    vec3 stemTip=mix(b2,bulb,stemLength);
    float stemBase=(0.13+0.01*rise)*(1.0-0.45*release);
    float stemTipR=max(0.002,0.096*(1.0-release)*exitFade);
    float neck=lqTaper(p,b2,stemTip,stemBase,stemTipR);
    d=lqSMin(d,neck,0.065);
    float reentry=smoothstep(3.24,3.49,s)*(1.0-smoothstep(3.53,3.64,s));
    d=lqSMin(d,lobe,0.108*(1.0-release)+0.067*reentry+0.002);
  }

  // Smaller satellites: each ballistic piece has independent mass and rhythm.
  // They are omitted while below pool surface, rather than popping in air.
  if(s>1.61 && s<3.55){
    for(int i=0;i<3;i++){
      float f=float(i);
      float start=1.61+0.152*f;
      float dt=s-start;
      if(dt>0.0){
        float arc= -0.437 + (1.72+0.36*f)*dt - 1.86*dt*dt;
        float angle=1.21+f*2.245;
        vec2 side=vec2(cos(angle),sin(angle));
        vec2 xz=impact+side*(0.177+0.30*dt)+vec2(0.042*dt,-0.043*dt);
        float size=(0.047-0.008*f)*smoothstep(0.0,0.17,dt);
        if(size>0.0005 && arc>-0.75){
          vec3 radii=size*vec3(0.93,1.24+0.13*abs(1.72+0.36*f-3.72*dt),0.94);
          d=lqSMin(d,lqEllipsoid(p-vec3(xz.x,arc,xz.y),radii),0.013);
        }
      }
    }
  }
  return d;
}
`;
}
