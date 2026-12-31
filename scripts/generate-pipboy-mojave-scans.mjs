// Offline original CC0 asset conversion. No automatic downloads.
// node scripts/generate-pipboy-mojave-scans.mjs /path/to/verified-source-dir
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {MeshoptSimplifier} from 'meshoptimizer';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),source=path.resolve(process.argv[2]),out=path.join(repo,'src/app/[locale]/components/3d/scenery');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),md5=b=>crypto.createHash('md5').update(b).digest('hex');
function readAsset(slug){
 const meta=JSON.parse(fs.readFileSync(path.join(source,slug+'.files.json'),'utf8')),rec=meta.gltf['1k'].gltf,folder=path.join(source,slug),gltf=fs.readFileSync(path.join(folder,slug+'_1k.gltf')),bin=fs.readFileSync(path.join(folder,slug+'.bin'));
 const verify=(bytes,asset)=>{if(bytes.length!==asset.size||md5(bytes)!==asset.md5)throw new Error('source hash mismatch');return {...asset,sha256:sha(bytes)};};
 const files={gltf:verify(gltf,rec),bin:verify(bin,rec.include[slug+'.bin'])};
 for(const [name,v] of Object.entries(rec.include))if(name.includes('_diff_'))files.diffuse=verify(fs.readFileSync(path.join(folder,name)),v);
 if(meta.Alpha)files.alpha=verify(fs.readFileSync(path.join(folder,'textures',slug+'_alpha_1k.jpg')),meta.Alpha['1k'].jpg);
 const g=JSON.parse(gltf.toString('utf8'));
 function accessor(n){const a=g.accessors[n],view=g.bufferViews[a.bufferView],count=a.count,dim={SCALAR:1,VEC2:2,VEC3:3}[a.type],size={5126:4,5125:4,5123:2,5121:1}[a.componentType],stride=view.byteStride??dim*size,base=(view.byteOffset??0)+(a.byteOffset??0),arr=a.componentType===5126?new Float32Array(count*dim):new Uint32Array(count*dim);
  for(let i=0;i<count;i++)for(let j=0;j<dim;j++){const k=base+i*stride+j*size,v=a.componentType===5126?bin.readFloatLE(k):a.componentType===5125?bin.readUInt32LE(k):a.componentType===5123?bin.readUInt16LE(k):bin.readUInt8(k);arr[i*dim+j]=v;}return arr;}
 return {g,accessor,files};
}
function primitive(a,p){return {positions:a.accessor(p.attributes.POSITION),normals:a.accessor(p.attributes.NORMAL),uv:a.accessor(p.attributes.TEXCOORD_0),indices:a.accessor(p.indices)};}
function merge(primitives){const p=[],n=[],uv=[],mask=[],indices=[];for(const q of primitives){const first=p.length/3;for(let i=0;i<q.positions.length;i++)p.push(q.positions[i]);for(let i=0;i<q.normals.length;i++)n.push(q.normals[i]);for(let i=0;i<q.uv.length;i+=2)uv.push(q.uv[i],1-q.uv[i+1]);for(let i=0;i<q.positions.length/3;i++)mask.push(q.mask??0);for(const k of q.indices)indices.push(first+k);}return {p:new Float32Array(p),n:new Float32Array(n),uv:new Float32Array(uv),mask:new Float32Array(mask),indices:new Uint32Array(indices)};}
function normalize(a){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<a.p.length;i+=3)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a.p[i+j]);hi[j]=Math.max(hi[j],a.p[i+j]);}const s=Math.max(hi[0]-lo[0],hi[2]-lo[2]),x=(hi[0]+lo[0])/2,z=(hi[2]+lo[2])/2;for(let i=0;i<a.p.length;i+=3){a.p[i]=(a.p[i]-x)/s;a.p[i+1]=(a.p[i+1]-lo[1])/s;a.p[i+2]=(a.p[i+2]-z)/s;}return {sourceWidth:s,sourceHeight:hi[1]-lo[1],sourceBounds:[lo,hi]};}
const shrub=readAsset('wild_rooibos_bush'),shrubMesh=shrub.g.meshes[4],s=merge(shrubMesh.primitives.map(p=>({...primitive(shrub,p),mask:p.material===2?0:1}))),smeta=normalize(s);
const rock=readAsset('namaqualand_boulder_05'),b=merge([primitive(rock,rock.g.meshes[0].primitives[0])]),bmeta=normalize(b);
await MeshoptSimplifier.ready;MeshoptSimplifier.useExperimentalFeatures=true;
const n=b.p.length/3,attrs=new Float32Array(n*5);for(let i=0;i<n;i++){attrs.set(b.n.subarray(i*3,i*3+3),i*5);attrs.set(b.uv.subarray(i*2,i*2+2),i*5+3);}
const [simplified,error]=MeshoptSimplifier.simplifyWithAttributes(b.indices,b.p,3,attrs,5,[.12,.12,.12,.5,.5],null,900*3,.075,[]);
const [remap,count]=MeshoptSimplifier.compactMesh(simplified),r={p:new Float32Array(count*3),n:new Float32Array(count*3),uv:new Float32Array(count*2),mask:new Float32Array(count),indices:simplified};
// compactMesh mutates the simplifed index stream and maps OLD vertex index to compact NEW.
for(let i=0;i<n;i++){const j=remap[i];if(j>=count)continue;r.p.set(b.p.subarray(i*3,i*3+3),j*3);r.n.set(b.n.subarray(i*3,i*3+3),j*3);r.uv.set(b.uv.subarray(i*2,i*2+2),j*2);}
if(s.indices.length/3!==1193||r.indices.length/3>1100||r.indices.length/3<300)throw new Error('scan budget drift '+r.indices.length/3);
function encode(a){const data=new Uint16Array(a.indices);if(a.p.length/3>=65536||a.indices.some(i=>i>=a.p.length/3))throw new Error('bad indices');return {position:Buffer.from(a.p.buffer).toString('base64'),normal:Buffer.from(a.n.buffer).toString('base64'),uv:Buffer.from(a.uv.buffer).toString('base64'),mask:Buffer.from(a.mask.buffer).toString('base64'),index:Buffer.from(data.buffer).toString('base64')};}
const encoded={shrub:encode(s),rock:encode(r)};fs.writeFileSync(path.join(out,'mojaveScansData.ts'),'// Generated local CC0 scans by scripts/generate-pipboy-mojave-scans.mjs\nexport const SCANS='+JSON.stringify(encoded,null,2)+' as const;\n');
const manifest={license:'CC0',license_url:'https://polyhaven.com/license',shrub:{source:'https://polyhaven.com/a/wild_rooibos_bush',author:'James Ray Cock (modeling), Jenelle van Heerden (photography)',species_note:'South African Karoo/Namaqualand dry shrub visual proxy; not native Mojave claim',variant:'e / mesh4',triangles:s.indices.length/3,vertices:s.p.length/3,...smeta,files:shrub.files},rock:{source:'https://polyhaven.com/a/namaqualand_boulder_05',author:'Dario Barresi (photography), Jenelle van Heerden (modeling)',origin_note:'South African desert boulder proxy, not measured Mojave geology',original_triangles:b.indices.length/3,triangles:r.indices.length/3,vertices:r.p.length/3,meshopt_relative_error:error,...bmeta,files:rock.files},geometry_sha256:sha(fs.readFileSync(path.join(out,'mojaveScansData.ts'))),uv:'Original glTF UV with v flipped (standard GL texture convention), original vertex normals; boulder meshopt attribute-aware decimation.'};
fs.writeFileSync(path.join(repo,'public/pipboy/mojave-materials/scans-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({shrub:s.indices.length/3,rock:r.indices.length/3,error,vertices:r.p.length/3},null,2));
