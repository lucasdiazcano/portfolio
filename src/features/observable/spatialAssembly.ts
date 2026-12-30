import {readSpatialReflection,type SpatialReflectionControls} from './spatialReflection';
import {readSpatialStudio,type SpatialStudioControls} from './spatialStudio';
import { Box3, Mesh, Vector3, type Object3D } from 'three';

export const spatialComponents = ['Body','TopPlate','LensBarrel','LensGlass','ShutterButton','Dial','Viewfinder'] as const;
export type SpatialComponent = typeof spatialComponents[number];
export const spatialModes = ['material','topology','components','bounds'] as const;
export type SpatialScanMode = typeof spatialModes[number];
export type SpatialControls = { mode:SpatialScanMode; separation:number; isolated:SpatialComponent|null;studio?:SpatialStudioControls;reflection?:SpatialReflectionControls };
export type SpatialFrame = {
  radius:number; center:Vector3; separation:number; isolated:SpatialComponent|null;
  visible:readonly SpatialComponent[]; triangles:number;studioRoughness?:number;reflection?:{assigned:number;bands:number;axis:number[];normal:string};
};
export const isSpatialComponent = (name:unknown):name is SpatialComponent =>
  typeof name==='string' && (spatialComponents as readonly string[]).includes(name);

export function spatialModeAt(stage:number):SpatialScanMode {
  return Number.isFinite(stage)?spatialModes[Math.max(0,Math.min(3,Math.round(stage)))]: 'material';
}
export function readSpatialControls(dataset?:DOMStringMap):SpatialControls {
  const mode=dataset?.stage!==undefined && /^[0-3]$/.test(dataset.stage)?spatialModes[Number(dataset.stage)]:'material';
  if(mode!=='components'){const conflict=dataset?.studioEnabled==='true'&&dataset.reflectionEnabled==='true',studio=conflict?undefined:readSpatialStudio(dataset),reflection=conflict?undefined:readSpatialReflection(dataset);return {mode,separation:0,isolated:null,...(studio?{studio}:{}),...(reflection?{reflection}:{})};}
  const raw=dataset?.assemblySeparation;
  const percent=raw!==undefined && /^(?:0|[1-9]\d?|100)$/.test(raw)?Number(raw):0;
  return {mode,separation:percent/100,isolated:isSpatialComponent(dataset?.assemblyIsolated)?dataset.assemblyIsolated:null};
}

/** Fit a sphere in both perspective frustum axes, including a visual margin. */
export function spatialFitDistance(radius:number,fovDegrees:number,aspect:number) {
  if(!Number.isFinite(radius)||radius<=0||!Number.isFinite(fovDegrees)||fovDegrees<=0||fovDegrees>=180||!Number.isFinite(aspect)||aspect<=0)throw new RangeError('invalid camera fit');
  const vertical=fovDegrees*Math.PI/360;
  const halfAngle=Math.min(vertical,Math.atan(Math.tan(vertical)*aspect));
  return radius/Math.sin(halfAngle)*1.18+.18;
}

const offsets:Record<SpatialComponent,readonly [number,number,number]>={
  Body:[0,0,-.018],TopPlate:[0,.033,0],LensBarrel:[0,0,.045],
  LensGlass:[0,0,.088],ShutterButton:[.024,.06,0],Dial:[-.023,.06,0],Viewfinder:[.006,.055,-.024],
};
const triangles=(mesh:Mesh)=>(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;

/** Authoritative positions and group visibility from the validated GLB.
 * Bounds computed once before overlay meshes are attached; each group is
 * a top-level node. Readout counts actual loaded mesh triangles, not clones.
 */
export function createSpatialAssembly(scene:Object3D,expected:Readonly<Record<SpatialComponent,number>>) {
  scene.updateMatrixWorld(true);
  const origin=new Vector3().applyMatrix4(scene.matrixWorld);
  const pieces=spatialComponents.map(name=>{
    const node=scene.getObjectByName(name);
    if(!node || node.parent!==scene)throw new Error('Spatial assembly group missing or nested: '+name);
    const base=node.position.clone(),delta=new Vector3(...offsets[name]).multiplyScalar(.82);
    const box=new Box3().setFromObject(node);
    let count=0;
    node.traverse(child=>{if(child instanceof Mesh)count+=triangles(child);});
    if(box.isEmpty()||count!==expected[name])throw new Error('Spatial component topology mismatch: '+name);
    const worldDelta=delta.clone().applyMatrix4(scene.matrixWorld).sub(origin);
    return {name,node,base,delta,worldDelta,box,count};
  });
  const box=new Box3(),scratch=new Box3(),center=new Vector3(),extent=new Vector3();
  let frame:SpatialFrame|undefined;
  let previous:SpatialControls|undefined;
  return {
    apply(input:SpatialControls):SpatialFrame {
      // Validate again at the scene boundary for direct users of this adapter.
      const componentMode=input.mode==='components';
      const separation=componentMode&&Number.isFinite(input.separation)?Math.max(0,Math.min(1,input.separation)):0;
      const isolated=componentMode&&isSpatialComponent(input.isolated)?input.isolated:null;
      const mode=componentMode?'components':input.mode;
      if(frame&&previous?.mode===mode&&previous.separation===separation&&previous.isolated===isolated)return frame;
      box.makeEmpty();
      const visible:SpatialComponent[]=[];
      let count=0;
      for(const p of pieces) {
        p.node.position.copy(p.base).addScaledVector(p.delta,separation);
        p.node.visible=isolated===null||isolated===p.name;
        if(p.node.visible) {
          visible.push(p.name);count+=p.count;
          scratch.copy(p.box).translate(p.worldDelta.clone().multiplyScalar(separation));
          box.union(scratch);
        }
      }
      box.getCenter(center);box.getSize(extent);
      frame={center:center.clone(),radius:extent.length()/2,separation,isolated,visible,triangles:count};
      previous={mode,separation,isolated};
      return frame;
    },
  };
}
