import { heatCamera, heatVolumeProjection, heatLevelRadius, heatTensor, heatFluxLines, sigma0, type HeatMode } from './heatWitness';

/**
 * Exact orthographic Gaussian marginal plus shaded ellipsoidal level surfaces.
 * Hue/opacity are an editorial transfer function, not measured temperature.
 * No sampling grid, GPU context, or numerical diffusion.
 */
export function renderHeatVolume(ctx:CanvasRenderingContext2D,mode:HeatMode,t:number,yaw:number,pitch:number,showFlux=false,annotationScale=1){
 const w=ctx.canvas.width,h=ctx.canvas.height,scale=h/4.5,cx=w*.5,cy=h*.48;
 const camera=heatCamera(yaw,pitch),p=heatVolumeProjection(mode,t,camera);
 const img=ctx.createImageData(w,h),data=img.data;
 const peak0=1/(2*Math.PI*sigma0*sigma0),ratio=p.peak/peak0;
 const shell=heatLevelRadius(.9)**2,core=heatLevelRadius(.5)**2;
 const variance=Math.max(1e-8,p.conditionalVariance);
 const clamp=(x:number)=>Math.max(0,Math.min(1,x));
 for(let j=0;j<h;j++){
  const y=(cy-j)/scale;
  for(let i=0;i<w;i++){
   const x=(i-cx)/scale;
   const rx=p.invX*x+p.invXY*y,ry=p.invXY*x+p.invY*y,q=x*rx+y*ry;
   const projected=ratio*Math.exp(-.5*q);
   const glow=Math.pow(projected,.48);
   const tone=Math.log1p(20*projected)/Math.log(21);
   // Shade the real front intersection of an ellipsoidal level surface.
   const z=q<shell?Math.sqrt((shell-q)/variance):0;
   const nx=rx-p.regX*z,ny=ry-p.regY*z;
   const light=q<shell?Math.max(0,(.48*nx+.65*ny+.58*z)/Math.max(1e-8,Math.hypot(nx,ny,z))):0;
   const surface=q<shell?Math.pow(clamp(1-z*Math.sqrt(variance/shell)),2):0;
   const inner=Math.exp(-Math.pow((q-core)/.085,2))*.42,outer=Math.exp(-Math.pow((q-shell)/.13,2))*.36;
   const xx=(i-cx)/w,yy=(j-cy)/h,base=Math.exp(-5*(xx*xx+yy*yy));
   const edge=Math.exp(-q*.13)*surface;
   const warm=clamp((tone-.31)/.38),hot=warm*warm*(3-2*warm);
   const glowAlpha=Math.pow(tone,.94);
   const coldR=18+12*tone,coldG=75+110*tone,coldB=140+92*tone;
   const hotR=255,hotG=145+90*tone,hotB=44+90*tone;
   const rColor=coldR+(hotR-coldR)*hot,gColor=coldG+(hotG-coldG)*hot,bColor=coldB+(hotB-coldB)*hot;
   const shine=edge*light*1.3;
   const o=4*(j*w+i);
   data[o]=Math.min(255,4+8*base+glow*8+glowAlpha*rColor+shine*36+inner*227+outer*45);
   data[o+1]=Math.min(255,9+12*base+glow*33+glowAlpha*gColor+shine*95+inner*168+outer*185);
   data[o+2]=Math.min(255,17+19*base+glow*72+glowAlpha*bColor+shine*147+inner*85+outer*245);
   data[o+3]=255;
  }
 }
 ctx.putImageData(img,0,0);
 // The raster projection uses device pixels; keep measurement marks readable
 // at a fixed CSS size when painting a high-density backing store.
 ctx.save();
 ctx.scale(annotationScale,annotationScale);
 const ah=h/annotationScale,ascale=scale/annotationScale,acx=cx/annotationScale,acy=cy/annotationScale;
 const project=(x:number,y:number,z:number)=>[acx+ascale*(x*camera.right[0]+y*camera.right[1]+z*camera.right[2]),acy-ascale*(x*camera.up[0]+y*camera.up[1]+z*camera.up[2])];
 const line=(a:number[],b:number[])=>{ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();};
 ctx.strokeStyle='rgba(123,170,198,.19)';ctx.lineWidth=.65;
 for(let k=-2;k<=2;k+=.5){
  line(project(k,-1.72,-2),project(k,-1.72,2));
  line(project(-2,-1.72,k),project(2,-1.72,k));
 }
 // The shell is a transformed unit sphere under the full covariance factor L.
 const D=heatTensor(mode),s=sigma0*sigma0;
 const a=s+2*t*D[0][0],b=2*t*D[1][0],c=s+2*t*D[1][1],d=2*t*D[2][0],e=2*t*D[2][1],f=s+2*t*D[2][2];
 const l00=Math.sqrt(a),l10=b/l00,l20=d/l00,l11=Math.sqrt(c-l10*l10),l21=(e-l20*l10)/l11,l22=Math.sqrt(f-l20*l20-l21*l21);
 const surfacePoint=(lat:number,lon:number)=>{
  const r=1.94,x=r*Math.cos(lat)*Math.cos(lon),y=r*Math.sin(lat),z=r*Math.cos(lat)*Math.sin(lon);
  const v=[l00*x,l10*x+l11*y,l20*x+l21*y+l22*z] as const;
  return {p:project(...v),depth:v[0]*camera.depth[0]+v[1]*camera.depth[1]+v[2]*camera.depth[2]};
 };
 ctx.lineWidth=.6;
 if(!showFlux){
 for(let k=0;k<9;k++){
  const lat=(k-4)*Math.PI/10;
  let prev=surfacePoint(lat,0);
  for(let j=1;j<=96;j++){
   const next=surfacePoint(lat,j/96*Math.PI*2);
   ctx.strokeStyle=next.depth>0?'rgba(169,226,248,.25)':'rgba(169,226,248,.055)';
   line(prev.p,next.p);prev=next;
  }
 }
 for(let k=0;k<12;k++){
  let prev=surfacePoint(-Math.PI/2,k*Math.PI/6);
  for(let j=1;j<=48;j++){
   const next=surfacePoint(-Math.PI/2+j/48*Math.PI,k*Math.PI/6);
   ctx.strokeStyle=next.depth>0?'rgba(169,226,248,.24)':'rgba(169,226,248,.045)';
   line(prev.p,next.p);prev=next;
  }
 }
 }else {
  // Instantaneous integral curves of J=-D grad(T). Back-to-front order
  // preserves the three-dimensional cue; stroke opacity encodes flux strength.
  const segments:{a:number[];b:number[];depth:number;strength:number}[]=[];
  const curves=heatFluxLines(mode,t,34);
  for(const curve of curves){
   for(let i=1;i<curve.length;i++){
    const a=curve[i-1],b=curve[i],depth=b.point[0]*camera.depth[0]+b.point[1]*camera.depth[1]+b.point[2]*camera.depth[2];
    segments.push({a:project(...a.point),b:project(...b.point),depth,strength:.5*(a.strength+b.strength)});
   }
  }
  segments.sort((a,b)=>a.depth-b.depth);
  ctx.lineCap='round';
  for(const seg of segments){
   const energy=Math.min(1,Math.log1p(600*seg.strength)/Math.log(601));
   const visibility=seg.depth<0?.34:1,alpha=(.86*energy)*visibility;
   const red=Math.round(80+170*energy),green=Math.round(177+35*energy),blue=Math.round(240-110*energy);
   ctx.strokeStyle=`rgba(${red},${green},${blue},${alpha*.18})`;
   ctx.lineWidth=2.6+3*energy;line(seg.a,seg.b);
   ctx.strokeStyle=`rgba(${red},${green},${blue},${alpha})`;
   ctx.lineWidth=.65+1.15*energy;line(seg.a,seg.b);
  }
  // Arrowheads on selected integral curves mark outward flux, not particles.
  for(const curve of curves.filter((_,i)=>i%3===0)){
   const n=Math.floor(curve.length*.57);if(n<1)continue;
   const a=project(...curve[n-1].point),b=project(...curve[n].point),dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
   if(len<.25)continue;
   const ux=dx/len,uy=dy/len,h=4.2;
   ctx.strokeStyle='rgba(233,232,196,.78)';ctx.lineWidth=.8;
   line(b,[b[0]-h*ux+h*.50*uy,b[1]-h*uy-h*.50*ux]);
   line(b,[b[0]-h*ux-h*.50*uy,b[1]-h*uy+h*.50*ux]);
  }
  ctx.lineCap='butt';
 }
 ctx.strokeStyle='rgba(170,205,224,.45)';
 line(project(-2,-1.72,-2),project(2,-1.72,-2));line(project(2,-1.72,-2),project(2,-1.72,2));
 const origin=project(0,-1.72,0);
 ctx.font='11px ui-monospace,monospace';ctx.textBaseline='middle';
 for(const [label,v,color] of [['X',[1,0,0],'#e8c48b'],['Y',[0,1,0],'#a2e8ff'],['Z',[0,0,1],'#bbc7e6']] as const){
  const q=project(v[0],-1.72+v[1],v[2]);ctx.strokeStyle=color;ctx.fillStyle=color;line(origin,q);ctx.fillText(label,q[0]+3,q[1]+3);
 }
 const disc=Math.hypot(p.xx-p.yy,2*p.xy),major=Math.sqrt((p.xx+p.yy+disc)/2),minor=Math.sqrt((p.xx+p.yy-disc)/2);
 for(const [mass,col,dash] of [[.5,'rgba(255,213,143,.72)',[]],[.9,'rgba(155,227,252,.78)',[4,4]]] as const){
  ctx.strokeStyle=col;ctx.lineWidth=.9;ctx.setLineDash([...dash]);ctx.beginPath();
  ctx.ellipse(acx,acy,ascale*heatLevelRadius(mass)*major,ascale*heatLevelRadius(mass)*minor,-p.angle,0,Math.PI*2);ctx.stroke();
 }
 ctx.setLineDash([]);
 ctx.fillStyle='#b6ccdf';ctx.strokeStyle='#b6ccdf';ctx.lineWidth=1;
 const sx=15,sy=ah-15;line([sx,sy],[sx+ascale,sy]);line([sx,sy-3],[sx,sy+3]);line([sx+ascale,sy-3],[sx+ascale,sy+3]);ctx.fillText('1 mm',sx+ascale*.5-15,sy-9);
 ctx.restore();
}
