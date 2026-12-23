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
