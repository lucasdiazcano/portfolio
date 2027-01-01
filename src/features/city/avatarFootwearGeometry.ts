/** Original compact hiking shoe last. Metric geometry lives in each existing
 * ankle/foot group; the walking and collision model owns the pivot and pose. */
import * as THREE from 'three';
import { SOLE_OFFSET } from './gait';
type P=readonly [number,number,number];
type XZ=readonly [number,number];
type RGB=readonly [number,number,number];
const color=(hex:string):RGB=>{const c=new THREE.Color(hex);return[c.r,c.g,c.b];};
const blend=(a:RGB,b:RGB,t:number):RGB=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,a[2]*(1-t)+b[2]*t];
const RUBBER=color('#252c2a'),MIDSOLE=color('#a49a83'),UPPER=color('#465348'),TOECAP=color('#29322e'),CUFF=color('#303c34'),LACE=color('#747b66');
// +Z forward. Left last has a fuller medial toe; right is its exact
// reflection with reversed traversal to preserve outward winding.
const LEFT:readonly XZ[]=[
 [.035,.260],[.085,.244],[.110,.201],[.115,.092],[.101,-.026],[.075,-.095],
 [.022,-.110],[-.045,-.108],[-.081,-.075],[-.106,-.002],[-.115,.109],[-.081,.219],
];
const TOE_SPRING=[.0065,.0045,0,0,0,0,0,0,0,0,0,0] as const;
interface LastPoint {x:number;z:number;spring:number;}
function leftLast():LastPoint[]{return LEFT.map(([x,z],i)=>({x,z,spring:TOE_SPRING[i]}));}
/** A closed loft with separate cap vertices: the rubber edge and cuff need
 * crisp cap normals, while upper sides keep smooth, indexed shading. The
 * cap fan starts on the flat inner ball point so the two raised toe triangles
 * do not steal flat contact area from the rest of the outsole. */
function loft(rings:readonly (readonly P[])[],pigments:readonly (readonly RGB[])[],anchor:number){
 const p:number[]=[],c:number[]=[],idx:number[]=[],n=rings[0].length;
 const add=(ring:readonly P[],colors:readonly RGB[])=>{for(let j=0;j<n;j++){p.push(...ring[j]);c.push(...colors[j]);}};
 for(let i=0;i<rings.length;i++)add(rings[i],pigments[i]);
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
  const k=(j+1)%n,a=i*n+j,b=i*n+k,d=(i+1)*n+j,e=(i+1)*n+k;idx.push(a,b,e,a,e,d);
 }
 const bottom=p.length/3;add(rings[0],pigments[0]);const top=p.length/3;add(rings.at(-1)!,pigments.at(-1)!);
 for(let k=1;k<n-1;k++){
  const a=(anchor+k)%n,b=(anchor+k+1)%n;
  idx.push(bottom+anchor,bottom+b,bottom+a,top+anchor,top+a,top+b);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function solidSole(points:LastPoint[],anchor:number){
 const profile=[[-SOLE_OFFSET,.98,RUBBER],[-.066,1,RUBBER],[-.052,.99, MIDSOLE],[-.043,.94,MIDSOLE]] as const;
 const rings=profile.map(([y,scale])=>points.map(({x,z,spring}):P=>[x*scale,y+spring,.075+(z-.075)*scale]));
 return loft(rings,profile.map(([, ,pigment])=>points.map(()=>pigment)),anchor);
}
function upperLast(points:LastPoint[],anchor:number){
 const frontness=(z:number)=>THREE.MathUtils.clamp((z+.110)/.370,0,1);
 const rings:P[][]=[points.map(({x,z,spring}):P=>[x*.925,-.053+spring,.06+(z-.06)*.925]),
  points.map(({x,z}):P=>[x*.86,.083-.058*frontness(z)**3,.055+(z-.075)*.86]),
  points.map(({x,z}):P=>[x*.73,.134-.019*frontness(z),-.008+(z-.075)*.39])];
 const colors:RGB[][]=rings.map((_,i)=>points.map(({z})=>{
  if(i===2)return CUFF;
  const toe=THREE.MathUtils.smoothstep(z,.12,.255),heel=.32*(1-THREE.MathUtils.smoothstep(z,-.10,-.02));
  return blend(i===0?blend(UPPER,TOECAP,.36):UPPER,TOECAP,Math.max(toe*.84,heel));
 }));
 return loft(rings,colors,anchor);
}
/** One restrained transverse reinforcement/lace strip projected onto the real
 * triangulated vamp. Four corners embed 3mm and rise only 4mm. */
function fittedVampBand(upper:THREE.BufferGeometry){
 const m=new THREE.MeshBasicMaterial(),mesh=new THREE.Mesh(upper,m),ray=new THREE.Raycaster();
 const corners:readonly XZ[]=[[-.049,.136],[.049,.136],[.049,.124],[-.049,.124]];
 const surface=corners.map(([x,z])=>{
  ray.set(new THREE.Vector3(x,1,z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(mesh,false)[0];if(!hit)throw new Error('Missing shoe vamp contact');return hit.point;
 });m.dispose();
 const g=loft([surface.map(v=>[v.x,v.y-.003,v.z] as P),surface.map(v=>[v.x,v.y+.004,v.z] as P)],[[LACE,LACE,LACE,LACE],[LACE,LACE,LACE,LACE]],0);
 const hard=g.toNonIndexed();g.dispose();hard.computeVertexNormals();hard.setIndex(Array.from({length:hard.attributes.position.count},(_,i)=>i));return hard;
}
/** One opaque batch per independently articulated foot. No image, texture,
 * animation state, renderer hook, external model or per-frame construction. */
export function makeAvatarFootwear(side:-1|1){
 const points=leftLast(),anchor=2,upper=upperLast(points,anchor),pieces=[solidSole(points,anchor),upper,fittedVampBand(upper)];
 const p:number[]=[],n:number[]=[],c:number[]=[],idx:number[]=[];
 for(const g of pieces){const base=p.length/3,pos=g.getAttribute('position'),normal=g.getAttribute('normal'),pigment=g.getAttribute('color');
  for(let j=0;j<pos.count;j++){p.push(pos.getX(j),pos.getY(j),pos.getZ(j));n.push(normal.getX(j),normal.getY(j),normal.getZ(j));c.push(pigment.getX(j),pigment.getY(j),pigment.getZ(j));}
  for(let j=0;j<g.index!.count;j++)idx.push(base+g.index!.getX(j));g.dispose();
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);
 // Reflect the already triangulated left last, not a second triangulation:
 // reversing every triangle restores winding under the negative determinant.
 if(side===1){g.scale(-1,1,1);const index=g.index!;for(let j=0;j<index.count;j+=3){const b=index.getX(j+1),c=index.getX(j+2);index.setX(j+1,c);index.setX(j+2,b);}}
 g.computeBoundingBox();g.computeBoundingSphere();return g;
}
