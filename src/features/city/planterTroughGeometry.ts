/** Genuine open concrete planters, original metric dimensions, no texture. */
type V3=readonly[number,number,number];
type Color=readonly[number,number,number];
export const CITY_PLANTERS=[[-7,7],[7,-2]] as const;
export const SOIL_LEVEL=.68;
const linear=(x:number)=>{const c=x/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
const srgb=(r:number,g:number,b:number):Color=>[linear(r),linear(g),linear(b)];
const mul=(a:V3,s:number):V3=>[a[0]*s,a[1]*s,a[2]*s],sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:V3)=>mul(a,1/Math.hypot(...a));
const colors={wall:srgb(124,132,123),lip:srgb(143,149,139),inside:srgb(94,102,92),soil:srgb(61,49,36)};
function rng(seed:number){let s=seed>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function ring(x:number,z:number,w:number,d:number,y:number):V3[]{return [[x-w,y,z-d],[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d]];}
export function makeTroughGeometry(){
 const p:number[]=[],n:number[]=[],c:number[]=[],indices:number[]=[];
 function face(vertices:readonly V3[],color:Color){const base=p.length/3,normal=unit(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));for(const v of vertices){p.push(...v);n.push(...normal);c.push(...color);}indices.push(base,base+1,base+2);if(vertices.length===4)indices.push(base,base+2,base+3);}
 for(const [i,[x,z]] of CITY_PLANTERS.entries()){
  const bottom=ring(x,z,.9,2,0),shoulder=ring(x,z,.9,2,.775),top=ring(x,z,.875,1.975,.8),inside=ring(x,z,.755,1.855,.8),lower=ring(x,z,.755,1.855,.11);
  for(let a=0;a<4;a++){const b=(a+1)%4;face([bottom[a],bottom[b],shoulder[b],shoulder[a]],colors.wall);face([shoulder[a],shoulder[b],top[b],top[a]],colors.lip);face([top[a],top[b],inside[b],inside[a]],colors.lip);face([inside[b],inside[a],lower[a],lower[b]],colors.inside);}
  face([bottom[3],bottom[2],bottom[1],bottom[0]],colors.wall);face([lower[0],lower[1],lower[2],lower[3]],colors.inside);
  const random=rng(110+i),nx=4,nz=10,grid:V3[][]=[];
  for(let j=0;j<=nz;j++){const row:V3[]=[];for(let k=0;k<=nx;k++){const edge=k===0||k===nx||j===0||j===nz;row.push([x-.755+1.51*k/nx,SOIL_LEVEL+(edge?0:(random()-.5)*.036),z-1.855+3.71*j/nz]);}grid.push(row);}
  for(let j=0;j<nz;j++)for(let k=0;k<nx;k++){const a=grid[j][k],b=grid[j+1][k],q=grid[j+1][k+1],d=grid[j][k+1],tone=.90+.20*random();face([a,b,q],mul(colors.soil,tone));face([a,q,d],mul(colors.soil,tone));}
 }
 return {positions:new Float32Array(p),normals:new Float32Array(n),colors:new Float32Array(c),indices:new Uint16Array(indices)};
}
