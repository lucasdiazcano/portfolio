import { liquidInertiaGLSL } from './inertia';

/**
 * Procedural impact and recoil surface, local scene units and seconds.
 * One height-deformed shallow pool, a coherent recoil tongue, then a neck
 * pinch and three inertial drops. Kinematic, not a Navier–Stokes solution.
 * Cuff/neck topology changes are part of the implicit field, not opacity.
 */
export function liquidFieldGLSL(): string {
  return `
${liquidInertiaGLSL()}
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

float liquidField(vec3 p,float t){
  float s=mod(t*1.11+0.71,4.55);
  vec2 impact=vec2(-0.115,0.037);
  float rr=length(p.xz);
  float shore=1.-smoothstep(.49,.72,rr);
  const float meanTop=-.623;
  const float bottom=-.690;
  float wave=p.y<-.48 ? .43*rippleHeight(p.xz) : 0.;
  float fundamental=6.283185307179586/4.55;
  float perimeter=.701+.012*sin(dot(p.xz,vec2(8.1,11.3))+fundamental*s);
  float edge=smoothstep(.52,.71,rr);
  float top=meanTop-.006*edge+wave + .002*shore*sin(13.*p.x+10.*p.z-fundamental*s);
  float halfDepth=max(.003,.5*(top-bottom));
  float roundness=min(.024,.95*halfDepth);
  float d=lqRoundedPool(vec3(p.x,p.y-(bottom+halfDepth),p.z),
                        perimeter,halfDepth,roundness)*.67;
  d=lqSMin(d,lqInertia(p,impact,s,meanTop),.014);

  // Incoming drop: accelerates downward and widens when it joins the pool.
  if(s<1.13){
    float a=s/1.035;
    float a2=a*a;
    float y=.788-1.52*a2;
    float squish=smoothstep(0.83,1.03,s);
    float rx=mix(0.121,0.188,squish);
    float ry=mix(0.148,0.076,squish);
    float fade=smoothstep(0.10,0.25,s); // grows into frame above its top edge
    float incoming=lqEllipsoid(p-vec3(impact.x-0.11*(1.0-a),y,impact.y),
       vec3(rx,ry,0.124+0.046*squish)*max(0.001,fade));
    d=lqSMin(d,incoming,0.091*smoothstep(0.79,0.97,s)+0.002);
  }

  // Smaller satellites: each ballistic piece has independent mass and rhythm.
  // They are omitted while below pool surface, rather than popping in air.
  if(s>1.61 && s<2.95){
    for(int i=0;i<2;i++){
      float f=float(i);
      float start=1.61+0.152*f;
      float dt=s-start;
      if(dt>0.0){
        float arc= -0.437 + (1.72+0.36*f)*dt - 1.86*dt*dt;
        float angle=1.21+f*2.245;
        vec2 side=vec2(cos(angle),sin(angle));
        vec2 xz=impact+side*(0.177+0.30*dt)+vec2(0.042*dt,-0.043*dt);
        float size=(0.027-0.005*f)*smoothstep(0.0,0.17,dt);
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
