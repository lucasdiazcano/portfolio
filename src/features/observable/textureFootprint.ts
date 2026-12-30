/** Mirrors the public CPU witness in scripts/generate-texture-filtering.py.
 * Texture coordinates are unwrapped base-level texels, not screen pixels. */
export const TEXTURE_CAMERA=Object.freeze({width:640,height:400,texels:1024,heightM:1.25,verticalFov:26,periodM:2,offsetX:.13,offsetY:-.07});
export type TexturePitch=17|30|55;
export type TextureMethod='nearest'|'bilinear'|'mip'|'anisotropic';
export type Point=readonly [number,number];
export type Pixel=readonly [number,number];
export const DEFAULT_PIXEL:Pixel=[320,20];
export const CROP_SIZE=25;
const {width,height,texels,heightM,periodM,offsetX,offsetY,verticalFov}=TEXTURE_CAMERA;
const s=2*Math.tan(verticalFov*Math.PI/360)/height;
function checkPitch(pitch:number):asserts pitch is TexturePitch{
 if(pitch!==17&&pitch!==30&&pitch!==55)throw new RangeError('Unsupported public texture camera pitch');
}
function ray(px:number,py:number,pitch:number){
 checkPitch(pitch);if(!Number.isFinite(px)||!Number.isFinite(py)||px<0||px>width||py<0||py>height)throw new RangeError('Invalid screen ray');
 const p=pitch*Math.PI/180,X=(px-width/2)*s,Y=(height/2-py)*s,sin=Math.sin(p),cos=Math.cos(p),den=sin-Y*cos,T=heightM/den;
 return {sin,cos,den,T,X,Y,U:texels*(offsetX+T*X)/periodM,V:texels*(offsetY+T*(cos+Y*sin))/periodM};
}
export function projectTexel(px:number,py:number,pitch:number):Point{const q=ray(px,py,pitch);return [q.U,q.V]}
export function checkPixel(pixel:Pixel){
 const [x,y]=pixel;if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=width||y<0||y>=height)throw new RangeError('Invalid texture pixel');return pixel;
}
export function cropBounds(pixel:Pixel){
 const [x,y]=checkPixel(pixel),half=Math.floor(CROP_SIZE/2);
 return {x:Math.max(0,Math.min(width-CROP_SIZE,x-half)),y:Math.max(0,Math.min(height-CROP_SIZE,y-half)),size:CROP_SIZE};
}
export function pixelFootprint(pixel:Pixel,pitch:number){
 const [x,y]=checkPixel(pixel),q=ray(x+.5,y+.5,pitch),center:Point=[q.U,q.V],k=texels/periodM;
 const jxx=q.T*s*k,jxy=-heightM*q.cos*q.X/q.den**2*s*k,jyy=-heightM/q.den**2*s*k;
 const A=jxx*jxx+jxy*jxy,B=jxy*jyy,C=jyy*jyy,disc=Math.hypot(A-C,2*B),major=Math.sqrt((A+C+disc)/2),
  minor=Math.abs(jxx*jyy)/major,angle=.5*Math.atan2(2*B,A-C);
 const rel=(p:Point):Point=>[p[0]-center[0],p[1]-center[1]];
 const corners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(p=>rel(projectTexel(p[0],p[1],pitch)));
 const area=Math.abs(corners.reduce((sum,p,i)=>{const b=corners[(i+1)%4];return sum+p[0]*b[1]-p[1]*b[0]},0))/2;
 const count=Math.min(16,Math.max(1,Math.ceil(major/Math.max(1,minor))));
 const mipLod=Math.log2(Math.max(1,major)),anisoLod=Math.log2(Math.max(1,minor,major/count));
 return {center,corners,major,minor,angle,area,ratio:major/minor,jacobian:[jxx,jxy,0,jyy] as const,count,mipLod,anisoLod};
}
export type Footprint=ReturnType<typeof pixelFootprint>;
export function filterProbes(f:Footprint,method:TextureMethod){
 const {center,angle,major,count}=f;
 if(method==='anisotropic'){
  return {lod:f.anisoLod,probes:Array.from({length:count},(_,i)=>{const shift=((i+.5)/count-.5)*major;return [shift*Math.cos(angle),shift*Math.sin(angle)] as Point}),texelCenters:[] as Point[]};
 }
 // One actual lookup at center for nearest, bilinear and isotropic mip.
 // Nearest and bilinear level-zero texel centers are discrete reconstruction
 // samples and are drawn separately from the single filter probe.
 const texelCenters:Point[]=[];
 if(method==='nearest')texelCenters.push([Math.floor(center[0])+.5-center[0],Math.floor(center[1])+.5-center[1]]);
 if(method==='bilinear'){
  const i=Math.floor(center[0]-.5),j=Math.floor(center[1]-.5);
  for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)texelCenters.push([i+dx+.5-center[0],j+dy+.5-center[1]]);
 }
 return {lod:method==='mip'?f.mipLod:0,probes:[[0,0]] as Point[],texelCenters};
}
export function referenceProbes(pixel:Pixel,pitch:number,f=pixelFootprint(pixel,pitch)){
 const [x,y]=checkPixel(pixel),points:Point[]=[];
 for(let j=0;j<16;j++)for(let i=0;i<16;i++){
  const p=projectTexel(x+(i+.5)/16,y+(j+.5)/16,pitch);points.push([p[0]-f.center[0],p[1]-f.center[1]]);
 }
 return points;
}
/** Position of the selected native pixel center in the existing full/far display.
 * CSS transforms scale(2.2) around 50% 20%, exactly matching the exhibit. */
export function displayedPixel(pixel:Pixel,zoom:boolean):Point{
 const [x,y]=checkPixel(pixel),u=(x+.5)/width,v=(y+.5)/height;
 return zoom?[(u-.5)*2.2+.5,(v-.2)*2.2+.2]:[u,v];
}
export function pickedPixel(u:number,v:number,zoom:boolean):Pixel{
 if(!Number.isFinite(u)||!Number.isFinite(v))throw new RangeError('Invalid pointer');
 const x=zoom?(u-.5)/2.2+.5:u,y=zoom?(v-.2)/2.2+.2:v;
 return [Math.max(0,Math.min(width-1,Math.floor(x*width))),Math.max(0,Math.min(height-1,Math.floor(y*height)))];
}
