import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Color,MeshStandardMaterial,ShaderLib,Vector3} from 'three';
import {WEAR_ATTRIBUTE,wearExposure,panelWearStrength,setWearAttribute,createPanelBatchGeometry,createRoundedPanelGeometry,PIPBOY_PANEL_BATCHES} from '../src/app/[locale]/components/3d/models/pipBoyGeometry.ts';
import {WEAR_PROGRAM,EXPOSED_ALLOY_SRGB,ALLOY_ROUGHNESS,wearCoverage,withEnamelWear} from '../src/app/[locale]/components/3d/models/pipBoyWear.ts';
const hash=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
for(const n of [[1,0,0],[-1,0,0],[0,1,0],[0,0,-1],[2,0,0]])assert.equal(wearExposure(n,1),0);
assert(wearExposure([1,1,0],1)>.9);assert(wearExposure([1,1,1],.6)>.55);assert.equal(wearExposure([1,1,1],0),0);
assert.equal(panelWearStrength('trim',[-2.3,0,0]),.96);assert.equal(panelWearStrength('trim',[0,1.475,0]),.8);assert.equal(panelWearStrength(undefined,[0,0,0]),0);
let bytes=0,flatArea=0;const summaries=[];
for(const batch of ['paint','trim']){
 const specs=PIPBOY_PANEL_BATCHES[batch],before=createPanelBatchGeometry(specs),after=createPanelBatchGeometry(specs,batch),other=createPanelBatchGeometry(specs,batch);
 for(const a of ['position','normal','uv'])assert.equal(hash(before.attributes[a].array),hash(after.attributes[a].array));
 assert.equal(before.index?.count,after.index?.count);assert.equal(hash(after.attributes[WEAR_ATTRIBUTE].array),hash(other.attributes[WEAR_ATTRIBUTE].array));
 const pos=after.attributes.position,wear=after.attributes[WEAR_ATTRIBUTE];bytes+=wear.array.byteLength;
 assert.equal(wear.count,pos.count);assert(wear.array.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 let area=0,weighted=0,touched=0,solid=0,edgeArea=0,planar=0,flatSamples=0;
 const a=new Vector3(),b=new Vector3(),c=new Vector3();
 for(let i=0;i<pos.count;i+=3){
  a.fromBufferAttribute(pos,i);b.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2);
  const A=b.clone().sub(a).cross(c.clone().sub(a)).length()/2;
  if(A===0)continue;area+=A;const w0=wear.getX(i),w1=wear.getX(i+1),w2=wear.getX(i+2),isFlat=w0===0&&w1===0&&w2===0;
  if(isFlat){planar+=A;flatArea+=A;}else edgeArea+=A;
  for(let k=0;k<16;k++){
   const r=Math.sqrt((k+.5)/16),v=(k*.61803398875)%1,x=1-r,y=r*(1-v),z=r*v;
   const point=[x*a.x+y*b.x+z*c.x,x*a.y+y*b.y+z*c.y,x*a.z+y*b.z+z*c.z],exposure=x*w0+y*w1+z*w2;
   const mask=wearCoverage(point,exposure,.006);assert.equal(mask,wearCoverage(point,exposure,.006));assert(mask>=0&&mask<=1);
   if(isFlat){assert.equal(mask,0);flatSamples++;}
   weighted+=A/16*mask;if(mask>.2)touched+=A/16;if(mask>.8)solid+=A/16;
   assert.equal(wearCoverage(point,exposure,1),0,'coarsely projected chips fade, not shimmer');
  }
 }
 assert(planar>area*.5);assert(weighted/area>.001&&weighted/area<.12,'sparse coverage');assert(touched/edgeArea>.01&&touched/edgeArea<.65,'clusters, not uniform edge stripe');
 summaries.push({batch,vertices:pos.count,area,planar,edgeArea,meanCoverage:weighted/area,coverageAbovePoint2:touched/area,coverageAbovePoint8:solid/area,edgeTouched:touched/edgeArea,flatSamples});before.dispose();after.dispose();other.dispose();
}
// Existing shared trim material also serves two repeated strap geometries: explicit
// zero attributes, not a shader's undefined attribute fallback.
for(let i=0;i<2;i++){const g=setWearAttribute(createRoundedPanelGeometry([.035,.29,.035],.01));bytes+=g.attributes[WEAR_ATTRIBUTE].array.byteLength;assert(g.attributes[WEAR_ATTRIBUTE].array.every(x=>x===0));g.dispose();}
assert.equal(bytes,24192);
const material=new MeshStandardMaterial({metalness:0,roughness:.51});const id=material.id;
assert.equal(withEnamelWear(material),material);assert.equal(material.id,id);assert.equal(material.customProgramCacheKey(),WEAR_PROGRAM);
const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};material.onBeforeCompile(shader,undefined);
assert(shader.vertexShader.includes('attribute float aPipWear'));assert(shader.vertexShader.includes('vPipWear=vec4(position,aPipWear)'));
assert(shader.fragmentShader.includes('fwidth(p)'));assert(shader.fragmentShader.includes('if(gate<=0.)return 0.'));
assert(shader.fragmentShader.includes('diffuseColor.rgb=mix(diffuseColor.rgb,uPipWearAlloy,pipCoverage)'));assert(shader.fragmentShader.includes('metalnessFactor=mix(metalnessFactor,1.,pipCoverage)'));assert(shader.fragmentShader.includes(`roughnessFactor=mix(roughnessFactor,${ALLOY_ROUGHNESS.toFixed(2)},pipCoverage)`));assert(shader.fragmentShader.includes('dHdxy_fwd()*mix(1.,.35,pipCoverage)'));
assert.deepEqual(shader.uniforms.uPipWearAlloy.value.toArray(),new Color(EXPOSED_ALLOY_SRGB).toArray());assert(shader.uniforms.uPipWearAlloy.value.r<.6);material.dispose();
console.log(JSON.stringify({summaries,bytes,flatArea,programKey:WEAR_PROGRAM,alloyLinear:new Color(EXPOSED_ALLOY_SRGB).toArray(),shaderAnchors:'verified exact r182 ShaderLib.standard source, not runtime compilation'},null,2));
