/** Offline decoder for pinned Microsoft Rocketbox source. No rendering or network.
 * Checks the actual inverse bind matrices before baking dequantization. */
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Matrix3,Matrix4,Quaternion,Vector3} from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const [input, output, reportPath] = process.argv.slice(2);
if(!input||!output||!reportPath)throw new Error('decode-source.mjs input.glb output.glb report.json');
const source=readFileSync(input);
assert.equal(source.toString('ascii',0,4),'glTF');
assert.equal(source.readUInt32LE(4),2);
assert.equal(source.readUInt32LE(8),source.length);
const jsonSize=source.readUInt32LE(12);
assert.equal(source.readUInt32LE(16),0x4e4f534a);
const doc=JSON.parse(source.toString('utf8',20,20+jsonSize));
assert.equal(source.readUInt32LE(24+jsonSize),0x004e4942);
const bin=source.subarray(28+jsonSize);
assert.equal(doc.buffers[0].uri,undefined);
assert(doc.images.every(image=>!image.uri));
await MeshoptDecoder.ready;
const cache=new Map();
function getView(index){
 if(cache.has(index))return cache.get(index);
 const view=doc.bufferViews[index],ext=view.extensions?.EXT_meshopt_compression;
 let data;
 if(ext){
  assert.equal(ext.buffer,0);
  data=new Uint8Array(ext.count*ext.byteStride);
  MeshoptDecoder.decodeGltfBuffer(data,ext.count,ext.byteStride,bin.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode,ext.filter);
  assert.equal(data.byteLength,view.byteLength);
 }else{
  assert.equal(view.buffer,0);
  data=bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
 }
 cache.set(index,data);return data;
}
const dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const components={5121:[1,'getUint8',255],5122:[2,'getInt16',32767],5123:[2,'getUint16',65535],5126:[4,'getFloat32',1]};
function accessor(index,normalize=true){
 const a=doc.accessors[index],view=doc.bufferViews[a.bufferView],src=getView(a.bufferView);
 const bytes=new DataView(src.buffer,src.byteOffset,src.byteLength);
 const [width,read,divisor]=components[a.componentType],dim=dims[a.type],stride=view.byteStride||dim*width,off=a.byteOffset||0;
 assert(dim&&width&&!a.sparse);
 const out=[];
 for(let i=0;i<a.count;i++)for(let j=0;j<dim;j++){
  let x=bytes[read](off+i*stride+j*width,true);
  if(normalize&&a.normalized)x=Math.max(-1,x/divisor);
  out.push(x);
 }
 return out;
}
const parents=new Map();
for(const [i,n] of doc.nodes.entries())for(const child of n.children||[])parents.set(child,i);
const worldCache=new Map();
function world(i){
 if(worldCache.has(i))return worldCache.get(i);
 const n=doc.nodes[i],m=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(new Vector3(...(n.translation||[0,0,0])),new Quaternion(...(n.rotation||[0,0,0,1])),new Vector3(...(n.scale||[1,1,1])));
 if(parents.has(i))m.premultiply(world(parents.get(i)));
 worldCache.set(i,m);return m;
}
const newAccessors=[],views=[],chunks=[];
let offset=0;
function addBytes(bytes,target){
 const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const pad=(4-offset%4)%4;
 if(pad){chunks.push(Buffer.alloc(pad));offset+=pad;}
 const i=views.length;
 views.push({buffer:0,byteOffset:offset,byteLength:b.length,...target?{target}:{}});
 chunks.push(b);offset+=b.length;return i;
}
function addAccessor(data,type,componentType,normalized=false,target,stats=false){
 const dim=dims[type],count=data.length/dim,a={bufferView:addBytes(data,target),componentType,count,type};
 if(normalized)a.normalized=true;
 if(stats){
  a.min=Array(dim).fill(Infinity);a.max=Array(dim).fill(-Infinity);
  for(let i=0;i<data.length;i++){const j=i%dim;a.min[j]=Math.min(a.min[j],data[i]);a.max[j]=Math.max(a.max[j],data[i]);}
 }
 newAccessors.push(a);return newAccessors.length-1;
}
const report={skins:[],meshes:[],bounds:{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]},joints:{}};
const common=doc.skins[0].joints;
const canonicalInverse=common.flatMap(i=>world(i).clone().invert().toArray());
const ibmIndex=addAccessor(new Float32Array(canonicalInverse),'MAT4',5126);
const transforms=doc.skins.map((s,si)=>{
 assert.deepEqual(s.joints,common);
 const inverse=accessor(s.inverseBindMatrices),products=s.joints.map((j,i)=>world(j).clone().multiply(new Matrix4().fromArray(inverse,i*16)));
 const matrix=products[0],maxError=Math.max(...products.flatMap(m=>m.elements.map((v,i)=>Math.abs(v-matrix.elements[i]))));
 report.skins.push({skin:si,joints:s.joints.length,dequantization:matrix.toArray(),maxBoneProductElementError:maxError});
 // Do not assume a single dequant transform if source inverse matrices disagree.
 assert(maxError<2e-5,`nonuniform inverse-bind dequantization ${maxError}`);
 return {matrix,products,normal:new Matrix3().getNormalMatrix(matrix)};
});
const metrics=Object.fromEntries(doc.nodes.map((n,i)=>[n.name,new Vector3().setFromMatrixPosition(world(i)).toArray()]));
for(const name of ['Bip01 Pelvis','Bip01 L Thigh','Bip01 L Calf','Bip01 L Foot','Bip01 L Toe0','Bip01 R Thigh','Bip01 R Calf','Bip01 R Foot','Bip01 R Toe0','Bip01 Neck','Bip01 Head','Bip01 L UpperArm','Bip01 L Forearm','Bip01 L Hand','Bip01 R UpperArm','Bip01 R Forearm','Bip01 R Hand'])report.joints[name]=metrics[name];
const newMeshes=[],newNodes=structuredClone(doc.nodes);
for(const [meshIndex,mesh] of doc.meshes.entries()){
 const nodeIndex=doc.nodes.findIndex(n=>n.mesh===meshIndex),skinIndex=doc.nodes[nodeIndex].skin,{matrix,products,normal}=transforms[skinIndex];
 // Source mesh nodes are identity; its metric coordinate space follows the root.
 assert(!doc.nodes[nodeIndex].matrix&&!doc.nodes[nodeIndex].translation&&!doc.nodes[nodeIndex].rotation&&!doc.nodes[nodeIndex].scale);
 const primitives=[];
 for(const p of mesh.primitives){
  const indices=accessor(p.indices,false),attrs=p.attributes;
  const positions=accessor(attrs.POSITION),normals=accessor(attrs.NORMAL),uv=accessor(attrs.TEXCOORD_0,false),weights=accessor(attrs.WEIGHTS_0,false),joints=accessor(attrs.JOINTS_0,false);
  const baked=[],bakedNormal=[];
  let maxPositionError=0,maxWeightError=0;
  let min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<positions.length/3;i++){
   const local=new Vector3().fromArray(positions,i*3),actual=local.clone().applyMatrix4(matrix),exact=new Vector3(),sum=weights.slice(i*4,i*4+4).reduce((a,b)=>a+b,0);
   assert(sum>0);maxWeightError=Math.max(maxWeightError,Math.abs(sum-255));
   for(let j=0;j<4;j++){
    const joint=joints[i*4+j],weight=weights[i*4+j]/sum;
    assert(joint>=0&&joint<common.length&&weight>=0);
    exact.addScaledVector(local.clone().applyMatrix4(products[joint]),weight);
   }
   maxPositionError=Math.max(maxPositionError,actual.distanceTo(exact));min.min(actual);max.max(actual);
   baked.push(...actual.toArray());bakedNormal.push(...new Vector3().fromArray(normals,i*3).applyMatrix3(normal).normalize().toArray());
  }
  assert(maxPositionError<3e-5,`skin bake error ${maxPositionError}`);
  assert(indices.every(i=>i>=0&&i<positions.length/3));
  const pos=new Float32Array(baked),norm=new Float32Array(bakedNormal);
  const q={attributes:{
   POSITION:addAccessor(pos,'VEC3',5126,false,34962,true),
   NORMAL:addAccessor(norm,'VEC3',5126,false,34962),
   TEXCOORD_0:addAccessor(new Uint16Array(uv),'VEC2',5123,true,34962),
   JOINTS_0:addAccessor(new Uint8Array(joints),'VEC4',5121,false,34962),
   WEIGHTS_0:addAccessor(new Uint8Array(weights),'VEC4',5121,true,34962),
  },indices:addAccessor(new Uint16Array(indices),'SCALAR',5123,false,34963),material:p.material,mode:4};
  primitives.push(q);
  for(let i=0;i<3;i++){report.bounds.min[i]=Math.min(report.bounds.min[i],min.getComponent(i));report.bounds.max[i]=Math.max(report.bounds.max[i],max.getComponent(i));}
  report.meshes.push({mesh:mesh.name,material:p.material,triangles:indices.length/3,vertices:positions.length/3,removedMorphs:p.targets?.length||0,maxPositionError,maxWeightError,bounds:[min.toArray(),max.toArray()]});
 }
 newMeshes.push({name:mesh.name,primitives});newNodes[nodeIndex].skin=0;delete newNodes[nodeIndex].weights;
}
const images=doc.images.map(i=>({...i,bufferView:addBytes(getView(i.bufferView))}));
const outputDoc={asset:{...doc.asset,generator:'City Rocketbox verified offline rest-space decoder'},scene:doc.scene,scenes:doc.scenes,nodes:newNodes,meshes:newMeshes,
 skins:[{name:'Bip01',joints:common,inverseBindMatrices:ibmIndex}],materials:doc.materials,textures:doc.textures,images,samplers:doc.samplers,
 accessors:newAccessors,bufferViews:views,buffers:[{byteLength:offset}],extensionsUsed:['EXT_texture_webp'],extensionsRequired:['EXT_texture_webp']};
delete outputDoc.asset.extras;
const pad=Buffer.alloc((4-offset%4)%4);chunks.push(pad);
const binary=Buffer.concat(chunks);let json=Buffer.from(JSON.stringify(outputDoc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);
const header=Buffer.alloc(12),jHeader=Buffer.alloc(8),bHeader=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+8+binary.length,8);
jHeader.writeUInt32LE(json.length);jHeader.writeUInt32LE(0x4e4f534a,4);
bHeader.writeUInt32LE(binary.length);bHeader.writeUInt32LE(0x004e4942,4);
const out=Buffer.concat([header,jHeader,json,bHeader,binary]);writeFileSync(output,out);writeFileSync(reportPath,JSON.stringify({...report,outputBytes:out.length},null,2));
console.log(JSON.stringify({...report,outputBytes:out.length},null,2));
