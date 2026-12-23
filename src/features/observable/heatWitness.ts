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

export type Vec3=readonly [number,number,number];
type Tensor3=readonly [Vec3,Vec3,Vec3];
// Use the original eigenbasis instead of rounded off-diagonal constants.
function rotationBasis():Tensor3 {
 const a=34*Math.PI/180,b=-23*Math.PI/180;
 return [[Math.cos(a)*Math.cos(b),-Math.sin(a),Math.cos(a)*Math.sin(b)],
 [Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)],[-Math.sin(b),0,Math.cos(b)]];
 }
export function heatTensor(mode:HeatMode):Tensor3 {
 const r=rotationBasis(),v=[.28,.065,.018];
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

/** Instantaneous flux of normalized heat under the constant-tensor infinite-domain model.
 * J=-D grad(T)=T D Sigma^-1 x. Flux streamlines below are spatial integral
 * curves, not trajectories of heat particles or an additional time integrator.
 */
export function heatEigenbasis(mode:HeatMode):{axes:Tensor3;rates:Vec3}{
 const identity:Tensor3=[[1,0,0],[0,1,0],[0,0,1]];
 if(mode==='isotropic')return {axes:identity,rates:[.121,.121,.121]};
 if(mode==='diagonal'){const d=heatTensor(mode);return {axes:identity,rates:[d[0][0],d[1][1],d[2][2]]};}
 const r=rotationBasis();
 return {axes:[[r[0][0],r[1][0],r[2][0]],[r[0][1],r[1][1],r[2][1]],[r[0][2],r[1][2],r[2][2]]],rates:[.28,.065,.018]};
}
export function heatFlux(mode:HeatMode,t:number,point:Vec3){
 if(!Number.isFinite(t)||t<0||t>endTime||point.some(x=>!Number.isFinite(x)))throw new RangeError('invalid flux state');
 const {axes,rates}=heatEigenbasis(mode);const variance=rates.map(d=>sigma0*sigma0+2*t*d);
 const local=axes.map(axis=>dot(axis,point)),q=local.reduce((a,x,i)=>a+x*x/variance[i],0);
 const density=Math.exp(-.5*q)/Math.sqrt((2*Math.PI)**3*variance.reduce((a,b)=>a*b,1));
 const flux=[0,1,2].map(j=>axes.reduce((a,axis,i)=>a+density*rates[i]*local[i]/variance[i]*axis[j],0)) as unknown as Vec3;
 return {density,flux,q};
}
export function heatFluxLines(mode:HeatMode,t:number,count=42){
 if(!Number.isFinite(t)||t<0||t>endTime||!Number.isSafeInteger(count)||count<1||count>128)throw new RangeError('invalid flux state');
 const {axes,rates}=heatEigenbasis(mode),v=rates.map(d=>sigma0*sigma0+2*t*d);
 const lambda=rates.map((d,i)=>d/v[i]),maxLambda=Math.max(...lambda),phi=Math.PI*(3-Math.sqrt(5));
 const norm0=.121/(sigma0*(2*Math.PI*sigma0*sigma0)**1.5)*Math.exp(-.5);
 return Array.from({length:count},(_,i)=>{
  const y=1-2*(i+.5)/count,r=Math.sqrt(1-y*y),theta=phi*i;
  const seed:Vec3=[.14*r*Math.cos(theta),.14*y,.14*r*Math.sin(theta)];
  const local=axes.map(ax=>dot(ax,seed));
  const vertices:{point:Vec3;strength:number}[]=[];
  for(let j=0;j<=40;j++){
   const s=j/40*3.9/maxLambda,c=local.map((x,k)=>x*Math.exp(lambda[k]*s));
   const q=c.reduce((a,x,k)=>a+x*x/v[k],0);if(q>10.5)break;
   const point=[0,1,2].map(k=>axes.reduce((a,ax,l)=>a+ax[k]*c[l],0)) as unknown as Vec3;
   const density=Math.exp(-.5*q)/Math.sqrt((2*Math.PI)**3*v.reduce((a,b)=>a*b,1));
   const strength=density*Math.hypot(...c.map((x,k)=>lambda[k]*x))/norm0;
   vertices.push({point,strength});
  }
  return vertices;
 });
}
