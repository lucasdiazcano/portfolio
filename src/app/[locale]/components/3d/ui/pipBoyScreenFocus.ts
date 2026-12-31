import {Box3,Matrix4,Vector3} from 'three';
import {fitPipBoyDistance} from './pipBoyCameraFit';
export type OrbitSnapshot={direction:Vector3;relativeZoom:number};
export const SCREEN_FOCUS_FILL=.88;
/** Measure the actual plane in world space, fit a camera perpendicular to it.
 * All corners lie inside the fill fraction of both NDC half-axes, portrait or landscape. */
export function fitScreenPlane(matrix:Matrix4,width:number,height:number,aspect:number,fov:number,fill=SCREEN_FOCUS_FILL){
 if(![width,height,aspect,fov,fill,...matrix.elements].every(Number.isFinite)||width<=0||height<=0||aspect<=0||fov<=0||fov>=180||fill<=0||fill>1)throw new Error('Invalid screen fit');
 const center=new Vector3().setFromMatrixPosition(matrix),x=new Vector3().setFromMatrixColumn(matrix,0),y=new Vector3().setFromMatrixColumn(matrix,1);
 const halfWidth=x.length()*width/2,halfHeight=y.length()*height/2;
 if(!(halfWidth>0&&halfHeight>0))throw new Error('Degenerate screen plane');
 const right=x.normalize(),up=y.normalize(),normal=new Vector3().crossVectors(right,up).normalize();
 if(Math.abs(right.dot(up))>1e-8||normal.lengthSq()<.99)throw new Error('Non-orthogonal screen plane');
 const tangent=Math.tan(fov*Math.PI/360)*fill,distance=Math.max(halfWidth/(aspect*tangent),halfHeight/tangent);
 return {center,normal,up,distance,position:center.clone().addScaledVector(normal,distance),width:2*halfWidth,height:2*halfHeight};
}
export function snapshotOrbit(position:Vector3,target:Vector3,bounds:Box3,aspect:number,fov:number):OrbitSnapshot{
 const offset=position.clone().sub(target),distance=offset.length();if(!(distance>0))return {direction:new Vector3(0,0,1),relativeZoom:1};
 const direction=offset.normalize(),fitted=fitPipBoyDistance(bounds,direction,new Vector3(0,1,0),aspect,fov);
 return {direction,relativeZoom:distance/fitted};
}
export function restoredOrbit(snapshot:OrbitSnapshot,bounds:Box3,aspect:number,fov:number){
 const direction=snapshot.direction.clone().normalize(),center=bounds.getCenter(new Vector3()),up=new Vector3(0,1,0),fitted=fitPipBoyDistance(bounds,direction,up,aspect,fov),front=fitPipBoyDistance(bounds,new Vector3(0,0,1),up,aspect,fov),min=Math.min(3,front*.35),max=Math.max(8,fitted*2.5,front*2.5),distance=Math.max(min,Math.min(max,fitted*snapshot.relativeZoom));
 return {center,direction,fitted,min,max,distance,position:center.clone().addScaledVector(direction,distance)};
}

/** Physical CRT UV to enlarged tab target. No reliance on RenderTexture event portal. */
export function focusedTabFromUv(u:number,v:number,viewWidth:number,viewHeight:number):number|null {
  if(![u,v,viewWidth,viewHeight].every(Number.isFinite)||u<0||u>1||v<0||v>1||viewWidth<=0||viewHeight<=0)return null;
  const x=(u-.5)*viewWidth,y=(v-.5)*viewHeight;
  if(Math.abs(y-1.5)>.30)return null;
  for(let i=0;i<4;i++)if(Math.abs(x-(i-1.5)*.95)<=.44)return i;
  return null;
}
