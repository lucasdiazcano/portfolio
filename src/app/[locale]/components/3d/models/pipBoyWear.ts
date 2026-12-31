import { Color, MeshStandardMaterial, ShaderChunk } from 'three';

export const WEAR_PROGRAM='pip-enamel-wear-r182-v1';
export const EXPOSED_ALLOY_SRGB='#aeb7ad';
export const ALLOY_ROUGHNESS=.45;
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const fract=(v:number)=>v-Math.floor(v);
type XYZ=readonly [number,number,number];
/** CPU mirror for deterministic, local-coordinate wear coverage tests. */
function hash(i:XYZ){
  const p=[fract(i[0]*.1031),fract(i[1]*.11369),fract(i[2]*.13787)];
  const d=p[0]*(p[2]+19.19)+p[1]*(p[0]+19.19)+p[2]*(p[1]+19.19);
  return fract((p[0]+p[1]+2*d)*(p[2]+d));
}
function noise(p:XYZ){
  const i=p.map(Math.floor),f=p.map((v,j)=>v-i[j]).map(v=>v*v*(3-2*v));
  const h=(a:number,b:number,c:number)=>hash([i[0]+a,i[1]+b,i[2]+c]);
  return mix(mix(mix(h(0,0,0),h(1,0,0),f[0]),mix(h(0,1,0),h(1,1,0),f[0]),f[1]),mix(mix(h(0,0,1),h(1,0,1),f[0]),mix(h(0,1,1),h(1,1,1),f[0]),f[1]),f[2]);
}
export function wearCoverage(p:XYZ,exposure:number,footprint:number){
  const gate=smooth(.04,.29,exposure);if(gate===0)return 0;
  const coarse=mix(noise([p[0]*7.4+3.1,p[1]*7.4-5.2,p[2]*7.4+1.7]),.5,smooth(.45,1.2,footprint*7.4));
  const fine=mix(noise([p[0]*34-9.7,p[1]*34+2.8,p[2]*34+6.4]),.5,smooth(.35,1.0,footprint*34));
  const signal=.64*coarse+.36*fine,threshold=.76-.16*clamp(exposure),aa=clamp(.024+footprint*2,.024,.09);
  return gate*smooth(threshold-aa,threshold+aa,signal);
}

const fragmentCode=/* glsl */`
  varying vec4 vPipWear;
  uniform vec3 uPipWearAlloy;
  float pipWearHash(vec3 p){
    p=fract(p*vec3(.1031,.11369,.13787));
    p+=dot(p,p.zxy+19.19);
    return fract((p.x+p.y)*p.z);
  }
  float pipWearNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(pipWearHash(i),pipWearHash(i+vec3(1,0,0)),f.x),mix(pipWearHash(i+vec3(0,1,0)),pipWearHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(pipWearHash(i+vec3(0,0,1)),pipWearHash(i+vec3(1,0,1)),f.x),mix(pipWearHash(i+vec3(0,1,1)),pipWearHash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float pipWearCoverage(){
    vec3 p=vPipWear.xyz;
    vec3 fw=fwidth(p); // evaluated before the spatial branch
    float footprint=max(fw.x,max(fw.y,fw.z));
    float exposure=clamp(vPipWear.w,0.,1.);
    float gate=smoothstep(.04,.29,exposure);
    if(gate<=0.)return 0.; // broad planar faces and untouched instances
    float broad=mix(pipWearNoise(p*7.4+vec3(3.1,-5.2,1.7)),.5,smoothstep(.45,1.2,footprint*7.4));
    float detail=mix(pipWearNoise(p*34.+vec3(-9.7,2.8,6.4)),.5,smoothstep(.35,1.,footprint*34.));
    float signal=.64*broad+.36*detail;
    float threshold=.76-.16*exposure;
    float aa=clamp(.024+footprint*2.,.024,.09);
    return gate*smoothstep(threshold-aa,threshold+aa,signal);
  }
`;
function injectOnce(source:string,anchor:string,replacement:string){
  if(source.split(anchor).length!==2)throw new Error(`Unexpected Three r182 shader anchor: ${anchor}`);
  return source.replace(anchor,replacement);
}
/** Same material instance and same pass; coverage mixes dielectric paint and
 * exposed rough metal in linear PBR parameters, rather than painting a bright rim. */
export function withEnamelWear(material:MeshStandardMaterial){
  material.onBeforeCompile=shader=>{
    shader.uniforms.uPipWearAlloy={value:new Color(EXPOSED_ALLOY_SRGB)};
    shader.vertexShader=injectOnce(shader.vertexShader,'#include <common>','#include <common>\nattribute float aPipWear; varying vec4 vPipWear;');
    shader.vertexShader=injectOnce(shader.vertexShader,'#include <begin_vertex>','#include <begin_vertex>\nvPipWear=vec4(position,aPipWear);');
    shader.fragmentShader=injectOnce(shader.fragmentShader,'#include <common>','#include <common>\n'+fragmentCode);
    shader.fragmentShader=injectOnce(shader.fragmentShader,'#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>\nfloat pipCoverage=pipWearCoverage();\ndiffuseColor.rgb=mix(diffuseColor.rgb,uPipWearAlloy,pipCoverage);\nroughnessFactor=mix(roughnessFactor,${ALLOY_ROUGHNESS.toFixed(2)},pipCoverage);\nmetalnessFactor=mix(metalnessFactor,1.,pipCoverage);`);
    // Only paint has a bump map. A bare scuffed patch has lower coating relief.
    const normalChunk=injectOnce(ShaderChunk.normal_fragment_maps,'dHdxy_fwd()','(dHdxy_fwd()*mix(1.,.35,pipCoverage))');
    shader.fragmentShader=injectOnce(shader.fragmentShader,'#include <normal_fragment_maps>',normalChunk);
  };
  material.customProgramCacheKey=()=>WEAR_PROGRAM;
  return material;
}
