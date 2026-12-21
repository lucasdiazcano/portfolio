import { BackSide, BoxGeometry, Group, Mesh, ShaderMaterial } from 'three';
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
  const material=new ShaderMaterial({
    vertexShader, fragmentShader, side:BackSide, transparent:true, depthWrite:false,
    uniforms:{uTime:{value:0},uAmount:{value:0},uBudget:{value:76}},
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
      material.uniforms.uTime.value=time;
      material.uniforms.uAmount.value=amount;
      material.uniforms.uBudget.value=quality?76:54;
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      root.visible=false;
      root.clear();
      geometry.dispose();
      material.dispose();
    },
  };
}
