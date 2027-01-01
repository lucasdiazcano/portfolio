// Original, deterministic geometric study of a dry Basin-and-Range roadside.
// Units are virtual landscape metres; no copied map/model or measured geological claim.
import * as THREE from 'three';
import {actualDemHeight} from './mojaveDem';
import {makeDetailedPoleLine,poleLineLayout} from './mojavePoleLine';
import {makeCorrugatedSheet,makeShelterWallShell} from './mojaveRuin';
export const MOJAVE_NEAR=2.8;
export const MOJAVE_FAR=140;
export const MOJAVE_SEED=0x4a6f6a;
type V=[number,number,number];
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function hash(x:number,z:number,seed:number){let n=Math.imul(x,0x9e3779b1)^Math.imul(z,0x85ebca77)^seed;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;}
function noise(x:number,z:number,seed:number){const ix=Math.floor(x),iz=Math.floor(z),a=smooth(0,1,x-ix),b=smooth(0,1,z-iz);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix,iz,seed),hash(ix+1,iz,seed),a),THREE.MathUtils.lerp(hash(ix,iz+1,seed),hash(ix+1,iz+1,seed),a),b);}
function fbm(x:number,z:number,seed:number){return .57*noise(x,z,seed)+.28*noise(x*2.13,z*2.13,seed^37)+.15*noise(x*4.23,z*4.23,seed^91);}
export function roadCenter(z:number){const d=-z;return -.85+2.6*Math.sin((d-3)/37)+.018*d;}
export function roadGrade(z:number){return -.12+.004*(-z)+.09*Math.sin((-z)/18);}
export function terrainHeight(x:number,z:number,seed=MOJAVE_SEED){
 const d=-z,side=Math.abs(x-roadCenter(z)),road=roadGrade(z);
 const apron=.18*(fbm(x*.085,d*.085,seed)-.5)+.0035*side;
 // Braided, shallow channels in the fan and two asymmetric fractured ridge belts.
 const braid=Math.pow(Math.abs(Math.sin(x*.14+2.7*fbm(x*.03,d*.045,seed^751)+d*.06)),9);
 const fan=apron-braid*.23*smooth(3,15,side);
 const near=road+smooth(3.15,6.2,side)*fan;
 // Uniformly scaled real USGS relief beyond the original local foreground.
 // Blend only the composite join; no synthetic ridge, valley trench or vertical exaggeration.
 const w=smooth(36,50,d);return near*(1-w)+actualDemHeight(x,d)*w;
}
const OFFSETS=[.8,1.6,2.4,3.15,4.05,5.0,6.1,7.5,9,10.8,12.7,14.9,17.4,20.2,23.3,26.7,30.4,34.5,39,44,49.5,55.5,62,69,76.5,85,94,104,115,127,140];
const xs=[...OFFSETS.map(x=>-x).reverse(),0,...OFFSETS];
const nearRows=Array.from({length:18},(_,i)=>MOJAVE_NEAR+i*.8);
const farRows=[18.5,20,21.5,23,25,27,29,31.5,34,36.5,39,...Array.from({length:39},(_,i)=>42+i*2.5),MOJAVE_FAR];
export const MOJAVE_ROWS=[...nearRows,...farRows].map(x=>-x);
export const ROAD_ROWS=MOJAVE_ROWS.filter(z=>z>=-36.5);
// Exact piecewise-linear ground height on the generated terrain grid, not an
// independent continuous field approximation; props and foundations remain attached.
export function sampleTerrainSurface(x:number,z:number,seed=MOJAVE_SEED){
 const j=Math.max(0,Math.min(MOJAVE_ROWS.length-2,MOJAVE_ROWS.findIndex(v=>v<=z)-1));
 const z0=MOJAVE_ROWS[j],z1=MOJAVE_ROWS[j+1],v=clamp((z-z0)/(z1-z0));
 const c0=roadCenter(z0),c1=roadCenter(z1),offset=x-THREE.MathUtils.lerp(c0,c1,v);
 const i=Math.max(0,Math.min(xs.length-2,xs.findIndex(v=>v>=offset)-1));
 const u=clamp((offset-xs[i])/(xs[i+1]-xs[i]));
 const a=terrainHeight(c0+xs[i],z0,seed),b=terrainHeight(c0+xs[i+1],z0,seed),c=terrainHeight(c1+xs[i+1],z1,seed),d=terrainHeight(c1+xs[i],z1,seed);
 return u>=v?a+(b-a)*u+(c-b)*v:a+(c-d)*u+(d-a)*v;
}
export function foundationRange(x:number,z:number,w:number,d:number,seed=MOJAVE_SEED){
 let low=Infinity,high=-Infinity;
 for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
  const y=sampleTerrainSurface(x+w*(i/8-.5),z+d*(j/8-.5),seed);
  low=Math.min(low,y);high=Math.max(high,y);
 }
 return {base:low-.10,top:high+.08};
}
const SAND=['#80715c','#9b8c72','#807a6d','#a79a82'].map(c=>new THREE.Color(c));
const GREY=new THREE.Color('#505867');
function terrainColor(x:number,z:number,y:number,seed:number){
 const n=fbm(x*.14,z*.11,seed^91),side=Math.abs(x-roadCenter(z)),c=SAND[0].clone().lerp(SAND[1],n).lerp(SAND[2],smooth(.46,.78,noise(x*.044,z*.071,seed^14))*.48);
 c.lerp(SAND[3],smooth(3.0,5.2,side)*(1-smooth(5.2,7.1,side))*.38);
 c.lerp(GREY,smooth(30,135,-z)*.50+smooth(2,13,y)*.37);
 return c.multiplyScalar(.88+.20*n);
}
function indexed(p:number[],colors:number[],indices:number[],uv?:number[]){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));if(uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('aMaterial',new THREE.Float32BufferAttribute(new Float32Array(p.length/3),1));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function makeMojaveTerrain(seed=MOJAVE_SEED){
 const pos:number[]=[],colors:number[]=[],tri:number[]=[],rp:number[]=[],rc:number[]=[],rt:number[]=[],uv:number[]=[];
 for(const z of MOJAVE_ROWS){
  const center=roadCenter(z);
  for(const offset of xs){const x=center+offset,y=terrainHeight(x,z,seed),c=terrainColor(x,z,y,seed);pos.push(x,y,z);colors.push(c.r,c.g,c.b);}
  if(z>=-36.5)for(const offset of [-3.15,-2.4,-1.6,-.8,0,.8,1.6,2.4,3.15]){const x=center+offset,y=terrainHeight(x,z,seed),c=terrainColor(x,z,y,seed);rp.push(x,y+.018,z);rc.push(c.r,c.g,c.b);uv.push(offset,z);}
 }
 const grid=(indices:number[],stride:number,rows:number)=>{for(let j=0;j<rows-1;j++)for(let i=0;i<stride-1;i++){const k=j*stride+i;indices.push(k,k+1,k+stride+1,k,k+stride+1,k+stride);}};
 grid(tri,xs.length,MOJAVE_ROWS.length);grid(rt,9,ROAD_ROWS.length);
 return {terrain:indexed(pos,colors,tri),road:indexed(rp,rc,rt,uv)};
}
class Batches{
 private p:number[]=[];private n:number[]=[];private c:number[]=[];private i:number[]=[];private tags:number[]=[];
 add(g:THREE.BufferGeometry,at:V,color:string,rotation:THREE.Quaternion=new THREE.Quaternion(),scale:V=[1,1,1],kind=0){
  const pos=g.attributes.position,norm=g.attributes.normal,index=g.index;const first=this.p.length/3,m=new THREE.Matrix4().compose(new THREE.Vector3(...at),rotation,new THREE.Vector3(...scale)),normal=new THREE.Matrix3().getNormalMatrix(m),v=new THREE.Vector3(),n=new THREE.Vector3(),shade=new THREE.Color(color);
  for(let j=0;j<pos.count;j++){v.fromBufferAttribute(pos,j).applyMatrix4(m);n.fromBufferAttribute(norm,j).applyMatrix3(normal).normalize();this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);this.c.push(shade.r,shade.g,shade.b);this.tags.push(kind);}
  for(let j=0;j<(index?.count??pos.count);j++)this.i.push(first+(index?.getX(j)??j));
  g.dispose();
 }
 box(at:V,size:V,color:string,roll=0,kind=0){if(size.some(q=>!(q>0)))throw Error('Invalid roadside box size');this.add(new THREE.BoxGeometry(1,1,1),at,color,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),roll),size,kind);}
 link(a:V,b:V,r0:number,r1:number,color:string,sides=5){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av),len=d.length();if(len<.001)return;this.add(new THREE.CylinderGeometry(r1,r0,len,sides,1,true),av.addScaledVector(d,.5).toArray() as V,color,new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));}
 beam(a:V,b:V,width:number,depth:number,color:string,kind=2){
  const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av),length=d.length();
  if(length<.001)return;
  this.add(new THREE.BoxGeometry(width,length,depth),av.addScaledVector(d,.5).toArray() as V,color,new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()),[1,1,1],kind);
 }
 sheet(at:V,width:number,length:number,slope:number,bend=0,tear=0,color='#887d6b'){
  this.add(makeCorrugatedSheet(width,length,slope,bend,tear),at,color,new THREE.Quaternion(),[1,1,1],4);
 }
 finish(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('aMaterial',new THREE.Float32BufferAttribute(this.tags,1));g.setIndex(this.i);g.computeBoundingBox();g.computeBoundingSphere();return g;}
}
export function makeRoadside(seed=MOJAVE_SEED,poleDetail=false){
 const architecture=new Batches(),props=new Batches();
 // Low roadside concrete/stucco shell, real openings and partial slanted metal roof.
 const shelter=(x:number,z:number,w:number,d:number,h:number,roof:boolean)=>{
  const foundation=foundationRange(x,z,w+.5,d+.5,seed),y=foundation.top-.035,wall='#a29179',dark='#69635b',steel='#6e675b',t=.22;
  architecture.box([x,(foundation.base+foundation.top)/2,z],[w+.5,foundation.top-foundation.base,d+.5],'#a09682',0,3);
  // Exact world-coordinate conforming surfaces replace adjacent box
  // walls. Plinth and plaster share the same sorted grid edges, including
  // real opening boundaries; no internal cap or raster T-junction.
  const {surfaces,front,doorL,doorR,winL,winR,winW,wx,wRight,zs,steps}=makeShelterWallShell(x,y,z,w,d,h,t);
  for(const {kind,g} of surfaces)if(g.index?.count)architecture.add(g,[0,0,0],kind===3?'#a39279':wall,new THREE.Quaternion(),[1,1,1],kind);else g.dispose();
  for(let i=0;i<3;i++)architecture.box([wRight-t/2,y+h*steps[i]+.055,(zs[i]+zs[i+1])/2],[t+.025,.11,zs[i+1]-zs[i]],'#988875',0,3);
  // Broad, physically anchored concrete lintels and reveals read at 25–30m.
  for(const [a,b] of [[doorL,doorR],[winL,winR]]){
   architecture.box([(a+b)/2,y+2.16,front+.025],[b-a+.31,.23,.31],'#ad9e86',0,3);
  }
  // Metal door jambs and window sash; the door remains an open passage.
  architecture.box([doorL-.045,y+1.05,front+.035],[.145,2.10,.23],dark,0,2);
  architecture.box([doorR+.045,y+1.05,front+.035],[.145,2.10,.23],dark,0,2);
  architecture.box([wx,y+.91,front+.08],[winW+.32,.14,.39],'#9a8d79',0,3);
  for(const xx of [winL+.035,winR-.035])architecture.box([xx,y+1.53,front+.025],[.11,1.22,.20],steel,0,2);
  architecture.box([wx,y+1.53,front+.025],[winW-.10,.07,.14],steel,0,2);
  architecture.box([x+w*.23,y+.78,z-d*.24],[w*.3,.12,.78],steel);
  if(roof){
   const slope=-.08,roofX=x-w*.19,purlinY=y+h+.34,roofY=purlinY+.054;
   // The old slab becomes two folded sheets with a missing section; the
   // unsupported corner is bent down by 18cm, attached to intact purlins.
   architecture.sheet([roofX-1.22,roofY+slope*(-1.22),z],3.15,d+.52,slope,-.16,.72,'#887665');
   architecture.sheet([roofX+1.30,roofY+slope*1.30,z-.13],1.72,d+.28,slope,.07,.34,'#82786b');
   // Cross-purlins rest on two longitudinal steel eave rails. Raised
   // short columns at both intact front/rear masonry walls carry the
   // slope and keep the low sheet edge above the full-height walls.
   for(let i=0;i<4;i++)architecture.box([roofX,purlinY,z-d*.34+i*d*.23],[w*.73,.10,.11],steel,slope,2);
   for(const rel of [-2.50,2.50]){
    const rx=roofX+rel,railY=purlinY+slope*rel-.12;
    architecture.box([rx,railY,z],[.17,.14,d+.36],steel,0,2);
    for(const pz of [z-d/2,z+d/2]){
     const bottom=y+h-.04,top=railY-.07;
     // The low rail already bears directly into the masonry cap; do not
     // create a negative-height or concealed post when no gap exists.
     if(top>y+h)architecture.box([rx,(bottom+top)/2,pz],[.16,top-bottom,.16],steel,0,2);
    }
   }
  }else{
   architecture.sheet([x-w*.24,y+h+.18,z-d*.22],w*.47,d*.57,.065,-.08,.30);
   architecture.box([x+.3,y+h+.03,z],[w*.88,.11,.14],steel,0,2);
  }
  // Remaining fascia broken into two structurally contiguous pieces.
  architecture.box([x-w*.22,y+h-.18,front+.13],[w*.54,.28,.17],'#978779',0,3);
  architecture.box([x+w*.32,y+h-.22,front+.13],[w*.30,.20,.17],'#938472',0,3);
 };
 shelter(-15.8,-31,8.4,5.9,3.05,true);
 // Broken parapet blocks, exposed stone/plaster, uneven edges and debris.
 const lx=-15.8,lz=-31,ly=foundationRange(lx,lz,8.9,6.4,seed).top-.035;
 for(const [a,b,h] of [[.82,1.67,.15],[1.67,2.78,.30],[2.78,4.1,.42]] as const)architecture.box([lx+(a+b)/2,ly+3.05+h/2,lz+2.95],[b-a,h,.27],'#9b8a75',0,3);
 // Original roadside open shade canopy, distinct from enclosure: true cross beams,
 // posts, corrugated folded strips, partial rear service wall and broken missing sheet.
 const cx=14.6,cz=-24.2,cy=sampleTerrainSurface(cx,cz,seed),wd=7.7,dp=5.2,ht=3.35;
 const canopySlope=-.035,canopyRoofY=cy+ht+.149;
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const px=cx+sx*(wd/2-.38),pz=cz+sz*(dp/2-.22),f=foundationRange(px,pz,.44,.44,seed),ground=f.top-.03;
  architecture.box([px,(f.base+f.top)/2,pz],[.44,f.top-f.base,.44],'#81766a',0,1);
  const railY=cy+ht+canopySlope*(px-cx);
  architecture.box([px,(ground+railY)/2,pz],[.16,railY-ground,.16],'#63564c',0,2);
 }
 for(const sz of [-1,1])architecture.box([cx,cy+ht,cz+sz*(dp/2-.20)],[wd,.22,.15],'#66554a',-.035,2);
 // Longitudinal eave rails complete the canopy load path: the z knee
 // braces terminate in these steel members, which meet both columns/beams.
 for(const sx of [-1,1]){
  const rel=sx*(wd/2-.38),railY=cy+ht+canopySlope*rel;
  architecture.box([cx+rel,railY,cz],[.17,.18,dp-.28],'#66554a',0,2);
 }
 for(let j=0;j<6;j++){
  const rel=-wd*.42+j*wd*.168;
  architecture.box([cx+rel,cy+ht+.09+canopySlope*rel,cz],[.11,.11,dp+.45],'#756455',0,2);
 }
 // Continuous profiled roof panels, open structural gap, bent torn boundary.
 architecture.sheet([cx-1.53,canopyRoofY+canopySlope*(-1.53),cz],4.34,dp+.42,canopySlope,-.19,.64,'#867766');
 architecture.sheet([cx+3.02,canopyRoofY+canopySlope*3.02,cz-.28],1.19,dp+.08,canopySlope,.11,.77,'#827566');
 // Real knee braces tied from columns into longitudinal beams, not ornamental strips.
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const px=cx+sx*(wd/2-.38),pz=cz+sz*(dp/2-.22);
  const railY=cy+ht+canopySlope*(px-cx),beamEndY=cy+ht+canopySlope*(px-sx*.70-cx)-.055;
  architecture.beam([px,railY-.66,pz],[px-sx*.70,beamEndY,pz],.10,.10,'#6e6151',2);
  architecture.beam([px,railY-.62,pz],[px,railY-.045,pz-sz*.66],.085,.085,'#706050',2);
 }
 // Rear service wall has a low exposed concrete block band and intact plaster.

 architecture.box([cx+wd*.12,cy+.34,cz-dp*.5],[wd*.68,.68,.22],'#a2947d',0,3);
 architecture.box([cx+wd*.12,cy+1.12,cz-dp*.5],[wd*.68,.88,.22],'#b4a58b',0,1);
 for(let j=0;j<7;j++){const px=cx-2+4*hash(j,30,seed),pz=cz+2.8+.65*hash(j,31,seed),py=sampleTerrainSurface(px,pz,seed);
  architecture.box([px,py+.10,pz],[.20+.19*hash(j,29,seed),.16,.23],'#8b7b67',.3*hash(j,32,seed),1);}

 // Actual 3D utility poles and sagging wire runs following the cracked road.
 if(poleDetail){for(const part of makeDetailedPoleLine(poleLineLayout(roadCenter,(x,z)=>sampleTerrainSurface(x,z,seed))))props.add(part.g,[0,0,0],part.color);}else{
 const poles:V[]=[];
 for(const [i,z] of [-14,-27,-43,-64,-88].entries()){
  const x=roadCenter(z)-8.1,y=sampleTerrainSurface(x,z,seed),h=5.9+(i%3)*.22;
  props.link([x,y,z],[x+.07,y+h,z+.04],.13,.085,'#756452',6);
  props.box([x,y+h-.46,z],[2.25,.13,.12],'#706253');
  for(const s of [-1,1])props.box([x+s*.91,y+h-.28,z],[.15,.2,.15],'#b5ab91');
  poles.push([x,y+h-.2,z]);
 }
 for(let i=0;i<poles.length-1;i++)for(const s of [-1,1]){const a=poles[i],b=poles[i+1];let previous:V=[a[0]+s*.91,a[1],a[2]];
  for(let j=1;j<=7;j++){const t=j/7,next:V=[THREE.MathUtils.lerp(a[0],b[0],t)+s*.91,THREE.MathUtils.lerp(a[1],b[1],t)-1.12*4*t*(1-t),THREE.MathUtils.lerp(a[2],b[2],t)];props.link(previous,next,.022,.022,'#655f58',3);previous=next;}
 }
 }
 // Small mineral fragments only; the visually significant shrubs/boulders
 // are actual low-LOD scanned instances in mojaveScans, not angular toy proxies.
 for(let i=0;i<20;i++){
  const z=-6.2-28*hash(i,54,seed),side=i%2?1:-1,x=roadCenter(z)+side*(3.45+7.8*hash(i,5,seed)),y=sampleTerrainSurface(x,z,seed),r=.025+.075*hash(i,6,seed);
  props.add(new THREE.IcosahedronGeometry(1,0),[x,y+r*.18,z],i%2?'#8f8373':'#746758',new THREE.Quaternion().setFromEuler(new THREE.Euler(.1*i,.7*i,.17*i)),[r,r*.58,r*.79]);
 }

 return {architecture:architecture.finish(),props:props.finish()};
}
export function makeMojaveGeometry(seed=MOJAVE_SEED,poleDetail=false){return {...makeMojaveTerrain(seed),...makeRoadside(seed,poleDetail)};}
