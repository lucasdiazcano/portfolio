import {
  BufferAttribute, CustomBlending, GLSL3, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import type { MatterAtlas } from './matterAtlas';
import type { MatterChromophore } from './optics/materials/chromophore';

export const DESKTOP_GRAINS = 28_672;
export const COMPACT_GRAINS = 9_216;
const CLUSTERS = 16;
const TAU = Math.PI * 2;

// The field is prescribed, not a DEM contact solver. Two midpoint steps
// approximate advection; the same trajectory is sampled forward for streaks.
const VERTEX = /* glsl */ `
  uniform highp sampler3D uCurl3D;
  uniform highp sampler3D uVolumeNoise3D;
  uniform float uSeconds, uLayerAlpha, uPaletteMix, uCompact;
  uniform float uShutter, uFocusDist, uFocusRange, uBokehGain;
  uniform vec4 uFlow;
  uniform vec2 uLightShift, uViewport;
  uniform vec3 uGrainHotA, uGrainColdA, uGrainHotB, uGrainColdB;
  uniform vec3 uCenters[16];
  in vec4 aHome, aSeed;
  out vec2 vUV;
  out vec3 vColor;
  out vec3 vHighlight;
  out vec4 vOptics;
  out vec2 vScreenAxis;
  out float vAngle;
  vec4 grainCurl(vec3 p, float t) {
    return textureLod(uCurl3D, p*.28 + uFlow.xyz*.055
      + vec3(.37,.11,.82) + t*vec3(.010,.017,-.013),0.);
  }
  // Per-particle hue rotates in perceptual OKLab, not display RGB. Rescale
  // scene-linear luminance after clipping so it cannot add energy.
  vec3 grainHue(vec3 rgb,float angle) {
    vec3 lms=vec3(dot(rgb,vec3(.4122214708,.5363325363,.0514459929)),
                  dot(rgb,vec3(.2119034982,.6806995451,.1073969566)),
                  dot(rgb,vec3(.0883024619,.2817188376,.6299787005)));
    lms=pow(max(lms,vec3(0.)),vec3(1./3.));
    float L=dot(lms,vec3(.2104542553,.7936177850,-.0040720468));
    vec2 ab=vec2(dot(lms,vec3(1.9779984951,-2.4285922050,.4505937099)),
                 dot(lms,vec3(.0259040371,.7827717662,-.8086757660)));
    float c=cos(angle),s=sin(angle);
    ab=mat2(c,s,-s,c)*ab;
    vec3 v=L+vec3(.3963377774*ab.x+.2158037573*ab.y,
                    -.1055613458*ab.x-.0638541728*ab.y,
                    -.0894841775*ab.x-1.2914855480*ab.y);
    v=v*v*v;
    vec3 outRGB=max(vec3(0.),vec3(dot(v,vec3(4.0767416621,-3.3077115913,.2309699292)),
                    dot(v,vec3(-1.2684380046,2.6097574011,-.3413193965)),
                    dot(v,vec3(-.0041960863,-.7034186147,1.7076147010))));
    vec3 yw=vec3(.2126,.7152,.0722);
    return outRGB*dot(rgb,yw)/max(.001,dot(outRGB,yw));
  }
  vec3 trajectory(vec3 home,vec3 center,float t,float jam,float speed,float phase,out float shear) {
    float age=fract(t*speed+phase);
    float gust=sin(3.14159265*age);
    vec3 p=center+(home-center)*mix(1.42,.48,jam);
    // Coherent cluster translation and internal shear rather than five tubes.
    p+=(.09+.15*aHome.w)*vec3(sin(t*.91+phase),cos(t*.73+center.x),sin(t*.62+center.z));
    float h=(.32+.92*age)*(1.-.72*jam);
    shear=0.;
    for(int i=0;i<2;i++){
      vec3 v0=grainCurl(p,t).rgb*2.-1.;
      vec3 v1=grainCurl(p+.25*h*v0,t).rgb*2.-1.;
      shear+=.5*length(v1-v0);
      p+=.5*h*v1;
    }
    vec3 radial=normalize(center+vec3(.001));
    vec3 tangent=normalize(cross(vec3(.16,1.,.23),radial)+vec3(.001));
    float edge=smoothstep(.45,1.4,length(center));
    float eject=edge*(1.-jam)*uLayerAlpha;
    p+=eject*gust*((.28+.65*aSeed.y)*radial+.66*tangent*(age-.2));
    // Rare fast fragments follow a short, continuous orbital impulse.
    float fast=step(.99,aSeed.y);
    p+=fast*eject*.33*gust*tangent*sin(t*3.1+phase*6.2831853);
    return p;
  }
  vec2 ndc(vec4 p){return p.xy/max(.0001,p.w);}
  void main() {
    vec3 center=uCenters[gl_InstanceID%16];
    vec3 home=aHome.xyz;
    float phase=aSeed.x;
    float speed=(104.+floor(213.*phase))/1024.;
    float age=fract(uSeconds*speed+phase);
    float life=pow(max(0.,sin(3.14159265*age)),.65);
    float t=uSeconds;
    vec4 k1=grainCurl(home,t);
    vec4 field=textureLod(uVolumeNoise3D,home*.46+vec3(.37,.1,.82),.45);
    float clusterDensity=1.-smoothstep(.18,1.,length(home-center)/max(.01,aHome.w));
    float jam=smoothstep(.30,.70,mix(field.a,clusterDensity,.48))*(1.-smoothstep(.31,.79,k1.a));
    float sizeClass=aSeed.y;
    float framing=mix(1.,.82,uCompact);
    float shear,nextShear;
    vec3 q=trajectory(home,center,t,jam,speed,phase,shear)*framing;
    // The periodic age resets at zero opacity; avoid an artificial long streak there.
    float dt=.025;
    vec3 next=trajectory(home,center,t+dt,jam,speed,phase,nextShear)*framing;
    vec3 vel=(next-q)/dt;
    if(age+dt*speed>=1.)vel=vec3(0.);
    vec3 key=normalize(vec3(-.48+.21*uLightShift.x,.68+.16*uLightShift.y,.53));
    float shadow=textureLod(uVolumeNoise3D,(q+key*.21)*.46+vec3(.37,.1,.82),1.35).a;
    float lit=.28+.72*exp(-1.55*shadow);
    float tempMix=smoothstep(.28,.82,field.r+.35*aSeed.w);
    vec3 hot=mix(uGrainHotA,uGrainHotB,uPaletteMix),cold=mix(uGrainColdA,uGrainColdB,uPaletteMix);
    vec3 pigment=mix(cold,hot,tempMix);
    float hueOffset=(phase*2.-1.)*radians(15.+15.*clamp(shear,0.,1.));
    pigment=grainHue(pigment,hueOffset);
    vec3 neutral=vec3(dot(pigment,vec3(.2126,.7152,.0722)));
    vColor=mix(neutral,pigment,.75)*(.64+1.15*lit);
    vHighlight=mix(vec3(1.),hot/max(.08,dot(hot,vec3(.2126,.7152,.0722))),.32);
    vec4 v=modelViewMatrix*vec4(q,1.);
    vec4 clip=projectionMatrix*v;
    vec4 moved=projectionMatrix*modelViewMatrix*vec4(q+vel*uShutter*mix(1.,2.3,step(.99,sizeClass)),1.);
    vec2 screenDelta=(ndc(moved)-ndc(clip))*.5*uViewport;
    float speedPx=length(screenDelta);
    float perspective=abs(projectionMatrix[1][1])*.5*uViewport.y/max(.5,-v.z);
    // Four refined strata: razor-fine sparkling dust, crisp micro-grains,
    // occasional jewel-like facets, and thin fast exposure streaks.
    float radius=sizeClass<.72?mix(.0018,.0052,pow(sizeClass/.72,2.6)):
      sizeClass<.93?mix(.0052,.0105,(sizeClass-.72)/.21):
      sizeClass<.99?mix(.0105,.0185,(sizeClass-.93)/.06):.0065;
    float rBase=clamp(radius*perspective,.42,mix(4.2,3.0,uCompact));
    float coc=abs(-v.z-uFocusDist)/max(.65,uFocusRange);
    float rEff=rBase+min(mix(1.9,1.25,uCompact),coc*uBokehGain)*mix(.10,.68,smoothstep(.88,.99,sizeClass));
    float aspect=clamp(1.+speedPx/max(1.2,2.2*rEff),1.,mix(7.5,4.0,uCompact));
    vec2 up=speedPx>.0001?screenDelta/speedPx:vec2(0.,1.);
    vec2 right=vec2(up.y,-up.x);
    // Keep fast motion streaks thin and needle-like instead of wide ovals.
    float widthScale=mix(1.,.58,smoothstep(1.2,4.0,aspect));
    vec2 offset=(right*position.x*rEff*widthScale+up*position.y*rEff*aspect)*2./uViewport;
    gl_Position=clip+vec4(offset*clip.w,0.,0.);
    float envelope=1.-smoothstep(.82,1.24,length(q/vec3(1.92,1.26,1.18)));
    float energy=pow(rBase/rEff,1.8)/sqrt(aspect);
    float peripheral=smoothstep(.48,.98,length(q.xy/vec2(1.75,1.10)));
    float nearCamera=smoothstep(-.42,.60,uFocusDist+v.z);
    float core=mix(.82,1.,max(peripheral,nearCamera*.35));
    float grainMass=mix(.46,1.,smoothstep(.35,.90,sizeClass));
    float alpha=uLayerAlpha*life*envelope*energy*mix(.22,.98,pow(jam,.72))*(.68+.32*lit)*core*grainMass;
    alpha=max(alpha,uLayerAlpha*life*envelope*energy*core*smoothstep(.90,.99,sizeClass)*.85);
    vUV=position.xy;
    vOptics=vec4(min(alpha,.94),aSeed.z,smoothstep(.58,.86,sizeClass)+.72*jam,clamp(coc,0.,1.));
    vAngle=aSeed.w*6.2831853;
    vScreenAxis=up;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uThinFilmLUT;
  uniform vec2 uLightShift;
  uniform float uCompact;
  in vec2 vUV;
  in vec3 vColor;
  in vec3 vHighlight;
  in vec4 vOptics;
  in vec2 vScreenAxis;
  in float vAngle;
  out vec4 grainOutput;
  #define gl_FragColor grainOutput
  float hexDistance(vec2 p) {
    p=abs(p);
    return max(p.x*.8660254+p.y*.5,p.y)-.80;
  }
  void main() {
    if(vOptics.x<.001)discard;
    float c=cos(vAngle),s=sin(vAngle);
    vec2 p=mat2(c,-s,s,c)*vUV;
    float r=length(vUV);
    bool faceted=vOptics.z>mix(.62,.93,uCompact)&&vOptics.w<.72;
    float d=faceted?(uCompact>.5?mix(r-.88,abs(p.x)+abs(p.y)-1.,.46):hexDistance(p)):r-.90;
    float edge=1.-smoothstep(-.065-.18*vOptics.w,.045,d);
    if(edge<=0.)discard;
    vec3 n=normalize(vec3(vUV*.88,sqrt(max(.04,1.-r*r*.78))));
    if(faceted){
      float a=floor((atan(p.y,p.x)+3.14159265)/1.04719755)*1.04719755;
      vec2 face=vec2(cos(a),sin(a));
      vec2 local=mat2(c,s,-s,c)*face;
      n=normalize(mix(vec3(0.,0.,1.),vec3(local,.52),smoothstep(.16,.85,r)));
    }
    vec2 screenN=vec2(dot(n.xy,vec2(vScreenAxis.y,vScreenAxis.x)),dot(n.xy,vec2(-vScreenAxis.x,vScreenAxis.y)));
    n=normalize(vec3(screenN,n.z));
    vec3 l=normalize(vec3(-.48+.21*uLightShift.x,.68+.16*uLightShift.y,.73));
    vec3 h=normalize(l+vec3(0.,0.,1.));
    float diffuse=max(.0,dot(n,l));
    float spec=pow(max(.0,dot(n,h)),mix(48.,12.,vOptics.w));
    vec4 film=texture(uThinFilmLUT,vec2(clamp(n.z,.0,1.),vOptics.y));
    float rim=pow(1.-max(0.,n.z),2.)*film.a;
    float plane=faceted?smoothstep(.20,.85,r):0.;
    vec3 base=vColor*(.22+.92*diffuse);
    // Facet tint is drawn from the same spectral reflectance, not a
    // randomized rainbow. Concentrate the brightest response on edges.
    vec3 rgb=base+film.rgb*vHighlight*(spec*mix(7.5,1.5,vOptics.w)+rim*.95+plane*.38*film.a);
    float bokeh=mix(1.,.65+.35*smoothstep(.25,.79,r),vOptics.w);
    gl_FragColor=vec4(rgb,vOptics.x*edge*bokeh);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb*=gl_FragColor.a;
    // Bounded forward specular energy: the brightest near-focus faceted
    // glints remain visible without making the entire cluster additive.
    float sparkle=spec*edge*film.a*(1.-vOptics.w)*smoothstep(.70,1.,vOptics.z);
    gl_FragColor.rgb+=gl_FragColor.a*film.rgb*vHighlight*sparkle*.32;
  }
`;

export function geometryForGrains() {
  let seed = 0x6c82bb73;
  const rnd = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4_294_967_296;
  };
  const centers = Array.from({length: CLUSTERS}, (_,i) => {
    const y = 1 - 2*(i+.5)/CLUSTERS;
    const a = i * Math.PI*(3-Math.sqrt(5));
    const r = Math.sqrt(1-y*y);
    const shell = .30 + .65*Math.sqrt((i+.5)/CLUSTERS) + .04*rnd();
    return new Vector3(1.48*r*Math.cos(a)*shell, .91*y*shell, .94*r*Math.sin(a)*shell);
  });
  const homes = new Float32Array(DESKTOP_GRAINS*4);
  const seeds = new Float32Array(DESKTOP_GRAINS*4);
  for(let i=0;i<DESKTOP_GRAINS;i++){
    const center=centers[i%CLUSTERS];
    const radius=.22+.25*((i%CLUSTERS)/CLUSTERS);
    const z=2*rnd()-1, phi=TAU*rnd(), r=Math.cbrt(rnd())*radius;
    const xy=Math.sqrt(1-z*z);
    // Quantized, staggered close-packed seed with sub-cell jitter.
    const step=.023, iy=Math.round(r*z/step), iz=Math.round(r*xy*Math.sin(phi)/step);
    homes.set([center.x+step*(Math.round(r*xy*Math.cos(phi)/step)+.5*((iy+iz)&1))+(rnd()-.5)*step*.7,
      center.y+iy*step*.866+(rnd()-.5)*step*.7, center.z+iz*step*.816+(rnd()-.5)*step*.7,radius],i*4);
    seeds.set([rnd(),rnd(),rnd(),rnd()],i*4);
  }
  const geometry=new InstancedBufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.setAttribute('aHome',new InstancedBufferAttribute(homes,4));
  geometry.setAttribute('aSeed',new InstancedBufferAttribute(seeds,4));
  geometry.instanceCount=DESKTOP_GRAINS;
  return {geometry,centers};
}

export function createMatterGrains(atlas: MatterAtlas) {
  const {geometry,centers}=geometryForGrains();
  const lightShift=new Vector2(), flow=new Vector4(), viewport=new Vector4(), focus=new Vector3();
  const uniforms={
    uCurl3D:{value:atlas.curl3D},uVolumeNoise3D:{value:atlas.volumeNoise3D},uThinFilmLUT:{value:atlas.thinFilmLUT},
    uSeconds:{value:0},uFlow:{value:flow},uLightShift:{value:lightShift},uViewport:{value:new Vector2(1,1)},
    uShutter:{value:.14},uFocusDist:{value:6},uFocusRange:{value:.85},uBokehGain:{value:1.15},uCompact:{value:0},
    uLayerAlpha:{value:0},uPaletteMix:{value:0},uCenters:{value:centers},
    uGrainHotA:{value:new Vector3()},uGrainColdA:{value:new Vector3()},
    uGrainHotB:{value:new Vector3()},uGrainColdB:{value:new Vector3()},
  };
  const material=new ShaderMaterial({glslVersion:GLSL3,vertexShader:VERTEX,fragmentShader:FRAGMENT,uniforms,
    transparent:true,depthWrite:false,blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor,
    blendSrcAlpha:OneFactor,blendDstAlpha:OneMinusSrcAlphaFactor});
  const root=new Mesh(geometry,material);
  root.name='Matter macro granular aggregates';
  root.visible=false;root.frustumCulled=false;root.renderOrder=1;
  root.onBeforeRender=(renderer,_scene,camera)=>{
    renderer.getCurrentViewport(viewport);
    uniforms.uViewport.value.set(viewport.z,viewport.w);
    focus.setFromMatrixPosition(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    uniforms.uFocusDist.value=Math.max(.5,-focus.z-.12);
  };
  let disposed=false;
  return {root,update(seconds:number,weight:number,current:MatterChromophore,
    compact:boolean,lightX=0,lightY=0,pixelRatio=1,next:MatterChromophore=current,paletteMix=0){
    if(disposed)return;
    const granular=Math.max(0,Math.min(1,weight));
    root.visible=atlas.ready&&granular>.003;
    if(!root.visible)return;
    const t=Number.isFinite(seconds)?Math.max(0,seconds):0;
    geometry.instanceCount=compact?COMPACT_GRAINS:DESKTOP_GRAINS;
    uniforms.uSeconds.value=t%1024;
    uniforms.uCompact.value=compact?1:0;
    uniforms.uBokehGain.value=(compact?.52:.86)*Math.min(1.5,Math.max(.65,pixelRatio));
    uniforms.uLayerAlpha.value=granular*.88;
    uniforms.uGrainHotA.value.fromArray(current.grainHot);uniforms.uGrainColdA.value.fromArray(current.grainCold);
    uniforms.uGrainHotB.value.fromArray(next.grainHot);uniforms.uGrainColdB.value.fromArray(next.grainCold);
    uniforms.uPaletteMix.value=paletteMix;lightShift.set(lightX,lightY);
    flow.set(Math.sin(t*.31),Math.sin(t*.21),Math.cos(t*.27),Math.sin(t*.17));
  },dispose(){
    if(disposed)return;disposed=true;root.visible=false;root.removeFromParent();geometry.dispose();material.dispose();
  }};
}
