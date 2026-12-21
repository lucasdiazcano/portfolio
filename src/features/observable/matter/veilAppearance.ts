import { DoubleSide, ShaderMaterial } from 'three';

const filmVertex = /* glsl */ `
attribute float aWeight;
attribute float aKind;
attribute float aSeed;
varying vec3 vView,vNormal;
varying vec2 vUv;
varying float vWeight, vKind, vSeed;
void main() {
  vUv=uv; vWeight=aWeight; vKind=aKind; vSeed=aSeed;
  vec4 p=modelViewMatrix*vec4(position,1.);
  vView=p.xyz; vNormal=normalMatrix*normal;
  gl_Position=projectionMatrix*p;
}
`;

const filmFragment = /* glsl */ `
uniform float uTime,uAmount,uQuality;
varying vec3 vView,vNormal;
varying vec2 vUv;
varying float vWeight,vKind,vSeed;
void main() {
  vec3 nn=cross(dFdx(vView),dFdy(vView));
  vec3 n=dot(vNormal,vNormal)>1e-8 ? normalize(vNormal) : nn*inversesqrt(max(dot(nn,nn),1e-22));
  vec3 v=normalize(-vView);
  if(dot(n,v)<0.) n=-n;
  float c=clamp(dot(n,v),0.,1.);
  float s=1.-c;
  float s2=s*s;
  float dielectric=.0204+.9796*s2*s2*s;
  float gleam=smoothstep(.12,.96,dielectric);
  float cap=clamp(vKind,0.,1.);
  float x=vUv.x, y=clamp(vUv.y,0.,1.);
  float lane=mix(10.,19.,uQuality)*x+.61*sin(4.5*y+vSeed*7.)+
    .22*sin(8.*y+vSeed*13.+uTime*.35);
  float distanceToLine=abs(fract(lane+.5)-.5);
  float aa=clamp(fwidth(lane),.012,.48);
  float thread=(1.-smoothstep(.034-aa*.47,.086+aa*.47,distanceToLine));
  thread=mix(thread,.12,smoothstep(.18,.47,aa));
  float rib=.30+.70*pow(.5+.5*sin(12.*x+6.*y+vSeed*17.+.34*uTime),2.);
  float sky=.38+.62*abs(dot(n,normalize(vec3(-.48,.64,.60))));
  float shade=(.18+.82*sky)*(.70+.30*rib);
  float rootGlow=1.-smoothstep(.00,.25,y);
  vec3 ink=mix(vec3(.28,.143,.43),vec3(.77,.52,.91),clamp(.46*sky+.44*gleam+.30*cap,0.,1.));
  ink=mix(ink,vec3(1.,.04,.46),.80*rootGlow*(1.-cap));
  float scallop=.63+.37*sin(18.*x+5.*y+vSeed*24.);
  float lip=smoothstep(.68,.999,y)*scallop;
  float film=.028+.093*shade+.27*thread*shade+.13*gleam+(.11+.10*thread)*rootGlow;
  float dome=.065+.133*shade+.24*lip+.23*gleam*(.38+.62*scallop);
  float alpha=min(.52,mix(film,dome,cap)*sqrt(clamp(vWeight,0.,1.)))*uAmount;
  gl_FragColor=vec4(ink,alpha);
  #include <colorspace_fragment>
}
`;

const poolVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv=uv*2.-1.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const poolFragment = /* glsl */ `
uniform float uTime,uAmount;
varying vec2 vUv;
void main() {
  vec2 q=vUv;
  float r=length(q);
  float boundary=.86+.022*sin(4.*atan(q.y,q.x+.0001)+.31*uTime);
  float edge=max(fwidth(r),.012);
  float shape=1.-smoothstep(boundary-.075-edge,boundary+.025+edge,r);
  float inner=exp(-5.6*dot(q,q));
  float trace=.75+.25*sin(25.*r+1.4*sin(6.*q.x-3.*q.y)-1.7*uTime);
  float diffuse=.57+.43*inner;
  float nearRim=exp(-18.*abs(r-(boundary-.095)));
  vec3 light=mix(vec3(1.,.002,.23),vec3(1.,.15,.55),
    clamp(.56*inner+.25*trace*inner+.53*nearRim,0.,1.));
  gl_FragColor=vec4(light,shape*min(.95,diffuse*(.81+.15*trace)+.32*nearRim)*uAmount);
  #include <colorspace_fragment>
}
`;

export function createVeilAppearance(): {
  surface: ShaderMaterial;
  pool: ShaderMaterial;
  update(t:number,amount:number,quality:0|1):void;
  dispose():void;
} {
  const uniforms = {uTime:{value:0},uAmount:{value:1},uQuality:{value:1}};
  const opts = {uniforms, transparent:true, depthWrite:false, depthTest:true,
    side:DoubleSide, forceSinglePass:true, toneMapped:false};
  const surface = new ShaderMaterial({...opts, name:'Pigment veil scattering',
    vertexShader:filmVertex, fragmentShader:filmFragment});
  const pool = new ShaderMaterial({...opts, name:'Pigment meniscus',
    vertexShader:poolVertex, fragmentShader:poolFragment});
  return {surface,pool,
    update(t,amount,quality) {
      uniforms.uTime.value=Number.isFinite(t)?t%1024:0;
      uniforms.uAmount.value=Number.isFinite(amount)?Math.max(0,Math.min(1,amount)):0;
      uniforms.uQuality.value=quality===1?1:0;
    },
    dispose() {surface.dispose();pool.dispose();},
  };
}
