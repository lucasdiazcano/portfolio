import { Box3, Box3Helper, Group, Mesh, MeshBasicMaterial, Vector3, type Material } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ProceduralExhibit } from './proceduralExhibits';

const names = ['Body','TopPlate','LensBarrel','LensGlass','ShutterButton','Dial','Viewfinder'] as const;
export type SpatialScanMode = 'material' | 'topology' | 'components' | 'bounds';
export const spatialModes: readonly SpatialScanMode[] = ['material','topology','components','bounds'];
export function spatialModeAt(stage:number):SpatialScanMode {
  return spatialModes[Math.max(0,Math.min(3,Math.round(stage)))];
}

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
  const box=new Box3().setFromObject(scene),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
  if(meshes.length!==7||triangleCount!==548||names.some(n=>!meshes.some(m=>m.name===n))||size.distanceTo(new Vector3(.14,.118,.103))>1e-5){cleanup();throw new Error('Public spatial fixture failed its shape contract');}
  const root=new Group();root.add(scene);root.updateMatrixWorld(true);
  const wire=new MeshBasicMaterial({color:'#87dbff',wireframe:true,transparent:false});
  const bounds=new Box3Helper(box,'#e8c48b');bounds.visible=false;root.add(bounds);
  // Initialize the helper's metric transform before the shared renderer measures the root.
  bounds.updateMatrixWorld(true);root.updateMatrixWorld(true);
  const original=meshes.map(node=>{
    const base=node.position.clone(),p=node.parent!;
    const c=new Box3().setFromObject(node).getCenter(new Vector3());
    const direction=c.clone().sub(center);if(direction.length()>.001)direction.normalize().multiplyScalar(.027);else direction.set(0,0,0);
    const delta=p.worldToLocal(c.clone().add(direction)).sub(p.worldToLocal(c.clone()));
    return {node,base,delta,material:node.material};
  });
  let active:SpatialScanMode='material',disposed=false;
  return {
    root,parts:[],
    update:(_t,stage)=>{
      const mode=spatialModeAt(stage);
      if(mode!==active){for(const p of original)p.node.material=mode==='topology'?wire:p.material;bounds.visible=mode==='bounds';active=mode;}
      const amount=Math.max(0,1-Math.abs(stage-2));
      for(const p of original)p.node.position.copy(p.base).addScaledVector(p.delta,amount);
    },
    dispose:()=>{if(disposed)return;disposed=true;cleanup();wire.dispose();bounds.geometry.dispose();if(Array.isArray(bounds.material))bounds.material.forEach(m=>m.dispose());else bounds.material.dispose();},
  };
}
