import { Mesh, MeshStandardMaterial, type Object3D } from 'three';
import type { SpatialStudioControls } from './spatialStudio';
/** Only the target node owns a temporary clone. The source material is
 * shared by four nodes and must never be mutated. */
export function createSpatialStudioMaterial(scene:Object3D){
 const node=scene.getObjectByName('TopPlate__00');
 if(!(node instanceof Mesh)||!(node.material instanceof MeshStandardMaterial)||node.material.name!=='Bead-blasted titanium')throw new Error('Unexpected spatial studio material');
 const original=node.material;
 let clone:MeshStandardMaterial|undefined;
 return {
  apply(studio?:SpatialStudioControls){
   if(!studio){if(clone){node.material=original;clone.dispose();clone=undefined;}return;}
   if(!clone){clone=original.clone();node.material=clone;}
   const roughness=studio.roughness===.29?original.roughness:studio.roughness;
   if(clone.roughness!==roughness)clone.roughness=roughness;
  },
  roughness(){return clone?.roughness;},
  restore(){if(clone){node.material=original;clone.dispose();clone=undefined;}},
 };
}
