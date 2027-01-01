/** Original procedural architectural partition. World metres, no external assets, no Boolean/CSG.
 * Current collision mass and roof stay exact. Only front and road-facing walls get real recessed apertures. */
export type Vec3=readonly [number,number,number];
export type FacadeBuilding={x:number;z:number;width:number;depth:number;height:number;color:string};
export type FacadeView='isometric'|'third-person';
export type FaceId='front'|'right'|'back'|'left';
export type FaceFrame={id:FaceId;origin:Vec3;tangent:Vec3;normal:Vec3;length:number;height:number};
export type Opening={building:number;face:FaceId;row:number;column:number;u0:number;u1:number;y0:number;y1:number;depth:number;kind?:'display'|'closed-entry'};
export type FaceProof={building:number;face:FaceId;length:number;height:number;wallArea:number;apertureArea:number;openings:readonly Opening[]};
export type FacadeMesh={positions:Float32Array;normals:Float32Array;indices:Uint16Array|Uint32Array;colors?:Float32Array;triangles:number};
export type FacadeResult={walls:readonly FacadeMesh[];frames:FacadeMesh;panes:FacadeMesh;proof:readonly FaceProof[];openingCount:number;oldTriangles:number;newTriangles:number;triangleDelta:number};
const DEPTH=.16,FRAME_DEPTH=.095,FRAME_WIDTH=.075,MULLION=.058,SILL=.10;
// 20mm real sill above .13m sidewalk avoids coplanar bottom reveal/ground surfaces.
export const STOREFRONT_Y0=.15,STOREFRONT_Y1=2.65;
// Opaque storefront panels retain existing receiver-only pane batch. Their hidden
// physical backing belongs to the existing caster wall at a distinct 20mm depth.
// 40mm reveal overlap covers key light max slope 25/15 across this 20mm gap.
export const STOREFRONT_BACK_DEPTH=.18,STOREFRONT_BACK_MARGIN=.04;
const add=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a:Vec3,s:number):Vec3=>[a[0]*s,a[1]*s,a[2]*s];
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const linear=(v:number)=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
const tint=(rgb:Vec3):Vec3=>[linear(rgb[0]),linear(rgb[1]),linear(rgb[2])];
const frameColors=([[62,66,62],[57,65,67],[69,62,55],[57,68,63],[61,63,70],[64,69,69]] as const).map(tint);
const glassColors=([[66,84,94],[75,95,99],[68,82,91],[79,94,100],[61,78,87]] as const).map(tint);
// Restrained original porteño shopfront joinery. Same existing materials; no invented interior.
const shopFrames=([[106,105,91],[78,105,94],[111,95,77],[91,108,105],[101,95,103],[111,107,94]] as const).map(tint);
const shopPanels=([[79,84,76],[62,87,77],[84,69,54],[72,89,87],[80,73,85],[84,83,73]] as const).map(tint);
const shopGlass=([[80,103,111],[96,111,108],[85,100,110],[104,112,105],[79,102,95],[92,100,108]] as const).map(tint);
function seed(building:number,face:FaceId,row:number,column:number){let h=Math.imul(building+1,0x9e3779b1)^Math.imul(row+1,0x85ebca77)^Math.imul(column+1,0xc2b2ae3d)^(['front','right','back','left'].indexOf(face)+3);h=Math.imul(h^(h>>>16),0x7feb352d);return (h^(h>>>15))>>>0;}
class MeshBuilder{
 private p:number[]=[];private n:number[]=[];private c:number[]=[];private i:number[]=[];
 private readonly colored:boolean;
 constructor(colored=false){this.colored=colored;}
 quad(a:Vec3,b:Vec3,c:Vec3,d:Vec3,color:Vec3=[1,1,1]){
  const normal=cross(sub(b,a),sub(c,a)),length=Math.hypot(...normal);if(length<1e-10)throw new RangeError('Degenerate façade quad');const n=mul(normal,1/length),base=this.p.length/3;
  for(const v of [a,b,c,d]){this.p.push(...v);this.n.push(...n);if(this.colored)this.c.push(...color);}
  this.i.push(base,base+1,base+2,base,base+2,base+3);
 }
 triangle(a:Vec3,b:Vec3,c:Vec3,color:Vec3=[1,1,1]){
  const normal=cross(sub(b,a),sub(c,a)),length=Math.hypot(...normal);if(length<1e-10)throw new RangeError('Degenerate façade triangle');const n=mul(normal,1/length),base=this.p.length/3;
  for(const v of [a,b,c]){this.p.push(...v);this.n.push(...n);if(this.colored)this.c.push(...color);}this.i.push(base,base+1,base+2);
 }
 finish():FacadeMesh{const indices=this.p.length/3>65535?new Uint32Array(this.i):new Uint16Array(this.i);return {positions:new Float32Array(this.p),normals:new Float32Array(this.n),indices,colors:this.colored?new Float32Array(this.c):undefined,triangles:indices.length/3};}
}
export function buildingFaces(b:FacadeBuilding):readonly FaceFrame[]{
 const {x,z,width:w,depth:d,height:h}=b;
 return [
  {id:'front',origin:[x,0,z+d/2],tangent:[1,0,0],normal:[0,0,1],length:w,height:h},
  {id:'right',origin:[x+w/2,0,z],tangent:[0,0,-1],normal:[1,0,0],length:d,height:h},
  {id:'back',origin:[x,0,z-d/2],tangent:[-1,0,0],normal:[0,0,-1],length:w,height:h},
  {id:'left',origin:[x-w/2,0,z],tangent:[0,0,1],normal:[-1,0,0],length:d,height:h},
 ];
}
export function facePoint(face:FaceFrame,u:number,y:number,depth=0):Vec3{return add(add(add(face.origin,mul(face.tangent,u)),[0,y,0]),mul(face.normal,-depth));}
/** Existing front signs/ground fascia preserve their uninterrupted background band. */
export function signBand(building:number,view:FacadeView):readonly[number,number]|null{
 if(building===0)return view==='isometric'?[4.1,6]:[8.4,11.3];
 if(building===1)return [2.7,3.8];
 if(building===3)return [3.1,4.1];
 return null;
}
export function facadeOpenings(b:FacadeBuilding,building:number,face:FaceFrame,view:FacadeView):Opening[]{
 const roadFacing=b.x<0?'right':'left';if(face.id!=='front'&&face.id!==roadFacing)return [];
 const count=Math.floor(face.length/2.5),spacing=face.length/count,width=Math.min(1.32,spacing*.58),height=1.50,band=face.id==='front'?signBand(building,view):null,out:Opening[]=[];
 // All new ground bays share one vertical interval: the existing wall partition
 // matches complete rows to exact global y-cuts. A negative row leaves every old
 // upper seed/column/order unchanged; only the road-facing side is opened.
 if(face.id===roadFacing&&face.height>=STOREFRONT_Y1+.55){
  const shopWidth=Math.min(1.92,spacing*.76,spacing-.85),entry=Math.floor(count/2);
  for(let column=0;column<count;column++){
   const u=-face.length/2+spacing*(column+.5);
   out.push({building,face:face.id,row:-1,column,u0:u-shopWidth/2,u1:u+shopWidth/2,y0:STOREFRONT_Y0,y1:STOREFRONT_Y1,depth:DEPTH,kind:column===entry?'closed-entry':'display'});
  }
 }
 for(let row=0,center=4.1;center+height/2<=face.height-.55;row++,center=4.1+2.7*row){
  const y0=center-height/2,y1=center+height/2;if(band&&y0<band[1]&&y1>band[0])continue;
  for(let column=0;column<count;column++){const u=-face.length/2+spacing*(column+.5);out.push({building,face:face.id,row,column,u0:u-width/2,u1:u+width/2,y0,y1,depth:DEPTH});}
 }
 return out;
}
function rect(out:MeshBuilder,f:FaceFrame,u0:number,u1:number,y0:number,y1:number,d=0,color?:Vec3){
 if(u1-u0<=1e-9||y1-y0<=1e-9)return 0;
 out.quad(facePoint(f,u0,y0,d),facePoint(f,u1,y0,d),facePoint(f,u1,y1,d),facePoint(f,u0,y1,d),color);
 return (u1-u0)*(y1-y0);
}
function reveal(wall:MeshBuilder,f:FaceFrame,w:Opening){
 const {u0,u1,y0,y1,depth:d}=w,p=(u:number,y:number,z:number)=>facePoint(f,u,y,z);
 // All four return faces point into the actual opening. Nothing protrudes outside the footprint.
 wall.quad(p(u0,y0,0),p(u0,y0,d),p(u0,y1,d),p(u0,y1,0));
 wall.quad(p(u1,y0,0),p(u1,y1,0),p(u1,y1,d),p(u1,y0,d));
 wall.quad(p(u0,y0,0),p(u1,y0,0),p(u1,y0,d),p(u0,y0,d));
 wall.quad(p(u0,y1,0),p(u0,y1,d),p(u1,y1,d),p(u1,y1,0));
}
/** The existing frame and opaque dielectric pane batches also own each ground bay.
 * Shallow true wall reveals surround the frame. Closed entry has two solid lower
 * leaves; vitrine has a base kick plate and broad opaque glazing. All frame
 * rectangles partition, rather than layering coplanar overlapping parts. */
function shopParts(frames:MeshBuilder,panes:MeshBuilder,f:FaceFrame,w:Opening){
 const {u0,u1,y0,y1}=w,border=.095,sill=.12,i0=u0+border,i1=u1-border,v0=y0+sill,v1=y1-border,m=(u0+u1)/2,a=m-.035,b=m+.035;
 const fc=shopFrames[w.building%shopFrames.length],pc=shopPanels[w.building%shopPanels.length],gc=shopGlass[seed(w.building,w.face,w.row,w.column)%shopGlass.length];
 const top=y1-.48,lower=w.kind==='closed-entry'?top-.035:y0+.57,part=(x0:number,x1:number,h0:number,h1:number,color:Vec3)=>rect(frames,f,x0,x1,h0,h1,FRAME_DEPTH,color);
 rect(panes,f,u0,u1,y0,y1,w.depth,gc);
 part(u0,i0,y0,y1,fc);part(i1,u1,y0,y1,fc);
 part(i0,i1,y0,v0,fc);part(i0,i1,v1,y1,fc);
 // Closed opaque leaves or broad low stone/painted kick panel.
 if(w.kind==='closed-entry'){
  part(i0,a,v0,lower,pc);part(b,i1,v0,lower,pc);part(a,b,v0,v1,fc);
 }else{
  part(i0,i1,v0,lower,pc);part(a,b,lower,v1,fc);
 }
 part(i0,a,top-.035,top+.035,fc);part(b,i1,top-.035,top+.035,fc);
}
function windowParts(frames:MeshBuilder,panes:MeshBuilder,f:FaceFrame,w:Opening){
 if(w.kind){shopParts(frames,panes,f,w);return;}
 const {u0,u1,y0,y1}=w,fc=frameColors[w.building%frameColors.length],gc=glassColors[seed(w.building,w.face,w.row,w.column)%glassColors.length],i0=u0+FRAME_WIDTH,i1=u1-FRAME_WIDTH,v0=y0+SILL,v1=y1-FRAME_WIDTH,m=(u0+u1)/2,t=y0+.66*(y1-y0),a=m-MULLION/2,b=m+MULLION/2;
 // Pane is behind the actual wall and frame. Opaque tinted dielectric, not an invented room.
 rect(panes,f,u0,u1,y0,y1,w.depth,gc);
 rect(frames,f,u0,i0,y0,y1,FRAME_DEPTH,fc);rect(frames,f,i1,u1,y0,y1,FRAME_DEPTH,fc);
 rect(frames,f,i0,i1,y0,v0,FRAME_DEPTH,fc);rect(frames,f,i0,i1,v1,y1,FRAME_DEPTH,fc);
 rect(frames,f,a,b,v0,v1,FRAME_DEPTH,fc);
 // Two transom segments terminate at the central mullion; no overlap/z fight.
 rect(frames,f,i0,a,t-.025,t+.025,FRAME_DEPTH,fc);rect(frames,f,b,i1,t-.025,t+.025,FRAME_DEPTH,fc);
}
/** Conforming strip triangulation: adjacent row edges have identical vertices.
 * A monotone zipper uses only the necessary boundary cuts, with no coplanar overlap.
 */
function wallStrip(out:MeshBuilder,f:FaceFrame,y0:number,y1:number,bottom:readonly number[],top:readonly number[]){
 let i=0,j=0;const p=(u:number,y:number)=>facePoint(f,u,y);
 while(i<bottom.length-1||j<top.length-1){
  if(i<bottom.length-1&&(j===top.length-1||bottom[i+1]<=top[j+1])){out.triangle(p(bottom[i],y0),p(bottom[i+1],y0),p(top[j],y1));i++;}
  else{out.triangle(p(bottom[i],y0),p(top[j+1],y1),p(top[j],y1));j++;}
 }
 return f.length*(y1-y0);
}
function wallFace(wall:MeshBuilder,frames:MeshBuilder,panes:MeshBuilder,f:FaceFrame,openings:readonly Opening[],building:number,yCuts:readonly number[]):FaceProof{
 const ends=[-f.length/2,f.length/2];let wallArea=0,apertureArea=0;
 const rows=yCuts.slice(0,-1).map((y,i)=>openings.filter(o=>o.y0===y&&o.y1===yCuts[i+1]));
 const cuts=(row:readonly Opening[]|undefined)=>!row?.length?ends:[ends[0],...row.flatMap(o=>[o.u0,o.u1]),ends[1]];
 for(let i=0;i<rows.length;i++){
  const bottom=yCuts[i],top=yCuts[i+1],row=rows[i];
  if(!row.length){wallArea+=wallStrip(wall,f,bottom,top,cuts(rows[i-1]),cuts(rows[i+1]));continue;}
  let u=ends[0];for(const o of row){wallArea+=rect(wall,f,u,o.u0,bottom,top);apertureArea+=(o.u1-o.u0)*(o.y1-o.y0);reveal(wall,f,o);if(o.kind)rect(wall,f,o.u0-STOREFRONT_BACK_MARGIN,o.u1+STOREFRONT_BACK_MARGIN,o.y0-STOREFRONT_BACK_MARGIN,o.y1+STOREFRONT_BACK_MARGIN,STOREFRONT_BACK_DEPTH);windowParts(frames,panes,f,o);u=o.u1;}
  wallArea+=rect(wall,f,u,ends[1],bottom,top);
 }
 return {building,face:f.id,length:f.length,height:f.height,wallArea,apertureArea,openings};
}
export function buildDistrictFacades(buildings:readonly FacadeBuilding[],view:FacadeView):FacadeResult{
 const frames=new MeshBuilder(true),panes=new MeshBuilder(true),walls:FacadeMesh[]=[],proof:FaceProof[]=[];let oldTriangles=0;
 for(const [index,original] of buildings.entries()){
  const b={...original,height:view==='isometric'?Math.min(original.height,6):original.height};if(![b.x,b.z,b.width,b.depth,b.height].every(Number.isFinite)||b.width<2.5||b.depth<2.5||b.height<=0)throw new RangeError('Invalid building mass');
  const wall=new MeshBuilder(),faces=buildingFaces(b).map(f=>({f,openings:facadeOpenings(b,index,f,view)}));
  // Every side shares the same vertical corner cuts, including the non-windowed sides.
  const yCuts=[...new Set([0,b.height,...faces.flatMap(({openings})=>openings.flatMap(o=>[o.y0,o.y1]))])].sort((a,b)=>a-b);
  for(const {f,openings} of faces)proof.push(wallFace(wall,frames,panes,f,openings,index,yCuts));
  const x0=b.x-b.width/2,x1=b.x+b.width/2,z0=b.z-b.depth/2,z1=b.z+b.depth/2,h=b.height;
  wall.quad([x0,h,z1],[x1,h,z1],[x1,h,z0],[x0,h,z0]);wall.quad([x0,0,z0],[x1,0,z0],[x1,0,z1],[x0,0,z1]);walls.push(wall.finish());
  oldTriangles+=12+12*Math.floor(b.width/2)*Math.max(0,Math.floor((b.height-2)/2.5));
 }
 const frameMesh=frames.finish(),paneMesh=panes.finish(),newTriangles=walls.reduce((sum,w)=>sum+w.triangles,0)+frameMesh.triangles+paneMesh.triangles,openingCount=proof.reduce((sum,f)=>sum+f.openings.length,0);
 return {walls,frames:frameMesh,panes:paneMesh,proof,openingCount,oldTriangles,newTriangles,triangleDelta:newTriangles-oldTriangles};
}
