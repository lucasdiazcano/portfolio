import {
  BackSide, BoxGeometry, BufferAttribute, Color, Data3DTexture, GLSL3,
  Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh,
  PerspectiveCamera, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial,
  UnsignedByteType, Vector2,
} from 'three';
import { ease, mix } from './choreography';
import { oklchToLinear } from './matter/optics/materials/chromophore';
import { bakeNebulaAtlas, NEBULA_FIELD_SIZE, NEBULA_DUST_DESKTOP, nebulaBudget, nebulaRandom, nebulaPaletteAt } from './matter/nebulaBackgroundField';

export type CelestialMonument = {
  scene: Scene;
  camera: PerspectiveCamera;
  root: Group;
  update: (params: {
    tSec: number; dtSec?: number; w: number; h: number; dpr?: number; quality?: number;
    heroQuiet?: number; headerMatter?: boolean; homeBackdrop?: boolean; scrollProgress: number;
    filteredX: number; filteredY: number; url: string;
  }) => void;
  dispose: () => void;
};

const TAU=Math.PI*2;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const damp=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-k*dt));
const VOLUME_VERT= /* glsl */ `
out vec3 vP,vEye;
void main(){
  vP=position;
  vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const VOLUME_FRAG= /* glsl */ `
precision highp float;
precision highp sampler3D;
uniform sampler3D uField;
uniform float uTime,uFade,uTextBias;
uniform int uSteps;
uniform vec3 uDeep,uBody,uStream,uAccent;
in vec3 vP,vEye;
out vec4 nebulaOutput;
#define gl_FragColor nebulaOutput

// Each transverse shear has unit Jacobian determinant. The composition
// and its reverse share an exact inverse, keeping gas and dust in the
// same prescribed 3-D flow (not a fluid/plasma simulation).
vec3 shearFlow(vec3 q,float t){
  q.x+=.18*sin(3.3*q.y+2.2*q.z+t*.32)+.075*sin(8.1*q.y-3.7*q.z-t*.18);
  q.y+=.21*sin(2.9*q.z-2.8*q.x+t*.27)+.085*sin(6.7*q.x+4.1*q.z-t*.22);
  q.z+=.16*sin(3.4*q.x+2.9*q.y-t*.31);
  return q;
}
vec3 inverseFlow(vec3 q,float t){
  q.z-=.16*sin(3.4*q.x+2.9*q.y-t*.31);
  q.y-=.21*sin(2.9*q.z-2.8*q.x+t*.27)+.085*sin(6.7*q.x+4.1*q.z-t*.22);
  q.x-=.18*sin(3.3*q.y+2.2*q.z+t*.32)+.075*sin(8.1*q.y-3.7*q.z-t*.18);
  return q;
}
float lobe(vec3 p,vec3 c,vec3 scale){
  vec3 q=(p-c)/scale;return exp(-dot(q,q)*1.75);
}
float envelope(vec3 q,float t){
  q.y+=.24*q.x+.06*sin(q.x*4.+t*.19);
  float a=lobe(q,vec3(-.55,.10,-.18),vec3(.82,.58,.58));
  float b=lobe(q,vec3(.12,-.18,.09),vec3(.78,.63,.60));
  float c=lobe(q,vec3(.66,.19,-.08),vec3(.61,.54,.50));
  float d=lobe(q,vec3(-.11,.50,.01),vec3(.54,.55,.48));
  float voids=lobe(q,vec3(-.18,.12,.29),vec3(.42,.35,.47));
  float slit=lobe(q,vec3(.58,-.37,.22),vec3(.50,.18,.36));
  return max(0.,a*.75+b*.92+c*.66+d*.48-.65*voids-.34*slit);
}
vec4 fieldLookup(vec3 rest,float t){
  return texture(uField,rest*vec3(.44,.57,.49)+vec3(.49,.35,.61)+
    vec3(.014*sin(t*.079),.013*cos(t*.091),.010*sin(t*.067)));
}
float borderFade(vec3 p) {
  vec3 b=1.-smoothstep(vec3(.75),vec3(.995),abs(p)/vec3(1.45,1.13,1.05));
  return b.x*b.y*b.z;
}
float densityFromBulk(float bulk,vec4 n) {
  return smoothstep(.15,.74,bulk*(.38+1.34*n.r)+.16*(n.g-.5))*
    (.32+.68*smoothstep(.27,.74,n.r+.24*n.g+.12*n.b))*(1.-.35*smoothstep(.57,.82,n.a));
}
float densityAt(vec3 q,vec4 n,float t) {
  return densityFromBulk(envelope(q,t),n);
}
float sideQuiet(float x,float textBias){
  return mix(1.,mix(.25,1.,smoothstep(-.95,.28,x*textBias)),abs(textBias)*.78);
}

const vec3 extent=vec3(1.45,1.13,1.05);
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  if(uFade<.004)discard;
  vec3 rd=normalize(vP-vEye);
  vec3 safe=sign(rd)*max(abs(rd),vec3(.0001))+(1.-abs(sign(rd)))*.0001;
  vec3 near=min((-extent-vEye)/safe,(extent-vEye)/safe);
  vec3 far=max((-extent-vEye)/safe,(extent-vEye)/safe);
  float enter=max(0.,max(near.x,max(near.y,near.z)));
  float span=min(far.x,min(far.y,far.z))-enter;
  if(span<=0.)discard;
  float ds=span/float(uSteps),T=1.;
  vec3 C=vec3(0.);
  float offset=.19+.62*ign(gl_FragCoord.xy);
  vec3 key=normalize(vec3(-.55,.65,-.58));
  for(int i=0;i<32;i++){
    if(i>=uSteps||T<.035)break;
    vec3 p=vEye+rd*(enter+(float(i)+offset)*ds);
    float boundary=borderFade(p);
    if(boundary<.015)continue;
    vec3 q=inverseFlow(p,uTime);
    float bulk=envelope(q,uTime);
    if(bulk<.07)continue;
    vec4 n=fieldLookup(q,uTime);
    float rho=densityFromBulk(bulk,n)*boundary;
    if(rho<.004)continue;
    vec3 lightQ=q+.19*key;
    vec4 next=fieldLookup(lightQ,uTime);
    float nextRho=densityAt(lightQ,next,uTime);
    float lightT=exp(-2.75*(.76*nextRho+.24*max(.0,envelope(lightQ+.25*key,uTime))));
    float edge=smoothstep(.005,.24,rho-nextRho);
    float lane=smoothstep(.45,.79,n.g)*smoothstep(.32,.72,bulk);
    float hot=smoothstep(.26,.73,n.r+.30*n.b-.16*lane);
    float red=smoothstep(.18,.68,bulk*.43+n.r*.60);
    vec3 color=mix(uDeep,uBody,red*.86);
    color=mix(color,uStream,smoothstep(.26,.74,lightT)*(.33+.67*edge)*red);
    color=mix(color,uAccent,pow(hot,2.)*(.16+.84*edge)*lightT*(1.-.65*lane));
    float filaments=smoothstep(.50,.78,n.b)*smoothstep(.28,.57,n.r)*edge;
    color+=uAccent*filaments*.35;
    color=mix(color,uDeep,lane*.63);
    float sigma=rho*(4.5+3.3*lane);
    float opacity=1.-exp(-sigma*ds);
    C+=T*opacity*color;
    T*=1.-opacity;
  }
  float alpha=1.-T;
  if(alpha<.004)discard;
  float visibility=uFade*sideQuiet(vP.x/extent.x,uTextBias);
  gl_FragColor=vec4(C/max(alpha,.004),alpha*visibility);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const DUST_VERT= /* glsl */ `
precision highp sampler3D;
uniform sampler3D uField;
uniform float uTime,uFade,uTextBias,uDpr;
uniform vec2 uViewport;
in vec4 aHome,aSeed;
out vec2 vUV;
out float vAlpha,vTint,vSoft;

// Each transverse shear has unit Jacobian determinant. The composition
// and its reverse share an exact inverse, keeping gas and dust in the
// same prescribed 3-D flow (not a fluid/plasma simulation).
vec3 shearFlow(vec3 q,float t){
  q.x+=.18*sin(3.3*q.y+2.2*q.z+t*.32)+.075*sin(8.1*q.y-3.7*q.z-t*.18);
  q.y+=.21*sin(2.9*q.z-2.8*q.x+t*.27)+.085*sin(6.7*q.x+4.1*q.z-t*.22);
  q.z+=.16*sin(3.4*q.x+2.9*q.y-t*.31);
  return q;
}
vec3 inverseFlow(vec3 q,float t){
  q.z-=.16*sin(3.4*q.x+2.9*q.y-t*.31);
  q.y-=.21*sin(2.9*q.z-2.8*q.x+t*.27)+.085*sin(6.7*q.x+4.1*q.z-t*.22);
  q.x-=.18*sin(3.3*q.y+2.2*q.z+t*.32)+.075*sin(8.1*q.y-3.7*q.z-t*.18);
  return q;
}
float lobe(vec3 p,vec3 c,vec3 scale){
  vec3 q=(p-c)/scale;return exp(-dot(q,q)*1.75);
}
float envelope(vec3 q,float t){
  q.y+=.24*q.x+.06*sin(q.x*4.+t*.19);
  float a=lobe(q,vec3(-.55,.10,-.18),vec3(.82,.58,.58));
  float b=lobe(q,vec3(.12,-.18,.09),vec3(.78,.63,.60));
  float c=lobe(q,vec3(.66,.19,-.08),vec3(.61,.54,.50));
  float d=lobe(q,vec3(-.11,.50,.01),vec3(.54,.55,.48));
  float voids=lobe(q,vec3(-.18,.12,.29),vec3(.42,.35,.47));
  float slit=lobe(q,vec3(.58,-.37,.22),vec3(.50,.18,.36));
  return max(0.,a*.75+b*.92+c*.66+d*.48-.65*voids-.34*slit);
}
vec4 fieldLookup(vec3 rest,float t){
  return texture(uField,rest*vec3(.44,.57,.49)+vec3(.49,.35,.61)+
    vec3(.014*sin(t*.079),.013*cos(t*.091),.010*sin(t*.067)));
}
float borderFade(vec3 p) {
  vec3 b=1.-smoothstep(vec3(.75),vec3(.995),abs(p)/vec3(1.45,1.13,1.05));
  return b.x*b.y*b.z;
}
float densityFromBulk(float bulk,vec4 n) {
  return smoothstep(.15,.74,bulk*(.38+1.34*n.r)+.16*(n.g-.5))*
    (.32+.68*smoothstep(.27,.74,n.r+.24*n.g+.12*n.b))*(1.-.35*smoothstep(.57,.82,n.a));
}
float densityAt(vec3 q,vec4 n,float t) {
  return densityFromBulk(envelope(q,t),n);
}
float sideQuiet(float x,float textBias){
  return mix(1.,mix(.25,1.,smoothstep(-.95,.28,x*textBias)),abs(textBias)*.78);
}

void main(){
  vec3 q=aHome.xyz;
  vec3 p=shearFlow(q,uTime);
  p+=aHome.w*.045*vec3(sin(aSeed.z*6.283+uTime*.32),cos(aSeed.y*6.283-uTime*.19),sin(aSeed.x*6.283-uTime*.25));
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vec4 clip=projectionMatrix*mv;
  vec3 localEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  vec3 viewDirection=normalize(localEye-p);
  vec3 front=inverseFlow(p+.27*viewDirection,uTime);
  float attenuation=exp(-2.8*densityAt(front,fieldLookup(front,uTime),uTime));
  float dens=densityAt(q,fieldLookup(q,uTime),uTime);
  float edge=borderFade(p);
  float silhouette=1.-smoothstep(1.1,1.40,length(q/vec3(1.0,.88,.82)));
  float radius=mix(.46,1.32,pow(aSeed.x,3.2))*uDpr;
  float soft=clamp(abs(p.z-.10)*.95,0.,1.);
  float effective=radius*(1.+soft*.70);
  float energy=radius*radius/(effective*effective);
  vec2 displacement=position.xy*effective*2./uViewport;
  gl_Position=clip+vec4(displacement*clip.w,0.,0.);
  float flicker=.80+.20*sin(uTime*.57+aSeed.w*6.283);
  vAlpha=uFade*sideQuiet(clip.x/max(.001,clip.w),uTextBias)*edge*silhouette*
    mix(.14,.55,aSeed.x)*energy*flicker*attenuation*(.28+.72*smoothstep(.04,.58,dens));
  vUV=position.xy;vTint=aSeed.z;vSoft=soft;
}
`;
const DUST_FRAG= /* glsl */ `
in vec2 vUV;
in float vAlpha,vTint,vSoft;
out vec4 dustOutput;
#define gl_FragColor dustOutput
void main(){
  float r=dot(vUV,vUV);
  if(r>1.)discard;
  float g=exp(-r*mix(6.2,3.6,vSoft))*(1.-smoothstep(.54,1.,r));
  float alpha=g*vAlpha;
  if(alpha<.002)discard;
  vec3 light=mix(vec3(.79,.84,.91),vec3(.98,.98,1.),vTint*.50);
  gl_FragColor=vec4(light,alpha);
  #include <colorspace_fragment>
}
`;

function dustGeometry(){
  const random=nebulaRandom(0x40cb63b1),homes=new Float32Array(NEBULA_DUST_DESKTOP*4),
    seeds=new Float32Array(NEBULA_DUST_DESKTOP*4);
  for(let i=0;i<NEBULA_DUST_DESKTOP;i++){
    const angle=random()*TAU,z=random()*2-1,planar=Math.sqrt(1-z*z);
    const r=Math.cbrt(random()),x=Math.cos(angle)*planar*r,y=Math.sin(angle)*planar*r;
    const offset=i*4;
    homes.set([x*1.34,y*.89-.19*x,z*r*.88,random()],offset);
    seeds.set([random(),random(),random(),random()],offset);
  }
  const g=new InstancedBufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));
  g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('aHome',new InstancedBufferAttribute(homes,4));
  g.setAttribute('aSeed',new InstancedBufferAttribute(seeds,4));
  g.instanceCount=NEBULA_DUST_DESKTOP;
  return g;
}

/** Independent two-draw-call background. The home hero and legacy matter
 * composition have separate scenes; this module never edits their materials. */
export function createCelestialMonument(): CelestialMonument {
  const scene=new Scene();
  const camera=new PerspectiveCamera(42,1,.1,100);
  camera.position.set(0,0,15.5);
  const root=new Group();root.name='Background / obscured ember nebula';scene.add(root);
  const field=new Data3DTexture(bakeNebulaAtlas(),NEBULA_FIELD_SIZE,NEBULA_FIELD_SIZE,NEBULA_FIELD_SIZE);
  field.format=RGBAFormat;field.type=UnsignedByteType;field.minFilter=LinearFilter;field.magFilter=LinearFilter;
  field.wrapS=RepeatWrapping;field.wrapT=RepeatWrapping;field.wrapR=RepeatWrapping;
  field.unpackAlignment=1;field.needsUpdate=true;
  const time={value:0},fade={value:0},textBias={value:1},shared={uField:{value:field},
    uTime:time,uFade:fade,uTextBias:textBias};
  const box=new BoxGeometry(2.90,2.26,2.10);
  const volumeMat=new ShaderMaterial({glslVersion:GLSL3,uniforms:{
    ...shared,uSteps:{value:24},uDeep:{value:new Color('#080812')},uBody:{value:new Color('#1a1339')},
    uStream:{value:new Color('#4b4488')},uAccent:{value:new Color('#78bba8')},
  },vertexShader:VOLUME_VERT,fragmentShader:VOLUME_FRAG,side:BackSide,
    transparent:true,depthTest:false,depthWrite:false,toneMapped:true});
  const volume=new Mesh(box,volumeMat);volume.name='Ray-integrated gas and obscuring lanes';volume.renderOrder=1;
  const dustGeo=dustGeometry();
  const dustMat=new ShaderMaterial({glslVersion:GLSL3,uniforms:{...shared,uDpr:{value:1},uViewport:{value:new Vector2(1,1)}},
    vertexShader:DUST_VERT,fragmentShader:DUST_FRAG,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const dust=new Mesh(dustGeo,dustMat);dust.frustumCulled=false;dust.renderOrder=2;dust.name='Translucent entrained dust motes';
  root.add(volume,dust);
  let disposed=false,aspect=-1,started=false,bgX=0,bgY=0,bgScale=1,bgFade=0,lastPalette=-1;
  const update:CelestialMonument['update']=({
    tSec,dtSec=1/60,w,h,dpr=1,quality=1,heroQuiet=0,headerMatter=false,homeBackdrop=false,scrollProgress,filteredX,filteredY,url,
  })=>{
    if(disposed)return;
    root.visible=!headerMatter||homeBackdrop;
    if(!root.visible)return;
    const dt=clamp(dtSec,.001,.064),t=Number.isFinite(tSec)?tSec:0,mobile=w<680;
    const projects=url.includes('/projects'),blog=url.includes('/blog'),profile=url.includes('/profile');
    const scroll=clamp(scrollProgress,0,1),scrollT=ease(clamp((scroll-.06)/.26,0,1));
    const tx=homeBackdrop?(mobile?0:-.55):mobile?0:projects?-2.75:profile?2.75:blog?-1.85:2.65;
    const ty=(scroll-.3)*-1.25+Math.sin(t*.15)*.13+(homeBackdrop?(mobile?-.50:-.15):0);
    const ts=(homeBackdrop?(mobile?3.30:4.50):(mobile?3.15:3.85))-scroll*.38;
    const tf=homeBackdrop?mix(mobile?.48:.65,.29,scrollT)*(1-.16*clamp(heroQuiet,0,1)):mix(mobile?.53:.87,.35,scrollT)*(1-.78*clamp(heroQuiet,0,1));
    if(!started){bgX=tx;bgY=ty;bgScale=ts;bgFade=tf;started=true;}
    bgX=damp(bgX,tx+filteredX*.5,2.7,dt);bgY=damp(bgY,ty-filteredY*.30,2.7,dt);
    bgScale=damp(bgScale,ts,2.7,dt);bgFade=damp(bgFade,tf,3.6,dt);
    const a=w/Math.max(1,h);
    if(Math.abs(aspect-a)>1e-4){aspect=a;camera.aspect=a;camera.updateProjectionMatrix();}
    root.position.set(bgX,bgY,-1.6-scroll*1.2);
    root.scale.setScalar(bgScale);
    root.rotation.set(.12+.09*Math.sin(t*.08)+filteredY*.14,.18*Math.sin(t*.057)+filteredX*.20+scroll*.38,
      -.22+.095*Math.cos(t*.07));
    // Update only the optical colors at 20 Hz. Geometry, density and particle
    // paths remain untouched and the palette interpolation has no hard cuts.
    const paletteTick=Math.floor(t*20);
    if(paletteTick!==lastPalette){
      lastPalette=paletteTick;
      const palette=nebulaPaletteAt(t);
      for(let j=0;j<3;j++){
        const band=palette.bands[j],color=oklchToLinear(band.l,band.c,band.h,[1.1,1.30,1.55][j]);
        const uniform=[volumeMat.uniforms.uBody,volumeMat.uniforms.uStream,volumeMat.uniforms.uAccent][j];
        uniform.value.setRGB(...color);
      }
    }
    const budget=nebulaBudget(mobile,quality,homeBackdrop);
    volumeMat.uniforms.uSteps.value=budget.steps;
    dustGeo.instanceCount=budget.particles;
    time.value=t;fade.value=bgFade;textBias.value=homeBackdrop?(mobile?0:.50):mobile?0:(projects||blog?-1:1);
    dustMat.uniforms.uDpr.value=dpr;
    dustMat.uniforms.uViewport.value.set(Math.max(1,w*dpr),Math.max(1,h*dpr));
  };
  return {scene,camera,root,update,dispose(){
    if(disposed)return;disposed=true;root.visible=false;root.clear();
    box.dispose();dustGeo.dispose();volumeMat.dispose();dustMat.dispose();field.dispose();
  }};
}
