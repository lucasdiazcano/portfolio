import {BufferGeometry,Float32BufferAttribute} from 'three';
/** Original folded metal roof panel. Metric thickness, large trapezoid-like
 * corrugation and a bent end controlled by the structural sheet span.
 * Closed top/bottom/rims, original 3D geometry, no alpha-card silhouette. */
export const ROOF_RIB_PITCH=.42,ROOF_RIB_HEIGHT=.052,ROOF_THICKNESS=.004;
export function makeCorrugatedSheet(width:number,length:number,slope:number,bend=0,tear=0){
 if(!(width>.25&&length>.5&&Math.abs(slope)<.3&&Math.abs(bend)<.3&&tear>=0&&tear<.35*length))throw Error('Invalid roof sheet dimensions');
 const cols=Math.max(4,Math.ceil(width/ROOF_RIB_PITCH)*4),rows=2,stride=cols+1,layer=stride*(rows+1);
 const p:number[]=[],index:number[]=[];
 for(let side=0;side<2;side++)for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols,v=j/rows,x=width*(u-.5);
  // Truncated/corrugated end on one edge; damage grows toward the unsupported
  // outer corner, not randomized per triangle. All shared vertices identical.
  const z=length*(v-.5)-tear*Math.pow(u,3)*Math.pow(v,2);
  const f=(((x+width/2)/ROOF_RIB_PITCH)%1+1)%1;
  const rib=ROOF_RIB_HEIGHT*Math.max(0,Math.min(1,(.29-Math.abs(f-.5))/.13));
  const y=slope*x+rib+bend*Math.pow(Math.max(0,(u-.85)/.15),2)*Math.pow(Math.max(0,(v-.84)/.16),2)-side*ROOF_THICKNESS;
  p.push(x,y,z);
 }
 const quad=(a:number,b:number,c:number,d:number)=>index.push(a,b,c,a,c,d);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const a=j*stride+i,b=a+1,c=b+stride,d=a+stride;
  quad(a,d,c,b);quad(a+layer,b+layer,c+layer,d+layer);
 }
 // Build four boundary rims with opposite edge orientation to each top face.
 for(let i=0;i<cols;i++){
  const a=i,b=i+1;quad(a,b,b+layer,a+layer);
  const c=rows*stride+i,d=c+1;quad(c,c+layer,d+layer,d);
 }
 for(let j=0;j<rows;j++){
  const a=j*stride,b=a+stride;quad(a,a+layer,b+layer,b);
  const c=j*stride+cols,d=c+stride;quad(c,d,d+layer,c+layer);
 }
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setIndex(index);g.computeVertexNormals();g.computeBoundingBox();return g;
}

/** Conforming rectilinear shell union. Every point comes from the same
 * world coordinate arrays, all six neighboring cells checked, so touching
 * wall/corner cells share exact edges and no interior/coplanar cap survives.
 */
export type WallMaterial=1|3;
export function makeConformingShell(xs:number[],ys:number[],zs:number[],solid:(x:number,y:number,z:number)=>boolean,plinthY:number){
 if(![xs,ys,zs].every(a=>a.length>1&&a.every((x,i)=>!i||x>a[i-1])))throw Error('Invalid conforming shell coordinates');
 const p:Record<WallMaterial,number[]>={1:[],3:[]},n:Record<WallMaterial,number[]>={1:[],3:[]},idx:Record<WallMaterial,number[]>={1:[],3:[]};
 const mid=(a:number,b:number)=>(a+b)*.5,has=(i:number,j:number,k:number)=>i>=0&&j>=0&&k>=0&&i<xs.length-1&&j<ys.length-1&&k<zs.length-1&&solid(mid(xs[i],xs[i+1]),mid(ys[j],ys[j+1]),mid(zs[k],zs[k+1]));
 const quad=(k:WallMaterial,verts:number[][],norm:number[])=>{
  const a=verts[0],b=verts[1],c=verts[2],e=b.map((x,i)=>x-a[i]),f=c.map((x,i)=>x-a[i]);
  const cross=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];
  if(cross.reduce((sum,x,i)=>sum+x*norm[i],0)<0)verts.reverse();
  const first=p[k].length/3;for(const q of verts){p[k].push(...q);n[k].push(...norm);}
  idx[k].push(first,first+1,first+2,first,first+2,first+3);
 };
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++)for(let k=0;k<zs.length-1;k++)if(has(i,j,k)){
  const a=xs[i],b=xs[i+1],c=ys[j],d=ys[j+1],e=zs[k],f=zs[k+1],m:WallMaterial=mid(c,d)<plinthY?3:1;
  if(!has(i-1,j,k))quad(m,[[a,c,e],[a,d,e],[a,d,f],[a,c,f]],[-1,0,0]);
  if(!has(i+1,j,k))quad(m,[[b,c,e],[b,d,e],[b,d,f],[b,c,f]],[1,0,0]);
  if(!has(i,j-1,k))quad(m,[[a,c,e],[b,c,e],[b,c,f],[a,c,f]],[0,-1,0]);
  if(!has(i,j+1,k))quad(m,[[a,d,e],[b,d,e],[b,d,f],[a,d,f]],[0,1,0]);
  if(!has(i,j,k-1))quad(m,[[a,c,e],[b,c,e],[b,d,e],[a,d,e]],[0,0,-1]);
  if(!has(i,j,k+1))quad(m,[[a,c,f],[b,c,f],[b,d,f],[a,d,f]],[0,0,1]);
 }
 return ([1,3] as const).map(kind=>{const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p[kind],3));g.setAttribute('normal',new Float32BufferAttribute(n[kind],3));g.setIndex(idx[kind]);return {kind,g};});
}

/** Exact actual shelter wall dimensions and all occupancy cuts, shared by
 * production geometry and independent ray/topology tests. */
export function makeShelterWallShell(x:number,y:number,z:number,w:number,d:number,h:number,t=.22){
 const front=z+d/2,doorWidth=1.34,winW=1.65,doorX=x-w*.22,wx=x+w*.19,wLeft=x-w/2,wRight=x+w/2,doorL=doorX-doorWidth/2,doorR=doorX+doorWidth/2,winL=wx-winW/2,winR=wx+winW/2;
 const sorted=(a:number[])=>[...new Set(a)].sort((a,b)=>a-b);
 const za=z-d/2-t/2,zz0=z-d/2+t/2,zz1=front-t/2,zb=front+t/2,span=zz1-zz0,steps=[.82,.49,.67],zs=[zz0,zz0+span*.30,zz0+span*.63,zz1];
 const xs=sorted([wLeft,wLeft+t,doorL,doorR,winL,winR,wRight-t,wRight]),ys=sorted([y,y+.78,y+.92,y+2.15,...steps.map(k=>y+h*k),y+h]),depths=[za,...zs,zb];
 const solid=(xx:number,yy:number,zz:number)=>{
  if(zz<zz0)return true;
  if(zz>zz1)return !((xx>doorL&&xx<doorR&&yy<y+2.15)||(xx>winL&&xx<winR&&yy>y+.92&&yy<y+2.15));
  if(xx<wLeft+t)return true;
  if(xx>wRight-t)return yy<y+h*steps[Math.min(2,zs.findIndex(q=>q>zz)-1)];
  return false;
 };
 return {surfaces:makeConformingShell(xs,ys,depths,solid,y+.78),xs,ys,depths,zs,steps,solid,front,doorL,doorR,winL,winR,winW,wx,wRight};
}
