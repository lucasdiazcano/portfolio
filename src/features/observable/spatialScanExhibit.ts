import { Box3, Box3Helper, Group, Mesh, MeshBasicMaterial, Vector3, type Material } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {createSpatialReflectionMaterial} from './spatialReflectionMaterial';
import {createSpatialStudioMaterial} from './spatialStudioMaterial';
import validation from './generated/spatialValidation.json';
import type { ProceduralExhibit } from './proceduralExhibits';

import { createSpatialAssembly, spatialComponents as names, spatialModeAt, type SpatialControls, type SpatialScanMode } from './spatialAssembly';
export { spatialModes, spatialModeAt } from './spatialAssembly';
export type { SpatialScanMode } from './spatialAssembly';

/** Load only the validated public fixture. No user-provided URLs or textures. */
export async function loadSpatialScan():Promise<ProceduralExhibit> {
  const { scene } = await new GLTFLoader().loadAsync('/observable/spatial.glb');
  const meshes:Mesh[]=[];
  const geometries=new Set<Mesh['geometry']>();
  const materials=new Set<Material>();
  scene.traverse(o=>{
    if(o instanceof Mesh){
      meshes.push(o);geometries.add(o.geometry);
      (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));
    }
  });
  const cleanup=()=>{geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());};
  const triangleCount=meshes.reduce((sum,m)=>sum+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);
  const box=new Box3().setFromObject(scene),size=box.getSize(new Vector3());
  if(meshes.length!==validation.meshes||triangleCount!==validation.triangles||names.some(n=>!scene.getObjectByName(n))||size.distanceTo(new Vector3(...validation.dimensionsMm.map(v=>v/1000) as [number,number,number]))>1e-5){cleanup();throw new Error('Public spatial fixture failed its shape contract');}
  let assembly:ReturnType<typeof createSpatialAssembly>;
  try {assembly=createSpatialAssembly(scene,validation.componentTriangles);} catch(error){cleanup();throw error;}
  let studio:ReturnType<typeof createSpatialStudioMaterial>;try{studio=createSpatialStudioMaterial(scene);}catch(error){cleanup();throw error;}
  let reflection:ReturnType<typeof createSpatialReflectionMaterial>;try{reflection=createSpatialReflectionMaterial(meshes);}catch(error){cleanup();throw error;}
  const root=new Group();root.add(scene);root.updateMatrixWorld(true);
  const wire=new MeshBasicMaterial({color:'#83c4d7',wireframe:true,transparent:true,opacity:.46,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const topologyBase=new MeshBasicMaterial({color:'#101c29'});
  const bounds=new Box3Helper(box,'#e8c48b');bounds.visible=false;root.add(bounds);
  // Initialize the helper's metric transform before the shared renderer measures the root.
  bounds.updateMatrixWorld(true);root.updateMatrixWorld(true);
  const materialBases=meshes.map(node=>{const lines=new Mesh(node.geometry,wire);lines.visible=false;lines.renderOrder=1;node.add(lines);return {node,lines,material:node.material};});
  let active:SpatialScanMode='material',disposed=false;
  const apply=(controls:SpatialControls)=>{
    const mode=controls.mode;
    const useReflection=mode==='material'&&!!controls.reflection&&!controls.studio,useStudio=mode==='material'&&!!controls.studio&&!controls.reflection;
    if(!useReflection)reflection.restore();
    if(!useStudio)studio.restore();
    if(mode!==active){for(const p of materialBases){p.node.material=mode==='topology'?topologyBase:p.material;p.lines.visible=mode==='topology';}bounds.visible=mode==='bounds';active=mode;}
    if(useStudio&&controls.studio)studio.apply(controls.studio);
    if(useReflection&&controls.reflection)reflection.apply(controls.reflection);
    const frame=assembly.apply(controls);
    // Keep the visible assembly centered without changing its constituent
    // local transforms. Material/topology/bounds restore the original center.
    root.position.copy(frame.center).negate();
    return useReflection?{...frame,reflection:reflection.reading()}:useStudio?{...frame,studioRoughness:studio.roughness()}:frame;
  };
  return {
    root,parts:[],
    update:(_t,stage)=>apply({mode:spatialModeAt(stage),separation:0,isolated:null}),
    setSpatialControls:apply,
    dispose:()=>{if(disposed)return;disposed=true;reflection.restore();studio.restore();cleanup();wire.dispose();topologyBase.dispose();bounds.geometry.dispose();if(Array.isArray(bounds.material))bounds.material.forEach(m=>m.dispose());else bounds.material.dispose();},
  };
}
