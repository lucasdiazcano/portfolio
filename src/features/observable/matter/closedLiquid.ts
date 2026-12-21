import { BackSide, BoxGeometry, DataTexture, Group, LinearFilter, Mesh, RedFormat, ShaderMaterial, UnsignedByteType } from 'three';
import { LIQUID_CAPILLARY_DOMAIN, LIQUID_CAPILLARY_SCALE, writeLiquidCapillary } from './capillary';
import { liquidFieldGLSL } from './liquidField';
import { liquidOpticsGLSL } from './liquidOptics';
import { liquidTraceGLSL } from './liquidTrace';

const vertexShader = /* glsl */ `
varying vec3 vLocal,vEye;
void main(){
  vLocal=position;
  vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;

const fragmentShader = /* glsl */ `
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uTime,uAmount;
uniform int uBudget;
uniform sampler2D uCapillary;
float rippleHeight(vec2 p) {
  vec2 uv=.5+p/(2.*${LIQUID_CAPILLARY_DOMAIN.toFixed(8)});
  return (texture2D(uCapillary,uv).r*255.-128.)*${LIQUID_CAPILLARY_SCALE.toPrecision(12)};
}
varying vec3 vLocal,vEye;
${liquidFieldGLSL()}
${liquidTraceGLSL()}
${liquidOpticsGLSL()}

void main(){
  vec3 ray=normalize(vLocal-vEye);
  float hitT,thickness;
  if(!traceLiquid(vEye,ray,uTime,uBudget,hitT,thickness)) discard;
  vec3 p=vEye+ray*hitT;
  vec3 n=liquidNormal(p,uTime,.0035);
  vec3 exitN=liquidNormal(p+ray*thickness,uTime,.0045);
  vec3 linearRGB=liquidOptics(p,n,exitN,-ray,thickness);
  vec4 projected=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_FragDepth=.5+.5*projected.z/projected.w;
  gl_FragColor=vec4(linearRGB,uAmount);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createClosedLiquid() {
  const root=new Group();
  root.name='Matter / closed liquid surface';
  root.visible=false;
  const geometry=new BoxGeometry(1.8,1.8,1.8);
  const tiers=([48,64] as const).map(size=>{
    const data=new Uint8Array(size*size).fill(128);
    const texture=new DataTexture(data,size,size,RedFormat,UnsignedByteType);
    texture.minFilter=texture.magFilter=LinearFilter;
    texture.needsUpdate=true;
    return {data,size,texture,lastTime:NaN};
  });
  const material=new ShaderMaterial({
    vertexShader, fragmentShader, side:BackSide, transparent:true, depthWrite:false,
    uniforms:{uTime:{value:0},uAmount:{value:0},uBudget:{value:88},uCapillary:{value:tiers[1].texture}},
  });
  const mesh=new Mesh(geometry,material);
  mesh.name='Refractive surface, meniscus and droplets';
  mesh.renderOrder=14;
  root.add(mesh);
  let disposed=false;
  return {root,
    update(time:number, amount:number, quality:0|1) {
      if(disposed)return;
      root.visible=amount>.002;
      if(!root.visible)return;
      const tier=tiers[quality];
      if(time!==tier.lastTime){
        const phase=((time*1.11+.71)%4.55+4.55)%4.55;
        writeLiquidCapillary(tier.data,tier.size,phase);
        tier.texture.needsUpdate=true;
        tier.lastTime=time;
      }
      material.uniforms.uCapillary.value=tier.texture;
      material.uniforms.uTime.value=time;
      material.uniforms.uAmount.value=amount;
      material.uniforms.uBudget.value=quality?88:68;
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      root.visible=false;
      root.clear();
      geometry.dispose();
      material.dispose();
      for(const tier of tiers)tier.texture.dispose();
    },
  };
}
