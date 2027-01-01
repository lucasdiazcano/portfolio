/** Source-only bounded simplification of the LOW clothed body primitive.
 * Meshoptimizer 0.22 attribute-aware QEM, fixed 2.7mm absolute error target.
 * Nothing is published or accepted solely on meshopt's estimated error. */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

const [input, output, reportPath] = process.argv.slice(2);
if(!input||!output||!reportPath)throw new Error('simplify-body.mjs decoded-low.glb candidate-decoded.glb report.json');
const bytes=readFileSync(input),length=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+length)),bin=bytes.subarray(28+length);
assert.equal(doc.skins.length,1);
const body=doc.meshes.flatMap(m=>m.primitives).find(p=>p.material===0);
assert(body);
const dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const types={5121:Uint8Array,5123:Uint16Array,5126:Float32Array};
function read(index){
 const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],C=types[a.componentType],count=a.count*dims[a.type];
 assert(!v.byteStride);
 const o=(v.byteOffset||0)+(a.byteOffset||0);return new C(Uint8Array.from(bin.subarray(o,o+count*C.BYTES_PER_ELEMENT)).buffer);
}
const pos=read(body.attributes.POSITION),norm=read(body.attributes.NORMAL),uv=read(body.attributes.TEXCOORD_0),joints=read(body.attributes.JOINTS_0),weight=read(body.attributes.WEIGHTS_0);
const sourceIndex=Uint32Array.from(read(body.indices)),n=pos.length/3;
assert.equal(sourceIndex.length/3,1906);assert.equal(n,1293);
const keep=new Set(['Bip01 Pelvis','Bip01 Spine','Bip01 Spine1','Bip01 Spine2','Bip01 Neck','Bip01 Head',...['L','R'].flatMap(s=>['Thigh','Calf','Foot','Toe0','Clavicle','UpperArm','Forearm','Hand'].map(k=>'Bip01 '+s+' '+k))]);
const parent=new Map();for(const [i,node] of doc.nodes.entries())for(const child of node.children||[])parent.set(child,i);
const retained=doc.skins[0].joints.filter(i=>keep.has(doc.nodes[i].name)),indexMap=new Map(retained.map((i,j)=>[i,j]));
const jointMap=doc.skins[0].joints.map(i=>{while(!indexMap.has(i))i=parent.get(i);return indexMap.get(i);});
assert.equal(retained.length,22);
const stride=27,attrs=new Float32Array(n*stride),skin=new Float32Array(n*22),protect=new Uint8Array(n);
for(let i=0;i<n;i++){
 const x=pos[i*3],y=pos[i*3+1];
 // Shoes, lower cuffs, exposed arms/hands, neck and knee articulation.
 if(y<.22||y>1.42||(Math.abs(x)>.26&&y>.80)||(y>.43&&y<.57))protect[i]=1;
 attrs.set(norm.subarray(i*3,i*3+3),i*stride);
 attrs[i*stride+3]=uv[i*2]/65535;attrs[i*stride+4]=uv[i*2+1]/65535;
 for(let k=0;k<4;k++)skin[i*22+jointMap[joints[i*4+k]]]+=weight[i*4+k]/255;
 attrs.set(skin.subarray(i*22,i*22+22),i*stride+5);
}
const faces=[];
for(let k=0;k<sourceIndex.length;k+=3){
 const tri=Array.from(sourceIndex.subarray(k,k+3));faces.push(tri);
 const xs=tri.map(i=>pos[i*3]),ys=tri.map(i=>pos[i*3+1]),zs=tri.map(i=>pos[i*3+2]);
 // The projected local ID at x≈.107,y≈1.34 (width .065,height .0943)
 // remains unchanged with a margin around all front-facing struck triangles.
 if(Math.min(...xs)<.15&&Math.max(...xs)>.06&&Math.min(...ys)<1.405&&Math.max(...ys)>1.275&&Math.max(...zs)>.02)for(const i of tri)protect[i]=1;
}
// Smooth neighboring skin gradients are part of the attribute metric,
// not discontinuities. Lock only genuine seams: same metric position with
// different UV/skin weights, plus the actual anatomical regions above.
const key=i=>Array.from(pos.subarray(i*3,i*3+3),v=>v.toFixed(7)).join(',');
const duplicate=new Map();
for(let i=0;i<n;i++){
 const k=key(i);if(!duplicate.has(k))duplicate.set(k,[]);duplicate.get(k).push(i);
}
let seamVertices=0;const seamLock=new Uint8Array(n);
for(const group of duplicate.values())if(group.length>1){
 const a=group[0];
 if(group.some(i=>Math.abs(uv[i*2]-uv[a*2])>2||Math.abs(uv[i*2+1]-uv[a*2+1])>2||Array.from(skin.subarray(i*22,i*22+22)).reduce((s,x,j)=>s+Math.abs(x-skin[a*22+j]),0)>.05)){
  for(const i of group){seamLock[i]=1;seamVertices++;}
 }
}
const protectedFaces=faces.filter(f=>f.some(i=>protect[i]));
const lock=protect.slice();
for(const tri of protectedFaces)for(const i of tri)lock[i]=1;
for(let i=0;i<n;i++)if(seamLock[i])lock[i]=1;
const lockedPositions=new Set(Array.from(lock.entries()).filter(([,v])=>v).map(([i])=>key(i)));
for(let i=0;i<n;i++)if(lockedPositions.has(key(i)))lock[i]=1;

await MeshoptSimplifier.ready;MeshoptSimplifier.useExperimentalFeatures=true;
// Conservative combined attribute metric; this is an estimate, not actual
// posed Hausdorff distance. Use a separate nearest-surface oracle afterward.
const attributeWeights=[.5,.5,.5,.25,.25,...Array(22).fill(.75)];
const target=Math.floor(1906*.8)*3;
const [simplified,error]=MeshoptSimplifier.simplifyWithAttributes(sourceIndex,pos,3,attrs,stride,attributeWeights,lock,target,.0027,['LockBorder','ErrorAbsolute']);
assert(simplified.length%3===0);
const surviving=new Set();
for(let i=0;i<simplified.length;i+=3){
 const a=simplified[i],b=simplified[i+1],c=simplified[i+2];
 assert(a!==b&&b!==c&&a!==c&&a<n&&b<n&&c<n);
 surviving.add([a,b,c].join(','));
}
let protectedMissing=0;
for(const f of protectedFaces)if(!surviving.has(f.join(',')))protectedMissing++;
function borders(idx){
 const counts=new Map();
 for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
  const a=idx[i+k],b=idx[i+(k+1)%3],key=a<b?a+','+b:b+','+a;
  counts.set(key,(counts.get(key)||0)+1);
 }
 return new Set([...counts].filter(([,n])=>n===1).map(([key])=>key));
}
const sourceBorders=borders(sourceIndex),candidateBorders=borders(simplified);
const borderMissing=[...sourceBorders].filter(e=>!candidateBorders.has(e)).length;
const borderAdded=[...candidateBorders].filter(e=>!sourceBorders.has(e)).length;
const triangles=simplified.length/3,retainedVertices=new Set(simplified);
const report={sourceTriangles:1906,sourceVertices:n,triangles,vertices:retainedVertices.size,triangleReduction:1-triangles/1906,vertexReduction:1-retainedVertices.size/n,
 estimatedCombinedErrorMetres:error,errorCapMetres:.0027,targetTriangles:target/3,lockedVertices:Array.from(lock).filter(Boolean).length,protectedFaces:protectedFaces.length,seamVertices,protectedMissing,sourceBorderEdges:sourceBorders.size,borderMissing,borderAdded};
writeFileSync(reportPath,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
if(protectedMissing||borderMissing||borderAdded||report.triangleReduction<.10||error>.0027){console.log('REJECT: protected topology or minimum objective reduction/error gate');process.exit(2);}
// Compact only the changed body; all untouched face/hair/texture bytes remain.
const oldOrder=[...retainedVertices].sort((a,b)=>a-b),map=new Map(oldOrder.map((i,j)=>[i,j]));
const buffers=[Buffer.from(bin)];let offset=bin.length;
function add(data,old, target, minmax=false){
 const pad=(4-offset%4)%4;if(pad){buffers.push(Buffer.alloc(pad));offset+=pad;}
 const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
 const v=doc.bufferViews.length;doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.length,target});
 buffers.push(b);offset+=b.length;
 const a={bufferView:v,componentType:old.componentType,type:old.type,count:data.length/dims[old.type]};
 if(old.normalized)a.normalized=true;
 if(minmax){const d=dims[old.type];a.min=Array(d).fill(Infinity);a.max=Array(d).fill(-Infinity);for(let i=0;i<data.length;i++){const k=i%d;a.min[k]=Math.min(a.min[k],data[i]);a.max[k]=Math.max(a.max[k],data[i]);}}
 doc.accessors.push(a);return doc.accessors.length-1;
}
for(const [name,i] of Object.entries(body.attributes)){
 const old=doc.accessors[i],src=read(i),d=dims[old.type],C=types[old.componentType],dst=new C(oldOrder.length*d);
 for(const [j,k] of oldOrder.entries())dst.set(src.subarray(k*d,k*d+d),j*d);
 body.attributes[name]=add(dst,old,34962,name==='POSITION');
}
body.indices=add(Uint16Array.from(simplified,i=>map.get(i)),doc.accessors[body.indices],34963);
doc.buffers[0].byteLength=offset;
buffers.push(Buffer.alloc((4-offset%4)%4));const binary=Buffer.concat(buffers);
let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);
const h=Buffer.alloc(12),j=Buffer.alloc(8),b=Buffer.alloc(8);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(12+8+json.length+8+binary.length,8);j.writeUInt32LE(json.length);j.writeUInt32LE(0x4e4f534a,4);b.writeUInt32LE(binary.length);b.writeUInt32LE(0x004e4942,4);
writeFileSync(output,Buffer.concat([h,j,json,b,binary]));
report.retainedSourceVertexIds=oldOrder;report.sourceBodyIndices=Array.from(sourceIndex);report.simplifiedBodyIndices=Array.from(simplified);
writeFileSync(reportPath,JSON.stringify(report,null,2));
