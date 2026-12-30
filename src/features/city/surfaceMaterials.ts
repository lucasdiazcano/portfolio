/** Original, seeded periodic ground materials in physical metres. No external textures. */
export type GroundKind='asphalt'|'concrete';
export const GROUND_SPECS={asphalt:{size:256,tileM:2,seed:0x31a79b},concrete:{size:512,tileM:4,seed:0x7c21f3}} as const;
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
const fract=(v:number)=>v-Math.floor(v);
const mod=(v:number,n:number)=>((v%n)+n)%n;
function hash(x:number,y:number,seed:number){let n=Math.imul(x+1,0x9e3779b1)^Math.imul(y+1,0x85ebca77)^seed;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;}
/** Continuous periodic lattice noise. Each cell wraps before hashing, not after interpolation. */
export function periodicNoise(u:number,v:number,cells:number,seed:number){const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y),a=smooth(x-ix),b=smooth(y-iy);const h=(i:number,j:number)=>hash(mod(i,cells),mod(j,cells),seed);return mix(mix(h(ix,iy),h(ix+1,iy),a),mix(h(ix,iy+1),h(ix+1,iy+1),a),b);}
function stone(u:number,v:number,cells:number,seed:number){const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y);let best=Infinity,tone=.5;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const i=ix+dx,j=iy+dy,a=mod(i,cells),b=mod(j,cells),cx=i+.5+.62*(hash(a,b,seed)-.5),cy=j+.5+.62*(hash(a,b,seed^0x8e9f)-.5),d=(cx-x)**2+(cy-y)**2;if(d<best){best=d;tone=hash(a,b,seed^0x313a)}}
 return {grain:1-smooth((Math.sqrt(best)-.32)/.18),tone};
}
export type GroundSample={rgb:readonly [number,number,number];heightM:number;roughness:number};
/** Height and roughness are linear physical proxies, RGB is authored sRGB reflectance. */
export function sampleGround(kind:GroundKind,u:number,v:number):GroundSample{
 u=fract(u);v=fract(v);const spec=GROUND_SPECS[kind],seed=spec.seed;
 const n=(f:number,s=0)=>periodicNoise(u,v,f,seed^s)-.5;
 if(kind==='asphalt'){
  // Fine aggregate exposed above a darker bitumen binder; broad subdued weathering at sub-metre scales.
  const {grain,tone}=stone(u,v,128,seed),broad=4*n(4,0x13)+3*n(12,0x2b)+2*n(32,0x42),grit=grain*(11+18*(tone-.5))+4*n(256,0x16);
  const c=49+broad+grit;
  return {rgb:[c,c+3,c+6],heightM:.00125*grain+.0006*n(128,0x72)+.0003*n(32,0x28),roughness:clamp(.9-.09*grain+.045*n(32,0x54),.75,.99)};
 }
 // One-metre concrete pavers, staggered across rows. Physical 18mm recessed joints and bevels.
 const X=u*spec.tileM,Y=v*spec.tileM,row=Math.floor(Y),offset=(row&1)*.5,col=Math.floor(X+offset),fx=fract(X+offset),fy=fract(Y),distance=Math.min(fx,1-fx,fy,1-fy);
 const level=smooth((distance-.009)/.017),slab=hash(mod(col,4),mod(row,4),seed^0x32)-.5;
 const broad=7*n(4,0x13)+8*n(16,0x2b)+7*slab,grit=9*n(128,0x13)+4*n(256,0x14),c=143+broad+grit;
 return {rgb:[mix(68,c,level),mix(70,c-2,level),mix(67,c-8,level)],heightM:-.0045*(1-level)+.00055*n(128,0x33)*level+.00024*n(256,0x13)*level,roughness:clamp(mix(.98,.86+.06*n(32,0x42),level),.72,.99)};
}
export function normalFromHeight(left:number,right:number,down:number,up:number,stepM:number):readonly[number,number,number]{
 const x=-(right-left)/(2*stepM),y=-(up-down)/(2*stepM),len=Math.hypot(x,y,1);return [x/len,y/len,1/len];
}
export type GroundTile={size:number;tileM:number;albedo:Uint8Array;normal:Uint8Array;roughness:Uint8Array;height:Float32Array};
export function makeGroundTile(kind:GroundKind):GroundTile{
 const {size,tileM}=GROUND_SPECS[kind],count=size*size,albedo=new Uint8Array(4*count),normal=new Uint8Array(4*count),roughness=new Uint8Array(4*count),height=new Float32Array(count),step=tileM/size;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,j=4*i,s=sampleGround(kind,(x+.5)/size,(y+.5)/size);height[i]=s.heightM;for(let c=0;c<3;c++)albedo[j+c]=Math.round(clamp(s.rgb[c],0,255));albedo[j+3]=255;roughness[j]=roughness[j+1]=roughness[j+2]=Math.round(255*s.roughness);roughness[j+3]=255;}
 const at=(x:number,y:number)=>height[mod(y,size)*size+mod(x,size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const j=4*(y*size+x),n=normalFromHeight(at(x-1,y),at(x+1,y),at(x,y-1),at(x,y+1),step);for(let c=0;c<3;c++)normal[j+c]=Math.round(255*(.5+.5*n[c]));normal[j+3]=255;}
 return {size,tileM,albedo,normal,roughness,height};
}
