import * as THREE from 'three';
import {makeGroundTile,type GroundKind} from './surfaceMaterials';
/** Idempotently scale the original BoxGeometry face UVs by metres. Keep its exact positions,
 * indices, tangents and existing R3F geometry allocation/disposal. Top faces share world phase. */
export function applyMetricGroundUV(g:THREE.BoxGeometry,size:readonly[number,number,number],center:readonly[number,number,number],tileM:number){
 const uv=g.attributes.uv,pos=g.attributes.position,n=g.attributes.normal;
 for(let i=0;i<uv.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
  if(ny>.5){uv.setXY(i,(x+center[0])/tileM,-(z+center[2])/tileM);continue;}
  // Match BoxGeometry's positive local U/V directions; derive from geometry, never prior UVs.
  const u=nx>.5?size[2]/2-z:nx<-.5?size[2]/2+z:nz<-.5?size[0]/2-x:size[0]/2+x;
  const v=ny<-.5?size[2]/2+z:size[1]/2+y;
  uv.setXY(i,u/tileM,v/tileM);
 }
 uv.needsUpdate=true;return g;
}
export function makeGroundMaterial(kind:GroundKind){
 const tile=makeGroundTile(kind);
 const texture=(data:Uint8Array,srgb:boolean)=>{const t=new THREE.DataTexture(data,tile.size,tile.size,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;return t;};
 const map=texture(tile.albedo,true),normalMap=texture(tile.normal,false),roughnessMap=texture(tile.roughness,false);
 const material=new THREE.MeshStandardMaterial({map,normalMap,roughnessMap,roughness:1,metalness:0,color:0xffffff,vertexColors:kind==='concrete'});
 // Light mode keeps the same metric albedo with a scalar tile-average roughness.
 // Avoid two additional per-fragment lookups; the full height-derived normal and roughness maps remain in High.
 let roughnessTotal=0;for(let i=1;i<tile.roughness.length;i+=4)roughnessTotal+=tile.roughness[i];
 const lowMaterial=new THREE.MeshStandardMaterial({map,roughness:roughnessTotal/(255*tile.size*tile.size),metalness:0,color:0xffffff,vertexColors:kind==='concrete'});
 const setQuality=(quality:'low'|'high')=>{const anisotropy=quality==='low'?1:4;if(map.anisotropy!==anisotropy){map.anisotropy=anisotropy;map.needsUpdate=true;}};
 return {material,lowMaterial,tileM:tile.tileM,setQuality,dispose:()=>{material.dispose();lowMaterial.dispose();map.dispose();normalMap.dispose();roughnessMap.dispose();}};
}
