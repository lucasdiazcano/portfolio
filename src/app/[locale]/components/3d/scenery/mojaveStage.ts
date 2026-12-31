import { Box3, BufferGeometry, Matrix4, PerspectiveCamera, Vector3 } from 'three';
export const SCENIC_PITCH=.07;
export const SCENIC_FAR=5000;
export const SKY_RADIUS=120;
const C=Math.cos(SCENIC_PITCH),S=Math.sin(SCENIC_PITCH);
export const STAGE_DEPTH_MARGIN=.75;
/** B maintains a roadside viewpoint; actual device orbit moves it modestly in real 3D space. */
export function virtualPose(direction:Vector3, distance:number, out:Vector3){
 const az=Math.atan2(direction.x,direction.z);
 const x=1.8*Math.sin(az),y=1.90+.22*direction.y,z=.05+.14*(1-Math.cos(az))+.18*Math.tanh((distance-10)/15);
 return out.set(x,y,z);
}
/** Fixed pitch, no scenic yaw: the exact depth extrema are independent of eye X. */
export function localDepthBounds(geometries:readonly BufferGeometry[]){
 let min=Infinity,max=-Infinity;
 for(const g of geometries){const p=g.attributes.position;for(let i=0;i<p.count;i++){const d=-S*p.getY(i)-C*p.getZ(i);min=Math.min(min,d);max=Math.max(max,d);}}
 return {min,max};
}
export function sceneDepthAtEye(local:{min:number;max:number},eye:Vector3,out={min:0,max:0}){
 const offset=S*eye.y+C*eye.z;out.min=local.min+offset;out.max=local.max+offset;return out;
}
export function deviceFarDepth(box:Box3,view:Matrix4,scratch:Vector3){
 let far=0;
 for(let k=0;k<8;k++){scratch.set(k&1?box.max.x:box.min.x,k&2?box.max.y:box.min.y,k&4?box.max.z:box.min.z).applyMatrix4(view);far=Math.max(far,-scratch.z);}
 return far;
}
export function scenicScale(deviceFar:number,sceneMin:number){return Math.max(1,(deviceFar+STAGE_DEPTH_MARGIN)/sceneMin);}
export function updateVirtualCamera(camera:PerspectiveCamera,actual:PerspectiveCamera,eye:Vector3,target:Vector3){
 if(camera.aspect!==actual.aspect||camera.fov!==actual.fov){camera.aspect=actual.aspect;camera.fov=actual.fov;camera.updateProjectionMatrix();}camera.position.copy(eye);camera.up.set(0,1,0);target.set(eye.x,eye.y-S,eye.z-C);
 camera.lookAt(target);camera.updateMatrixWorld(true);
}
export function stageMatrix(actual:Matrix4,virtualInverse:Matrix4,scale:number,out:Matrix4,temp:Matrix4){
 return out.multiplyMatrices(actual,temp.makeScale(scale,scale,scale)).multiply(virtualInverse);
}
