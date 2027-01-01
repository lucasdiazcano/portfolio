// Original, nonfunctional roadside silhouette; no utility design/calibration.
// Static analytic arches and connected triangle tubes, all merged into one old props batch.
import * as THREE from 'three';
type V=[number,number,number];
export const POLE_SHADOW_PATH='/pipboy/mojave-materials/object-visibility-v18.rgba';
// Replaced from the actual deterministic offline bake before candidate native testing.
export const POLE_SHADOW_SHA256='544320ec693b658f77ebeef9c04bff41c1cd62aabc46327939394374f30fb683';
export async function fetchVerifiedPoleShadow(signal:AbortSignal){
 const response=await fetch(POLE_SHADOW_PATH,{signal});if(!response.ok)throw Error('Pole shadow missing');const bytes=await response.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');if(digest!==POLE_SHADOW_SHA256)throw Error('Pole shadow integrity');return bytes;
}
export const POLE_SPANS=[6,6,5,5] as const;
export const POLE_Z=[-14,-27,-43,-64,-88] as const;
export const POLE_OLD_TRIANGLES=576;
export const poleLineEnabled=(search:string)=>new URLSearchParams(search).get('mojavePoles')!=='original';
export type Pole={base:V;buriedY:number;top:V;arm:V;ends:readonly [V,V]};
export function poleLineLayout(roadCenter:(z:number)=>number,ground:(x:number,z:number)=>number):Pole[]{
 return POLE_Z.map((z,i)=>{const x=roadCenter(z)-8.1,y=ground(x,z),h=5.9+(i%3)*.22;const buriedY=Math.min(y-.07,...Array.from({length:6},(_,j)=>{const a=j*2*Math.PI/6;return ground(x+.13*Math.cos(a),z-.13*Math.sin(a))-.04;}));return {base:[x,y,z],buriedY,top:[x+.07,y+h,z+.04],arm:[x,y+h-.46,z],ends:[[x-.91,y+h-.20,z],[x+.91,y+h-.20,z]]};});
}
// A deliberately illustrative sag with span-dependent bow. Not a physical
// electrical line or load model. Kept shallow to respect subpixel mesh error.
export function poleSag(a:V,b:V){return .60*((Math.hypot(b[0]-a[0],b[2]-a[2]))/20)**2;}
export function poleCablePoint(a:V,b:V,t:number):V{return [THREE.MathUtils.lerp(a[0],b[0],t),THREE.MathUtils.lerp(a[1],b[1],t)-4*poleSag(a,b)*t*(1-t),THREE.MathUtils.lerp(a[2],b[2],t)];}
function geometry(p:number[],i:number[]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(i);g.computeVertexNormals();return g;}
// Axis-aligned concentric profile around an arbitrary centreline; separate cap
// boundary gives flat top and curved silhouette without smeared cap normals.
export function poleProfile(rings:readonly {center:V;radius:number}[],sides:number){
 const p:number[]=[],ix:number[]=[];
 for(const {center,radius} of rings)for(let j=0;j<sides;j++){const a=2*Math.PI*j/sides;p.push(center[0]+radius*Math.cos(a),center[1],center[2]-radius*Math.sin(a));}
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides,c=b+sides,d=a+sides;ix.push(a,b,c,a,c,d);}
 const offset=p.length/3,last=(rings.length-1)*sides;for(let j=0;j<sides;j++)p.push(...p.slice((last+j)*3,(last+j+1)*3));for(let j=1;j<sides-1;j++)ix.push(offset,offset+j,offset+j+1);
 return geometry(p,ix);
}
// A single shared-ring tube with continuously transported horizontal frame.
// The ends disappear into the physical ceramic profile; no open visible hole.
export function poleCable(a:V,b:V,segments:number,radius=.022){
 const p:number[]=[],ix:number[]=[],sides=3,delta=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),up=new THREE.Vector3(0,1,0),sag=poleSag(a,b);
 for(let k=0;k<=segments;k++){const t=k/segments,c=poleCablePoint(a,b,t),tangent=delta.clone().addScaledVector(up,-4*sag*(1-2*t)).normalize(),u=tangent.clone().cross(up).normalize(),v=tangent.clone().cross(u);for(let j=0;j<sides;j++){const angle=j*2*Math.PI/sides,q=new THREE.Vector3(...c).addScaledVector(u,radius*Math.cos(angle)).addScaledVector(v,radius*Math.sin(angle));p.push(q.x,q.y,q.z);}}
 for(let k=0;k<segments;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides,c=b+sides,d=a+sides;ix.push(a,b,c,a,c,d);}return geometry(p,ix);
}
export type PolePart={g:THREE.BufferGeometry;color:string;role:'timber'|'arm'|'brace'|'ceramic'|'cable'};
function beam(a:V,b:V,radius:number){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av),g=new THREE.CylinderGeometry(radius,radius,d.length(),3,1,true);return g.applyMatrix4(new THREE.Matrix4().compose(av.addScaledVector(d,.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()),new THREE.Vector3(1,1,1)));}
export function makeDetailedPoleLine(layout:readonly Pole[]):PolePart[]{
 const parts:PolePart[]=[];const add=(g:THREE.BufferGeometry,color:string,role:PolePart['role'])=>parts.push({g,color,role});
 for(const [i,{base,buriedY,top,arm,ends}] of layout.entries()){
  const buried:V=[base[0],buriedY,base[2]];add(poleProfile([{center:buried,radius:.13},{center:top,radius:.085}],6),'#756452','timber');
  add(new THREE.BoxGeometry(2.25,.13,.12).translate(...arm),'#706253','arm');
  // Two near poles show braces embedded in the existing crossarm and trunk.
  if(i<2)for(const s of [-1,1])add(beam([arm[0]+.04,arm[1]-.72,arm[2]+.02],[arm[0]+s*.67,arm[1]-.035,arm[2]],.040),'#665e53','brace');
  for(const e of ends){const foot=arm[1]+.055,center=(y:number):V=>[e[0],y,e[2]];
   const rings=i<2?[{center:center(foot),radius:.067},{center:center(foot+.09),radius:.109},{center:center(foot+.24),radius:.065}]:[{center:center(foot),radius:.081},{center:center(foot+.24),radius:.073}];
   add(poleProfile(rings,i===0?5:4),i%2?'#a99d87':'#b9af96','ceramic');
  }
 }
 for(let i=0;i<layout.length-1;i++)for(const s of [0,1] as const)add(poleCable(layout[i].ends[s],layout[i+1].ends[s],POLE_SPANS[i]),'#655f58','cable');
 return parts;
}
