import { BackSide, BoxGeometry, Color, Group, Mesh, ShaderMaterial } from 'three';

const vertexShader = `
varying vec3 vLocal,vEye;
void main(){
  vLocal=position;
  vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;

const fragmentShader = `
uniform float uTime,uAmount;
uniform int uSteps,uDetail;
uniform vec3 uInk,uBlue,uCyan,uLavender;
varying vec3 vLocal,vEye;
const vec3 extent=vec3(1.57,1.13,.82);

float hash3(vec3 p) {
  p=fract(p*.1031);
  p+=dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p) {
  vec3 q=floor(p),f=fract(p);
  f=f*f*(3.0-2.0*f);
  float a=mix(hash3(q),hash3(q+vec3(1,0,0)),f.x);
  float b=mix(hash3(q+vec3(0,1,0)),hash3(q+vec3(1,1,0)),f.x);
  float c=mix(hash3(q+vec3(0,0,1)),hash3(q+vec3(1,0,1)),f.x);
  float d=mix(hash3(q+vec3(0,1,1)),hash3(q+vec3(1,1,1)),f.x);
  return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);
}

// Two sheared, nonconcentric ribbons over a clear center. The broad box envelope
// is conservative for fine details: the noise can only erode existing density.
// The inverse warp is artistic advection, not a physical fluid solver.
vec3 ribbons(vec3 p,float t) {
  float x=p.x;
  float drift=sin(4.2*x-1.03*t+.8*p.z);
  float lead=.41-.82*x*x-.12*x+.13*drift;
  float depth=.26*sin(3.4*x+.61*t)-.15*x;
  float q=p.y-lead+.13*p.z*sin(4.0*x+t*.45);
  float k=p.z-depth;
  float billow=.5+.5*sin(8.5*x+3.4*k-.29*t);
  float fold=.5+.5*sin(15.7*x-3.1*k+.35*t);
  float spread=.10+.17*smoothstep(-.68,.53,x)+.11*billow+.045*fold;
  q+=.055*sin(11.*x+7.*k-t*.28);
  float main=(1.0-smoothstep(.024,spread,abs(q)))*
             (1.0-smoothstep(.17,.81,abs(k)));
  float drag=.52*sin(3.1*x+.7)+.12*sin(8.5*x+p.z*2.0-.72*t);
  float trace=p.y-(-.36+.49*x+drag*.52+.18*p.z);
  float turn=.5+.5*sin(12.2*x-4.82*p.z+t*.31);
  float curl=(1.0-smoothstep(.032,.26+.11*turn,abs(trace)))*
             (1.0-smoothstep(.13,.73,abs(p.z+.43-.17*sin(x*5.0+t*.44))))*
             smoothstep(.08,.60,x);
  float tear=.6+.4*smoothstep(-.2,.7,sin(7.0*x+2.4*k-t*.31));
  float split=1.0-smoothstep(.025,.109,abs(q+.15+.065*sin(7.9*x-t*.96)));
  split*=(1.0-smoothstep(.08,.37,abs(k-.20)))*(1.0-smoothstep(-.40,.18,x));
  float hollow=smoothstep(.37,.70,length((p.xy-vec2(-.025,-.28))*vec2(.98,1.14)));
  vec3 edge=1.0-smoothstep(vec3(.73),vec3(.997),abs(p));
  return vec3((main*tear+.82*curl+.52*split)*hollow*edge.x*edge.y*edge.z,
              q, k);
}

void main(){
  vec3 ray=normalize(vLocal-vEye),sgn=sign(ray);
  vec3 safe=sgn*max(abs(ray),vec3(.0001))+(1.0-abs(sgn))*.0001;
  vec3 a=(-extent-vEye)/safe,b=(extent-vEye)/safe;
  vec3 lo=min(a,b),hi=max(a,b);
  float t0=max(0.0,max(max(lo.x,lo.y),lo.z));
  float span=min(min(hi.x,hi.y),hi.z)-t0;
  if(span<=0.0 || uAmount <=.002) discard;
  float ds=span/float(uSteps),t=uTime*.37,T=1.0;
  vec3 radiance=vec3(0.0);
  for(int i=0;i<14;i++){
    if(i>=uSteps || T<.022) break;
    vec3 p=(vEye+ray*(t0+(float(i)+.5)*ds))/extent;
    vec3 band=ribbons(p,t);
    if(band.x<.003) continue;
    vec3 v=p*vec3(5.7,7.4,5.4);
    v.x+=.74*sin(3.3*p.z-2.8*p.y+t);
    v.y+=.81*sin(2.8*p.x+2.0*p.z-t);
    v.z+=.56*sin(3.9*p.x-p.y+t*.57);
    float coarse=noise3(v+t*vec3(.38,-.27,.18));
    float grain=.59;
    if(uDetail>0)grain=noise3(v*2.04+vec3(-.13*t,.32*t,1.3));
    float veins=1.0-abs(2.0*grain-1.0);
    float erosion=smoothstep(.24,.78,coarse*.82+.18*grain);
    float sigma=4.55*uAmount*band.x*(.15+.85*erosion);
    float a=1.0-exp(-sigma*ds);
    // Transmittance is the optical attenuation. One geometry-dependent lit lip
    // approximates key lighting without an extra shadow march or render target.
    float lip=smoothstep(-.045,.125,band.y)*smoothstep(.12,.73,coarse);
    float light=band.x*.60;
    if(uDetail>0)light+=.70*ribbons(p+vec3(-.12,.26,.18),t).x;
    float occluded=exp(-light*(.44+.62*(1.0-lip)));
    float cold=smoothstep(-.52,.64,-p.x+.28*p.z);
    vec3 blue=mix(uInk,uBlue,.28+.53*coarse);
    vec3 edge=mix(uLavender,uCyan,cold);
    vec3 source=mix(blue,edge,lip*(.42+.26*veins))*(.42+.58*occluded);
    radiance+=T*a*source;
    T*=1.0-a;
  }
  float alpha=1.0-T;
  if(alpha<.003) discard;
  gl_FragColor=vec4(radiance/alpha,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createBackgroundInk() {
  const root=new Group();
  root.name='Matter / background ink aurora';
  root.visible=false;
  const geometry=new BoxGeometry(3.14,2.26,1.64);
  const uniforms={
    uTime:{value:0},uAmount:{value:0},uSteps:{value:9},uDetail:{value:0},
    uInk:{value:new Color('#071226')},uBlue:{value:new Color('#263e79')},
    uCyan:{value:new Color('#4586ad')},uLavender:{value:new Color('#6a568d')},
  };
  const material=new ShaderMaterial({uniforms,vertexShader,fragmentShader,side:BackSide,
    transparent:true,depthWrite:false,toneMapped:true});
  const mesh=new Mesh(geometry,material);
  mesh.name='Bounded indigo ink';
  mesh.renderOrder=1;
  root.add(mesh);
  let disposed=false;
  return {
    root,
    update(t:number,amount:number,quality:0|1,compact=false){
      if (disposed) return;
      const opacity=Number.isFinite(amount) ? Math.min(1,Math.max(0,amount)) : 0;
      root.visible=opacity>.002;
      if(!root.visible) return;
      const now=Number.isFinite(t) ? t : 0;
      uniforms.uTime.value=now;
      uniforms.uAmount.value=opacity;
      const detail=quality===1&&!compact;
      uniforms.uSteps.value=detail ? 14 : 9;
      uniforms.uDetail.value=detail ? 1 : 0;
      mesh.rotation.set(-.10,.20+.11*Math.sin(now*.26),-.22+.025*Math.sin(now*.32));
    },
    dispose(){
      if(disposed)return;
      disposed=true;root.visible=false;root.clear();
      geometry.dispose();material.dispose();
    },
  };
}
