/** Infinite-space projection of the published Matter Engine constant-tensor Gaussian witness.
 * Source: work/anisotropic-heat-witness @560ccaa528e90b90cf6559703c9edd01610609cc.
 * All values are synthetic, mm and seconds, not material measurements. */
export const heatSource='https://github.com/lucasdiazcano/matter-engine/tree/560ccaa528e90b90cf6559703c9edd01610609cc/experiments/anisotropic-heat';
export const sigma0=.25,endTime=1.2;
export type HeatMode='isotropic'|'anisotropic'|'diagonal';
export const diffusivity={
  isotropic:[.121,0,.121],
  anisotropic:[.18527824636486248,.0811287015639714,.11972200016526623],
  diagonal:[.18527824636486248,0,.11972200016526623],
} as const;
export function heatProjection(mode:HeatMode,t:number){
  if(!Number.isFinite(t)||t<0||t>endTime)throw new RangeError('time outside witness');
  const [dxx,dxy,dyy]=diffusivity[mode],s=sigma0*sigma0;
  const xx=s+2*t*dxx,xy=2*t*dxy,yy=s+2*t*dyy;
  const det=xx*yy-xy*xy,disc=Math.hypot(xx-yy,2*xy);
  const major=Math.sqrt((xx+yy+disc)/2),minor=Math.sqrt((xx+yy-disc)/2);
  return {xx,xy,yy,major,minor,angle:Math.atan2(2*xy,xx-yy)/2,peak:1/(2*Math.PI*Math.sqrt(det)),ratio:major/minor};
}
export function heatLevelRadius(mass:number){
  if(!Number.isFinite(mass)||mass<=0||mass>=1)throw new RangeError('invalid enclosed mass');
  return Math.sqrt(-2*Math.log1p(-mass));
}

type Vec3=readonly [number,number,number];
type Tensor3=readonly [Vec3,Vec3,Vec3];
// Use the original eigenbasis instead of rounded off-diagonal constants.
export function heatTensor(mode:HeatMode):Tensor3 {
 const a=34*Math.PI/180,b=-23*Math.PI/180;
 const r:Tensor3=[[Math.cos(a)*Math.cos(b),-Math.sin(a),Math.cos(a)*Math.sin(b)],
 [Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)],[-Math.sin(b),0,Math.cos(b)]];
 const v=[.28,.065,.018];
 const d=r.map((row,i)=>r.map((col,j)=>mode==='isotropic'?(i===j?.121:0):mode==='diagonal'&&i!==j?0:row.reduce((sum,k,l)=>sum+k*col[l]*v[l],0))) as unknown as Tensor3;
 return d;
}
export type HeatCamera={right:Vec3;up:Vec3;depth:Vec3};
export function heatCamera(yaw:number,pitch:number):HeatCamera {
 const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 return {right:[c,0,-s],up:[-s*sp,cp,-c*sp],depth:[s*cp,sp,c*cp]};
}
const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function heatVolumeProjection(mode:HeatMode,t:number,camera:HeatCamera){
 if(!Number.isFinite(t)||t<0||t>endTime)throw new RangeError('time outside witness');
 const d=heatTensor(mode);
 const cov=(a:Vec3,b:Vec3)=>sigma0*sigma0*dot(a,b)+2*t*a.reduce((sum,k,i)=>sum+k*dot(d[i],b),0);
 const {right,up,depth}=camera;
 const xx=cov(right,right),xy=cov(right,up),yy=cov(up,up),xz=cov(right,depth),yz=cov(up,depth),zz=cov(depth,depth);
 const det=xx*yy-xy*xy,invX=yy/det,invY=xx/det,invXY=-xy/det;
 const regX=xz*invX+yz*invXY,regY=xz*invXY+yz*invY;
 const conditionalVariance=zz-xz*regX-yz*regY;
 const disc=Math.hypot(xx-yy,2*xy);
 return {xx,xy,yy,zz,invX,invY,invXY,regX,regY,conditionalVariance,
  peak:1/(2*Math.PI*Math.sqrt(det)),ratio:Math.sqrt((xx+yy+disc)/(xx+yy-disc)),angle:Math.atan2(2*xy,xx-yy)/2};
}
