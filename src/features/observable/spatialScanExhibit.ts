import { Box3, Box3Helper, Group, Mesh, MeshBasicMaterial, Vector3, type Material } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import validation from './generated/spatialValidation.json';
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
  const box=new Box3().setFromObject(scene),size=box.getSize(new Vector3());
  if(meshes.length!==validation.meshes||triangleCount!==validation.triangles||names.some(n=>!scene.getObjectByName(n))||size.distanceTo(new Vector3(...validation.dimensionsMm.map(v=>v/1000) as [number,number,number]))>1e-5){cleanup();throw new Error('Public spatial fixture failed its shape contract');}
  const root=new Group();root.add(scene);root.updateMatrixWorld(true);
  const wire=new MeshBasicMaterial({color:'#83c4d7',wireframe:true,transparent:true,opacity:.46,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const topologyBase=new MeshBasicMaterial({color:'#101c29'});
  const bounds=new Box3Helper(box,'#e8c48b');bounds.visible=false;root.add(bounds);
  // Initialize the helper's metric transform before the shared renderer measures the root.
  bounds.updateMatrixWorld(true);root.updateMatrixWorld(true);
  const materialBases=meshes.map(node=>{const lines=new Mesh(node.geometry,wire);lines.visible=false;lines.renderOrder=1;node.add(lines);return {node,lines,material:node.material};});
  // Explode mechanical assemblies as units along their actual assembly axes.
  const offsets = {Body:[0,0,-.018],TopPlate:[0,.033,0],LensBarrel:[0,0,.045],
    LensGlass:[0,0,.088],ShutterButton:[.024,.06,0],Dial:[-.023,.06,0],Viewfinder:[.006,.055,-.024]} as const;
  const original=names.map(name=>{
    const node=scene.getObjectByName(name)!;
    return {node,base:node.position.clone(),delta:new Vector3(...offsets[name]).multiplyScalar(.82)};
  });
  let active:SpatialScanMode='material',disposed=false;
  return {
    root,parts:[],
    update:(_t,stage)=>{
      const mode=spatialModeAt(stage);
      if(mode!==active){for(const p of materialBases){p.node.material=mode==='topology'?topologyBase:p.material;p.lines.visible=mode==='topology';}bounds.visible=mode==='bounds';active=mode;}
      const amount=Math.max(0,1-Math.abs(stage-2));
      for(const p of original)p.node.position.copy(p.base).addScaledVector(p.delta,amount);
    },
    dispose:()=>{if(disposed)return;disposed=true;cleanup();wire.dispose();topologyBase.dispose();bounds.geometry.dispose();if(Array.isArray(bounds.material))bounds.material.forEach(m=>m.dispose());else bounds.material.dispose();},
  };
}
