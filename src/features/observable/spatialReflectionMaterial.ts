import {DoubleSide, Mesh, ShaderMaterial, Vector3} from 'three';
import {reflectionAxis,type SpatialReflectionControls} from './spatialReflection';
const vertexShader=`
 varying vec3 vViewPosition;
 varying vec3 vViewNormal;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.0);
  vViewPosition=p.xyz;
  vViewNormal=normalMatrix*normal;
  gl_Position=projectionMatrix*p;
 }`;
const fragmentShader=`
 varying vec3 vViewPosition;
 varying vec3 vViewNormal;
 uniform vec3 uAxis;
 uniform float uBands;
 uniform float uFacet;
 float primitive(float x){return floor(x)*0.5+clamp(fract(x),0.0,0.5);}
 void main(){
  vec3 V=normalize(-vViewPosition);
  vec3 smoothN=normalize(vViewNormal);
  vec3 facetN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
  vec3 N=uFacet>0.5?facetN:smoothN;
  vec3 R=reflect(-V,N);
  float xi=(dot(R,uAxis)+1.0)*0.5;
  float phase=xi*uBands;
  // First-order screen derivative footprint: analytic integration, bypass moire where bands are subpixel.
  float width=max(fwidth(phase),0.0001);
  float light=clamp((primitive(phase+0.5*width)-primitive(phase-0.5*width))/width,0.0,1.0);
  // Fixed diagnostic colors, not reconstructed material BRDF; weak facing modulation keeps volumes legible.
  vec3 c=mix(vec3(0.012,0.023,0.039),vec3(0.86,0.92,0.94),light);
  c*=0.82+0.18*abs(dot(V,N));
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
 }`;
/** One lazily allocated shared opaque diagnostic material. All exact source material refs
 * restored before another inspection mode or disposal. No new geometry or renderer. */
export function createSpatialReflectionMaterial(meshes:readonly Mesh[]){
 if(meshes.some(m=>!m.geometry.getAttribute('normal')))throw new Error('Reflection inspection requires GLB vertex normals');
 const original=meshes.map(m=>({mesh:m,material:m.material}));let material:ShaderMaterial|undefined;
 return {
  apply(controls:SpatialReflectionControls){
   if(!material){material=new ShaderMaterial({name:'Spatial reflection lines',side:DoubleSide,toneMapped:false,uniforms:{uAxis:{value:new Vector3()},uBands:{value:8},uFacet:{value:0}},vertexShader,fragmentShader});for(const {mesh} of original)mesh.material=material;}
   material.uniforms.uAxis.value.set(...reflectionAxis(controls.axis));material.uniforms.uBands.value=controls.bands;material.uniforms.uFacet.value=controls.normal==='facet'?1:0;
  },
  restore(){if(!material)return;for(const p of original)p.mesh.material=p.material;material.dispose();material=undefined;},
  reading(){return material?{assigned:original.filter(p=>p.mesh.material===material).length,bands:material.uniforms.uBands.value as number,axis:(material.uniforms.uAxis.value as Vector3).toArray(),normal:material.uniforms.uFacet.value===1?'facet':'smooth'}:undefined;},
 };
}
