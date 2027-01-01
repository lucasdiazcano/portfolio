/** Original rigid jacket/hiking pack assembly. Local metric geometry, no cloth
 * simulation or changes to the avatar rig. One indexed vertex-color batch. */
import * as THREE from 'three';
type P=readonly [number,number,number];
type RGB=readonly [number,number,number];
type Ring=readonly [number,number,number,number]; // y, rx, rz, center z
const rgba=(hex:string):RGB=>{const c=new THREE.Color(hex);return [c.r,c.g,c.b];};
const JACKET=rgba('#b96846'),HEM=rgba('#8f523b'),PLACKET=rgba('#8d4d35'),ZIP=rgba('#a68c71'),PACK=rgba('#304944'),POCKET=rgba('#3a544b'),TRIM=rgba('#243b36'),STRAP=rgba('#344942'),PATCH=rgba('#a4aa84'),BADGE=rgba('#d29563');
const mix=(a:RGB,b:RGB,t:number):RGB=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,a[2]*(1-t)+b[2]*t];
export const JACKET_RINGS=[
 [.835,.174,.132,.003],[.88,.204,.150,.004],
 [1.17,.248,.172,.005],[1.31,.276,.180,.002],[1.395,.282,.160,0],
 [1.465,.226,.129,-.005],[1.515,.119,.092,-.006],
] as const satisfies readonly Ring[];
const POW=.76;
const signedPow=(x:number,e:number)=>Math.sign(x)*Math.pow(Math.abs(x),e);
class Assembly{
 private p:number[]=[];private n:number[]=[];private c:number[]=[];private idx:number[]=[];
 append(g:THREE.BufferGeometry,pigment:RGB|((v:THREE.Vector3)=>RGB)){
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),index=g.getIndex(),base=this.p.length/3;
  const v=new THREE.Vector3();
  for(let j=0;j<p.count;j++){v.fromBufferAttribute(p,j);this.p.push(...v.toArray());this.n.push(n.getX(j),n.getY(j),n.getZ(j));this.c.push(...(typeof pigment==='function'?pigment(v):pigment));}
  if(index)for(let j=0;j<index.count;j++)this.idx.push(base+index.getX(j));else for(let j=0;j<p.count;j++)this.idx.push(base+j);
  g.dispose();
 }
 finish(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.idx);g.computeBoundingBox();g.computeBoundingSphere();return g;}
}
/** Closed ordered superellipse loft. Side normals are smoothly indexed.
 * Caps intentionally share perimeter normals for rounded fabric ends. */
function loft(rings:readonly Ring[],e:number,sides:number,offsetX=0){
 const p:number[]=[],idx:number[]=[];
 for(const [y,rx,rz,cz] of rings)for(let j=0;j<sides;j++){
  const a=j*2*Math.PI/sides;p.push(offsetX+rx*signedPow(Math.sin(a),e),y,cz+rz*signedPow(Math.cos(a),e));
 }
 const bottom=p.length/3;p.push(offsetX,rings[0][0],rings[0][3]);const top=p.length/3;p.push(offsetX,rings.at(-1)![0],rings.at(-1)![3]);
 for(let j=0;j<sides;j++){const k=(j+1)%sides;idx.push(bottom,k,j);
  for(let r=0;r<rings.length-1;r++){const a=r*sides+j,b=r*sides+k,c=(r+1)*sides+k,d=(r+1)*sides+j;idx.push(a,b,c,a,c,d);}
  idx.push((rings.length-1)*sides+j,(rings.length-1)*sides+k,top);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
/** Closed ribbon with real width and thickness following a metric centerline.
 * Local cross-section follows the tangent; hard corners are softened by
 * the cloth roughness rather than additional texture or tessellation. */
function ribbon(points:readonly P[],halfWidth:number,halfDepth:number){
 const p:THREE.Vector3[]=[],idx:number[]=[],centers=points.map(v=>new THREE.Vector3(...v));
 const right=new THREE.Vector3(1,0,0);
 let prior:THREE.Vector3|null=null;
 const rotation=new THREE.Quaternion();
 for(let j=0;j<centers.length;j++){
  const tangent=centers[Math.min(j+1,centers.length-1)].clone().sub(centers[Math.max(j-1,0)]).normalize();
  if(prior)right.applyQuaternion(rotation.setFromUnitVectors(prior,tangent));
  else if(Math.abs(right.dot(tangent))>.92)right.set(0,1,0);
  right.addScaledVector(tangent,-right.dot(tangent)).normalize();const depth=tangent.clone().cross(right).normalize();
  for(const [w,d] of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push(centers[j].clone().addScaledVector(right,w*halfWidth).addScaledVector(depth,d*halfDepth));
  prior=tangent;
 }
 // Rotation-minimizing frame maintains ring orientation at bends; all
 // opposing welded edges are preserved without per-triangle sign guesses.
 for(let j=0;j<centers.length-1;j++)for(let k=0;k<4;k++){
  const l=(k+1)%4,a=j*4+k,b=j*4+l,c=(j+1)*4+l,d=(j+1)*4+k;idx.push(a,b,c,a,c,d);
 }
 const last=(centers.length-1)*4;idx.push(0,2,1,0,3,2,last,last+1,last+2,last,last+2,last+3);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.flatMap(v=>v.toArray()),3));g.setIndex(idx);
 const hard=g.toNonIndexed();g.dispose();hard.computeVertexNormals();return hard;
}
function collar(){
 const p:number[]=[],idx:number[]=[],R=6,profile=[[1.475,.119,.095],[1.518,.105,.094],[1.522,.094,.084],[1.478,.104,.085]] as const;
 // Each of the four sewn profile faces keeps its own normals. Sharing the
 // sharp top/inside/outside edges across the narrow fabric lip would average
 // opposing normals and yield back-facing light response despite valid winding.
 for(let r=0;r<4;r++){
  for(const [y,rx,rz] of [profile[r],profile[(r+1)%4]])for(let j=0;j<R;j++){
   const t=j*2*Math.PI/R;p.push(rx*Math.sin(t),y,-.005+rz*Math.cos(t));
  }
  const base=2*r*R;
  for(let j=0;j<R;j++){const k=(j+1)%R,a=base+j,b=base+k,c=base+R+k,d=base+R+j;idx.push(a,b,c,a,c,d);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function box(center:P,size:P){const g=new THREE.BoxGeometry(...size);g.translate(...center);return g;}
export const PACK_RINGS=[
 [.985,.132,.077,-.233],[1.018,.188,.103,-.237],[1.14,.207,.111,-.239],
 [1.32,.204,.108,-.238],[1.455,.133,.069,-.225],
] as const satisfies readonly Ring[];
/** Contact sample on the actual faceted jacket (not an analytic elliptical
 * estimate). The ray direction lies in the sleeve/shoulder cross-section;
 * the fitted strip is created once, before the articulated rig renders. */
type Contact=readonly [number,number,number,number]; // x, origin y, outward y, outward z
const HALF_STRAP_WIDTH=.023;
const STRAP_OUT=.012,STRAP_IN=.005;
function rayContact(mesh:THREE.Mesh,ray:THREE.Raycaster,s:Contact,x:number){
 const [,y,dy,dz]=s,d=new THREE.Vector3(0,dy,dz).normalize();
 ray.set(new THREE.Vector3(x,y,0).add(d),d.clone().negate());
 const hit=ray.intersectObject(mesh,false)[0];
 if(!hit)throw new Error('Missing jacket contact');
 return {point:hit.point,direction:d};
}
export function shoulderContacts(side:number):Contact[]{
 const samples:Contact[]=[[side*.135,.925,0,1],[side*.155,1.22,0,1],[side*.155,1.31,0,1]];
 for(let j=0;j<=5;j++){
  const angle=Math.PI*j/5;
  samples.push([side*.145,1.39,Math.sin(angle),Math.cos(angle)]);
 }
 return samples;
}
function projectedRibbon(mesh:THREE.Mesh,samples:readonly Contact[],width:number,outer:number,inner:number,anchor?:P){
 const ray=new THREE.Raycaster(),rows:THREE.Vector3[][]=[];
 for(const contact of samples){
  const left=rayContact(mesh,ray,contact,contact[0]-width),right=rayContact(mesh,ray,contact,contact[0]+width);
  rows.push([
   left.point.clone().addScaledVector(left.direction,outer),right.point.clone().addScaledVector(right.direction,outer),
   right.point.clone().addScaledVector(right.direction,-inner),left.point.clone().addScaledVector(left.direction,-inner),
  ]);
 }
 if(anchor){const [x,y,z]=anchor;rows.push([
  new THREE.Vector3(x-width,y,z-outer),new THREE.Vector3(x+width,y,z-outer),
  new THREE.Vector3(x+width,y,z+inner),new THREE.Vector3(x-width,y,z+inner),
 ]);}
 const idx:number[]=[];
 for(let j=0;j<rows.length-1;j++)for(let k=0;k<4;k++){
  const l=(k+1)%4,a=j*4+k,b=j*4+l,c=(j+1)*4+l,d=(j+1)*4+k;idx.push(a,b,c,a,c,d);
 }
 const last=(rows.length-1)*4;idx.push(0,2,1,0,3,2,last,last+1,last+2,last,last+2,last+3);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(rows.flatMap(row=>row.flatMap(v=>v.toArray())),3));g.setIndex(idx);
 const hard=g.toNonIndexed();g.dispose();hard.computeVertexNormals();return hard;
}
export function makeAvatarTorso(){
 const a=new Assembly(),jacket=loft(JACKET_RINGS,POW,14);
 const fittingMaterial=new THREE.MeshBasicMaterial();
 const fittingMesh=new THREE.Mesh(jacket,fittingMaterial);
 const frontLine:Contact[]=[.88,1.17,1.31,1.395,1.465,1.485].map(y=>[0,y,0,1]);
 const placket=projectedRibbon(fittingMesh,frontLine,.014,.004,.005);
 const straps=[-1,1].map(side=>projectedRibbon(fittingMesh,shoulderContacts(side),HALF_STRAP_WIDTH,STRAP_OUT,STRAP_IN,[side*.145,1.405,-.234]));
 fittingMaterial.dispose();
 a.append(jacket,v=>{
  const hem=THREE.MathUtils.clamp((.91-v.y)/.075,0,1),side=THREE.MathUtils.clamp((Math.abs(v.x)-.16)/.13,0,1);
  return mix(mix(JACKET,HEM,.20*side),HEM,.60*hem);
 });
 // Narrow, real raised front placket and quiet zipper seam (no bright ruler).
 a.append(placket,PLACKET);
 a.append(collar(),HEM);

 // Existing ID backing position and dimensions, with same genuine photo plane.
 a.append(box([.17,1.29,.17],[.14,.18,.035]),BADGE);
 // Rounded daypack with real sewn lower pocket, one material no emissive bar.
 a.append(loft(PACK_RINGS,.47,12),v=>mix(PACK,TRIM,THREE.MathUtils.clamp((Math.abs(v.x)-.16)/.055,0,.3)));
 a.append(loft([[1.035,.121,.030,-.334],[1.055,.151,.044,-.340],[1.155,.153,.044,-.341],[1.19,.124,.025,-.334]],.50,8),POCKET);
 // Rear pocket closure, pull tab and small non-emissive label.
 a.append(ribbon([[-.113,1.183,-.356],[0,1.193,-.363],[.113,1.183,-.356]],.005,.004),TRIM);
 a.append(box([.089,1.181,-.364],[.012,.031,.010]),ZIP);
 a.append(box([0,1.293,-.345],[.069,.034,.005]),PATCH);
 for(const strap of straps)a.append(strap,STRAP);
 // Short carry handle physically enters the bag top on both ends.
 a.append(ribbon([[-.056,1.445,-.235],[-.041,1.50,-.235],[.041,1.50,-.235],[.056,1.445,-.235]],.008,.007),TRIM);
 return a.finish();
}
