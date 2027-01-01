/** Exact union of the existing collision wall and historical 20mm rear stone cladding.
 * The front brick rectangle is physically part of the exterior, not a coplanar decal. */
import type {Obstacle} from './world';
type V3=readonly[number,number,number];
export type FrontFinish='plaster'|'brick'|'stone';
export type FrontMesh={positions:Float32Array;normals:Float32Array;uv:Float32Array;indices:Uint16Array;triangles:number};
export type FrontGeometry=Record<FrontFinish,FrontMesh>;
export const MUSEUM_FRONT_Z=-8;
export const MUSEUM_FRONT_HEIGHT=5;
export const MUSEUM_BRICK_WIDTH=6.3;
export const MUSEUM_BRICK_Y0=.25;
export const MUSEUM_BRICK_Y1=4.35;
export const MUSEUM_CLADDING_HEIGHT=4.5;
export const MUSEUM_CLADDING_THICKNESS=.02;
export function isMuseumFrontWall(w:Obstacle){return w.z===MUSEUM_FRONT_Z&&w.width===7.5&&w.depth===.5;}
class Builder{
 private p:number[]=[];private n:number[]=[];private uv:number[]=[];private idx:number[]=[];
 quad(v:readonly V3[],n:V3,wall:Obstacle,finish:FrontFinish){
  const b=this.p.length/3;
  for(const p of v){
   this.p.push(...p);this.n.push(...n);
   // Exact original 6.3 × 4.1 PlaneGeometry UV; texture repeat remains 6 × 3.
   if(finish==='brick')this.uv.push((p[0]-(wall.x-MUSEUM_BRICK_WIDTH/2))/MUSEUM_BRICK_WIDTH,(p[1]-MUSEUM_BRICK_Y0)/(MUSEUM_BRICK_Y1-MUSEUM_BRICK_Y0));
   else this.uv.push(0,0);
  }
  this.idx.push(b,b+1,b+2,b,b+2,b+3);
 }
 finish():FrontMesh{return {positions:new Float32Array(this.p),normals:new Float32Array(this.n),uv:new Float32Array(this.uv),indices:new Uint16Array(this.idx),triangles:this.idx.length/3};}
}
/** Boundary extraction on a metric rectilinear partition. Shared cuts make every
 * exposed edge conform; hidden faces between occupied cells are never emitted.
 * Both original collision walls are integrated into three static finish batches. */
export function makeMuseumFrontGeometry(walls:readonly Obstacle[]):FrontGeometry{
 const builders={plaster:new Builder(),brick:new Builder(),stone:new Builder()};
 for(const wall of walls.filter(isMuseumFrontWall)){
  const x=[wall.x-wall.width/2,wall.x-MUSEUM_BRICK_WIDTH/2,wall.x+MUSEUM_BRICK_WIDTH/2,wall.x+wall.width/2];
  const y=[0,MUSEUM_BRICK_Y0,MUSEUM_BRICK_Y1,MUSEUM_CLADDING_HEIGHT,MUSEUM_FRONT_HEIGHT];
  const z=[wall.z-wall.depth/2-MUSEUM_CLADDING_THICKNESS,wall.z-wall.depth/2,wall.z+wall.depth/2];
  // k=0 is only the former slab's visible rear extension; k=1 is entire collision wall.
  const occupied=(i:number,j:number,k:number)=>i>=0&&i<3&&j>=0&&j<4&&k>=0&&k<2&&(k===1||j<3);
  for(let i=0;i<3;i++)for(let j=0;j<4;j++)for(let k=0;k<2;k++){
   if(!occupied(i,j,k))continue;
   const [a,b]=[x[i],x[i+1]],[c,d]=[y[j],y[j+1]],[e,f]=[z[k],z[k+1]];
   const p=(xx:number,yy:number,zz:number):V3=>[xx,yy,zz],material:FrontFinish=k===0?'stone':'plaster';
   if(!occupied(i-1,j,k))builders[material].quad([p(a,c,e),p(a,c,f),p(a,d,f),p(a,d,e)],[-1,0,0],wall,material);
   if(!occupied(i+1,j,k))builders[material].quad([p(b,c,f),p(b,c,e),p(b,d,e),p(b,d,f)],[1,0,0],wall,material);
   if(!occupied(i,j-1,k))builders[material].quad([p(a,c,e),p(b,c,e),p(b,c,f),p(a,c,f)],[0,-1,0],wall,material);
   if(!occupied(i,j+1,k))builders[material].quad([p(a,d,f),p(b,d,f),p(b,d,e),p(a,d,e)],[0,1,0],wall,material);
   if(!occupied(i,j,k-1))builders[material].quad([p(b,c,e),p(a,c,e),p(a,d,e),p(b,d,e)],[0,0,-1],wall,material);
   if(!occupied(i,j,k+1)){
    const front:FrontFinish=k===1&&i===1&&j===1?'brick':material;
    builders[front].quad([p(a,c,f),p(b,c,f),p(b,d,f),p(a,d,f)],[0,0,1],wall,front);
   }
  }
 }
 return {plaster:builders.plaster.finish(),brick:builders.brick.finish(),stone:builders.stone.finish()};
}
