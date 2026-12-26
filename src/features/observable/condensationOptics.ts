/** Independent optical specimen. Spherical caps on a pane, viewed normally.
 * Direct Snell transmission through air / water / glass / air and first
 * unpolarized Fresnel reflection; internal multiple paths are omitted.
 * Seeded cyclic modulation of squared radius, inspired by diffusion-driven growth.
 * No claim of a CFD solver, exact physical drying cycle or a camera feed.
 */
export const WATER=1.333,GLASS=1.5,ANGLE=84*Math.PI/180;
type RGB=readonly [number,number,number];
export type Cap={x:number;y:number;radius:number;phase:number;floor:number};
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function fresnel(n1:number,n2:number,cosI:number){
 const c=clamp(cosI),eta=n1/n2,k=1-eta*eta*(1-c*c);
 if(k<=0)return {r:1,c:0};
 const t=Math.sqrt(k),rs=(n1*c-n2*t)/(n1*c+n2*t),rp=(n2*c-n1*t)/(n2*c+n1*t);
 return {r:.5*(rs*rs+rp*rp),c:t};
}
function seedRandom(seed:number){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
export function capsFor(w:number,h:number,seed=20261226):Cap[]{
 const r=seedRandom(seed),out:Cap[]=[];
 const nodes=Array.from({length:12},()=>[.08+.84*r(),.11+.78*r()]);
 const nominal=w<500?115:172;
 // The radius is relative to the pane; maximum footprints never intersect.
 for(let attempt=0;attempt<nominal*18&&out.length<nominal;attempt++){
  const u=r(),radius=h*(u<.57?.007+.013*r():u<.91?.020+.026*r():.041+.022*r());
  const clustered=r()<.66,node=nodes[Math.floor(r()*nodes.length)];
  const x=(clustered?node[0]+(r()+r()-1)*.15:r())*w,y=(clustered?node[1]+(r()+r()-1)*.21:r())*h;
  if(x<radius+2||x>w-radius-2||y<radius+2||y>h-radius-2)continue;
  if(out.some(c=>Math.hypot(x-c.x,y-c.y)<(radius+c.radius)*1.06))continue;
  out.push({x,y,radius,phase:r()*2*Math.PI,floor:.60+.25*r()});
 }
 return out;
}
function smooth(x:number){const t=clamp(x);return t*t*(3-2*t)}
export function radiusAt(c:Cap,t:number){
 // Gentle, diffusion-inspired cyclic demonstration; fixed growth centers.
 const u=.5-.5*Math.cos(t*.26+c.phase);
 return c.radius*Math.sqrt(mix(c.floor*c.floor,1,smooth(u)));
}
function target(x:number,y:number,w:number,h:number):RGB{
 const X=x/w,Y=y/h;
 // Separate optically sampled, procedural background inside the specimen.
 const u=X+.19*Y;
 const cool=.012+.060*Math.exp(-((X-.27)**2+(Y-.48)**2)*7);
 const window=smooth((u-.38)/.065)*(1-smooth((u-.75)/.075))*smooth((Y+.12)/.35)*(1-smooth((Y-.80)/.30));
 const band=.48*smooth((u-.75)/.07)*(1-smooth((u-.86)/.06));
 const frame=1-.91*Math.exp(-(((u-.60)/.019)**2))-.70*Math.exp(-(((Y-.54)/.022)**2));
 const blue=(cool+window*.65+band*.08)*Math.max(.1,frame);
 return [cool*.20+window*.35*Math.max(.1,frame)+band*.60,cool*.55+window*.52*Math.max(.1,frame)+band*.37,blue];
}
const srgbTable=new Uint8ClampedArray(4097);
for(let i=0;i<srgbTable.length;i++){const x=i/4096,y=x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;srgbTable[i]=Math.round(y*255)}
const code=(x:number)=>srgbTable[Math.round(clamp(x/(1+.20*Math.max(0,x)))*4096)];
export function dryPixels(w:number,h:number){const a=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const [r,g,b]=target(x+.5,y+.5,w,h),p=(y*w+x)*4;a[p]=code(.9216*r+.002);a[p+1]=code(.9216*g+.003);a[p+2]=code(.9216*b+.005);a[p+3]=255}return a}
export function paintCaps(pixels:Uint8ClampedArray,base:Uint8ClampedArray,w:number,h:number,caps:readonly Cap[],time:number,lightX:number,lightY:number,wet=1){
 pixels.set(base);const thetaS=Math.sin(ANGLE),thetaC=Math.cos(ANGLE),lx=clamp(lightX,-1,1),ly=clamp(lightY,-1,1);
 // fixed relative glass and backdrop depth; normalized to pane height
 const sheet=h*.12, gap=h*.22;
 for(const cap of caps){
  const a=radiusAt(cap,time)*Math.sqrt(clamp(wet));if(a<.42)continue;
  const R=a/thetaS,x0=Math.max(0,Math.floor(cap.x-a-1)),x1=Math.min(w,Math.ceil(cap.x+a+1)),y0=Math.max(0,Math.floor(cap.y-a-1)),y1=Math.min(h,Math.ceil(cap.y+a+1));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const dx=x+.5-cap.x,dy=y+.5-cap.y,d2=dx*dx+dy*dy;if(d2>(a+.5)**2)continue;
   const radius=Math.sqrt(d2),coverage=clamp(a+.5-radius);if(coverage===0)continue;
   const nx=dx/R,ny=dy/R,ns=nx*nx+ny*ny;if(ns>=1)continue;
   const nz=Math.sqrt(1-ns),height=Math.max(0,R*(nz-thetaC)),aw=fresnel(1,WATER,nz);
   const factor=nz/WATER-aw.c,tx=factor*nx,ty=factor*ny,tz=-1/WATER+factor*nz;
   const wg=fresnel(WATER,GLASS,-tz),ux=tx*WATER/GLASS,uy=ty*WATER/GLASS,ga=fresnel(GLASS,1,wg.c),vx=ux*GLASS,vy=uy*GLASS;
   const sx=x+.5+tx*height/Math.max(.001,-tz)+ux*sheet/Math.max(.001,wg.c)+vx*gap/Math.max(.001,ga.c);
   const sy=y+.5+ty*height/Math.max(.001,-tz)+uy*sheet/Math.max(.001,wg.c)+vy*gap/Math.max(.001,ga.c);
   const T=(1-aw.r)*(1-wg.r)*(1-ga.r),background=target(sx,sy,w,h);
   // First-interface reflection sampled from two finite angular luminaires.
   const rx=2*nz*nx,ry=2*nz*ny,rz=2*nz*nz-1;
   const light1=7.5*Math.exp(-(((rx+.48-lx*.30)/.22)**4)-(((ry+.40-ly*.24)/.36)**4))*Math.max(0,rz);
   const light2=5.5*Math.exp(-(((rx-.56-lx*.18)/.27)**4)-(((ry-.16-ly*.18)/.21)**4))*Math.max(0,rz);
   const amb=.028+.07*Math.max(0,rz),p=(y*w+x)*4;
   pixels[p]=Math.round(mix(base[p],code(T*background[0]+aw.r*(amb*.55+light1*.72+light2)),coverage));
   pixels[p+1]=Math.round(mix(base[p+1],code(T*background[1]+aw.r*(amb*.78+light1*.92+light2*.81)),coverage));
   pixels[p+2]=Math.round(mix(base[p+2],code(T*background[2]+aw.r*(amb+light1+light2*.58)),coverage));
  }
 }
}

// Separate, lazy frozen-frame path. Float64 preserves LUT rounding and order.
const PREPARED_STRIDE=10,MAX_PREPARED_RECORDS=100000; // hard 8 MB allocation ceiling
export type PreparedCaps={rows:Float64Array;records:number;allocatedBytes:number};
export function prepareCaps(w:number,h:number,caps:readonly Cap[],time:number,wet=1):PreparedCaps|null{
 const thetaS=Math.sin(ANGLE),thetaC=Math.cos(ANGLE);
 const scale=Math.sqrt(clamp(wet));let capacity=0;
 for(const cap of caps){const a=radiusAt(cap,time)*scale;if(a<.42)continue;const x0=Math.max(0,Math.floor(cap.x-a-1)),x1=Math.min(w,Math.ceil(cap.x+a+1)),y0=Math.max(0,Math.floor(cap.y-a-1)),y1=Math.min(h,Math.ceil(cap.y+a+1));capacity+=Math.max(0,x1-x0)*Math.max(0,y1-y0);if(capacity>MAX_PREPARED_RECORDS)return null;}
 const rows=new Float64Array(capacity*PREPARED_STRIDE);let used=0;
 // fixed relative glass and backdrop depth; normalized to pane height
 const sheet=h*.12, gap=h*.22;
 for(const cap of caps){
  const a=radiusAt(cap,time)*scale;if(a<.42)continue;
  const R=a/thetaS,x0=Math.max(0,Math.floor(cap.x-a-1)),x1=Math.min(w,Math.ceil(cap.x+a+1)),y0=Math.max(0,Math.floor(cap.y-a-1)),y1=Math.min(h,Math.ceil(cap.y+a+1));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const dx=x+.5-cap.x,dy=y+.5-cap.y,d2=dx*dx+dy*dy;if(d2>(a+.5)**2)continue;
   const radius=Math.sqrt(d2),coverage=clamp(a+.5-radius);if(coverage===0)continue;
   const nx=dx/R,ny=dy/R,ns=nx*nx+ny*ny;if(ns>=1)continue;
   const nz=Math.sqrt(1-ns),height=Math.max(0,R*(nz-thetaC)),aw=fresnel(1,WATER,nz);
   const factor=nz/WATER-aw.c,tx=factor*nx,ty=factor*ny,tz=-1/WATER+factor*nz;
   const wg=fresnel(WATER,GLASS,-tz),ux=tx*WATER/GLASS,uy=ty*WATER/GLASS,ga=fresnel(GLASS,1,wg.c),vx=ux*GLASS,vy=uy*GLASS;
   const sx=x+.5+tx*height/Math.max(.001,-tz)+ux*sheet/Math.max(.001,wg.c)+vx*gap/Math.max(.001,ga.c);
   const sy=y+.5+ty*height/Math.max(.001,-tz)+uy*sheet/Math.max(.001,wg.c)+vy*gap/Math.max(.001,ga.c);
   const T=(1-aw.r)*(1-wg.r)*(1-ga.r),background=target(sx,sy,w,h);
   // First-interface reflection sampled from two finite angular luminaires.
   const rx=2*nz*nx,ry=2*nz*ny,rz=2*nz*nz-1;
   const positiveZ=Math.max(0,rz),amb=.028+.07*positiveZ,p=(y*w+x)*4;
   const i=used++*PREPARED_STRIDE;
   rows[i]=p;rows[i+1]=coverage;rows[i+2]=rx;rows[i+3]=ry;rows[i+4]=positiveZ;rows[i+5]=amb;rows[i+6]=aw.r;rows[i+7]=T*background[0];rows[i+8]=T*background[1];rows[i+9]=T*background[2];
  }
 }
 return {rows:rows.subarray(0,used*PREPARED_STRIDE),records:used,allocatedBytes:rows.byteLength};
}
/** Re-evaluate the two direct studio lights for the already traced, frozen caps.
 * Retain cap order: antialiased edge records can share a destination pixel.
 */
export function paintPreparedCaps(pixels:Uint8ClampedArray,base:Uint8ClampedArray,prepared:PreparedCaps,lightX:number,lightY:number){
 pixels.set(base);const lx=clamp(lightX,-1,1),ly=clamp(lightY,-1,1),a=prepared.rows;
 for(let i=0;i<a.length;i+=PREPARED_STRIDE){
  const p=a[i],coverage=a[i+1],rx=a[i+2],ry=a[i+3],rz=a[i+4],amb=a[i+5],reflection=a[i+6];
  const light1=7.5*Math.exp(-(((rx+.48-lx*.30)/.22)**4)-(((ry+.40-ly*.24)/.36)**4))*rz;
  const light2=5.5*Math.exp(-(((rx-.56-lx*.18)/.27)**4)-(((ry-.16-ly*.18)/.21)**4))*rz;
  pixels[p]=Math.round(mix(base[p],code(a[i+7]+reflection*(amb*.55+light1*.72+light2)),coverage));
  pixels[p+1]=Math.round(mix(base[p+1],code(a[i+8]+reflection*(amb*.78+light1*.92+light2*.81)),coverage));
  pixels[p+2]=Math.round(mix(base[p+2],code(a[i+9]+reflection*(amb+light1+light2*.58)),coverage));
 }
}
