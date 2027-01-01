/** Original metric granite curb integrated into the existing sidewalk box.
 * One disjoint top strip and exposed riser, preserving the exact old volume. */
export type SidewalkSide=-1|1;
type V3=readonly[number,number,number];
type V2=readonly[number,number];
export const SIDEWALK_SIZE=[14,.3,70] as const;
export const SIDEWALK_CENTER_Y=-.02;
export const SIDEWALK_CENTER_Z=-5;
export const CURB_WIDTH=.18;
export const CURB_TINT=[.70,.76,.80] as const;
const WHITE=[1,1,1] as const;
const TILE_M=4;
const TOP=.15,BOTTOM=-.15,ROAD=0,LO=-7,HI=7,Z0=-35,Z1=35;
export type CurbMesh={positions:Float32Array;normals:Float32Array;uv:Float32Array;colors:Float32Array;indices:Uint16Array;triangles:number};
export function sidewalkCenter(side:SidewalkSide):[number,number,number]{return [side*16,SIDEWALK_CENTER_Y,SIDEWALK_CENTER_Z];}
/** Same exact original box UV mapping as applyMetricGroundUV. */
export function originalSidewalkUV(p:V3,n:V3,side:SidewalkSide):V2{
 const [x,y,z]=p,[nx,ny,nz]=n,[cx,,cz]=sidewalkCenter(side);
 if(ny>.5)return [(x+cx)/TILE_M,-(z+cz)/TILE_M];
 const u=nx>.5?35-z:nx<-.5?35+z:nz<-.5?7-x:7+x;
 const v=ny<-.5?35+z:.15+y;
 return [u/TILE_M,v/TILE_M];
}
/** Continuous physical-scale wrap across the cap/vertical edge. With both old
 * stagger rows the full exposed U range avoids the longitudinal paver grout:
 * east .03..36m; west .14..47m, alternating by .5m inside the periodic tile.
 * V preserves the original world's 1m longitudinal curb joint phase. */
export function curbUV(p:V3,side:SidewalkSide,face:'cap'|'riser'):V2{
 const [x,y,z]=p,inner=-side*7,edge=side===1?.18:.32;
 const u=face==='cap'?edge+(x-inner):edge+side*(y-TOP);
 return [u/TILE_M,-(z+SIDEWALK_CENTER_Z)/TILE_M];
}
class Builder{
 p:number[]=[];n:number[]=[];uv:number[]=[];c:number[]=[];ids:number[]=[];
 constructor(readonly side:SidewalkSide){}
 face(v:readonly V3[],n:V3,curb?:'cap'|'riser'){
  const b=this.p.length/3;
  for(const p of v){this.p.push(...p);this.n.push(...n);this.uv.push(...(curb?curbUV(p,this.side,curb):originalSidewalkUV(p,n,this.side)));this.c.push(...(curb?CURB_TINT:WHITE));}
  for(let i=1;i<v.length-1;i++)this.ids.push(b,b+i,b+i+1);
 }
 finish():CurbMesh{return {positions:new Float32Array(this.p),normals:new Float32Array(this.n),uv:new Float32Array(this.uv),colors:new Float32Array(this.c),indices:new Uint16Array(this.ids),triangles:this.ids.length/3};}
}
/** Top and exposed side are exact disjoint planar partitions. End faces share
 * the two new boundary cuts via a conforming fan from the outer bottom corner.
 * Old far side and bottom remain their original full rectangles. */
export function makeSidewalkCurbGeometry(side:SidewalkSide):CurbMesh{
 const g=new Builder(side),inner=-side*7,outer=side*7,split=inner+side*CURB_WIDTH;
 const p=(x:number,y:number,z:number):V3=>[x,y,z];
 const top=(a:number,b:number,curb?:'cap')=>g.face([p(a,TOP,Z1),p(b,TOP,Z1),p(b,TOP,Z0),p(a,TOP,Z0)],[0,1,0],curb);
 top(Math.min(inner,split),Math.max(inner,split),'cap');top(Math.min(split,outer),Math.max(split,outer));
 g.face([p(LO,BOTTOM,Z0),p(HI,BOTTOM,Z0),p(HI,BOTTOM,Z1),p(LO,BOTTOM,Z1)],[0,-1,0]);
 const xFace=(x:number,a:number,b:number,n:SidewalkSide,curb?:'riser')=>{
  const start=n===1?Z1:Z0,end=n===1?Z0:Z1;
  g.face([p(x,a,start),p(x,a,end),p(x,b,end),p(x,b,start)],[n,0,0],curb);
 };
 xFace(inner,BOTTOM,ROAD,-side as SidewalkSide);xFace(inner,ROAD,TOP,-side as SidewalkSide,'riser');xFace(outer,BOTTOM,TOP,side);
 const polygon:V2[]=[[LO,BOTTOM],[HI,BOTTOM]];
 if(inner===HI)polygon.push([HI,ROAD]);
 polygon.push([HI,TOP],[split,TOP],[LO,TOP]);
 if(inner===LO)polygon.push([LO,ROAD]);
 const start=polygon.findIndex(([x,y])=>x===outer&&y===BOTTOM);
 const ring=[...polygon.slice(start),...polygon.slice(0,start)];
 g.face(ring.map(([x,y])=>p(x,y,Z1)),[0,0,1]);
 g.face([ring[0],...ring.slice(1).reverse()].map(([x,y])=>p(x,y,Z0)),[0,0,-1]);
 return g.finish();
}
