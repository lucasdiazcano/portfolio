// Original, deterministic geometric study of a dry Basin-and-Range roadside.
// Units are virtual landscape metres; no copied map/model or measured geological claim.
import * as THREE from 'three';
import {actualDemHeight} from './mojaveDem';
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
 box(at:V,size:V,color:string,roll=0,kind=0){this.add(new THREE.BoxGeometry(1,1,1),at,color,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),roll),size,kind);}
 link(a:V,b:V,r0:number,r1:number,color:string,sides=5){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av),len=d.length();if(len<.001)return;this.add(new THREE.CylinderGeometry(r1,r0,len,sides,1,true),av.addScaledVector(d,.5).toArray() as V,color,new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));}
 finish(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('aMaterial',new THREE.Float32BufferAttribute(this.tags,1));g.setIndex(this.i);g.computeBoundingBox();g.computeBoundingSphere();return g;}
}
export function makeRoadside(seed=MOJAVE_SEED){
 const architecture=new Batches(),props=new Batches();
 // Low roadside concrete/stucco shell, real openings and partial slanted metal roof.
 const shelter=(x:number,z:number,w:number,d:number,h:number,roof:boolean)=>{
  const foundation=foundationRange(x,z,w+.5,d+.5,seed),y=foundation.top-.035,wall='#a29179',dark='#69635b',steel='#6e675b',t=.22;
  architecture.box([x,(foundation.base+foundation.top)/2,z],[w+.5,foundation.top-foundation.base,d+.5],'#978b77',0,1);
  architecture.box([x,y+h/2,z-d/2],[w,h,t],wall,0,1);
  architecture.box([x-w/2,y+h/2,z],[t,h,d],wall,0,1);
  // Opposite side leaves a missing upper piece.
  architecture.box([x+w/2,y+h*.32,z],[t,h*.64,d],wall,0,1);
  const front=z+d/2,doorWidth=1.34,winW=1.65,doorX=x-w*.22,wx=x+w*.19,wLeft=x-w/2,wRight=x+w/2,doorL=doorX-doorWidth/2,doorR=doorX+doorWidth/2,winL=wx-winW/2,winR=wx+winW/2;
  const piece=(a:number,b:number,low:number,high:number,c=wall)=>{if(b>a&&high>low)architecture.box([(a+b)/2,y+(low+high)/2,front],[b-a,high-low,t],c,0,1);};
  piece(wLeft,doorL,0,h);piece(doorR,winL,0,h);piece(winR,wRight,0,h);piece(doorL,doorR,2.08,h);piece(winL,winR,0,.92);piece(winL,winR,2.08,h);
  // Door jambs/window lintels and interior wooden shelving; not billboard black holes.
  architecture.box([doorL-.04,y+1.04,front+.13],[.08,2.08,.09],dark);architecture.box([doorR+.04,y+1.04,front+.13],[.08,2.08,.09],dark);
  architecture.box([wx,y+2.08,front+.14],[winW+.15,.12,.16],dark);architecture.box([wx,y+.9,front+.14],[winW+.18,.12,.17],dark);
  architecture.box([x+w*.23,y+.78,z-d*.24],[w*.3,.12,.78],steel);
  if(roof){
   architecture.box([x-w*.19,y+h+.27,z],[w*.68,.095,d+.55],'#8f7358',-.11);
   for(let i=0;i<4;i++)architecture.box([x-w*.17,y+h+.09,z-d*.34+i*d*.23],[w*.73,.10,.11],steel,-.11);
  }else{
   architecture.box([x-w*.24,y+h+.11,z-d*.22],[w*.47,.09,d*.57],'#766c62',.065);
   architecture.box([x+.3,y+h+.03,z],[w*.88,.11,.14],steel);
  }
  architecture.box([x,y+h-.18,front+.16],[w+.13,.28,.1],'#786f60');
 };
 shelter(-15.8,-31,8.4,5.9,3.05,true);
 // Broken parapet blocks, exposed stone/plaster, uneven edges and debris.
 const lx=-15.8,lz=-31,ly=foundationRange(lx,lz,8.9,6.4,seed).top-.035;
 for(let j=0;j<8;j++){const x=lx-4.07+j*.38,y=ly+3.02+(hash(j,21,seed)-.5)*.12;architecture.box([x,y,lz+2.95],[.34,.20+.17*hash(j,24,seed),.27],'#8d7c64',0,1);}
 // Original roadside open shade canopy, distinct from enclosure: true cross beams,
 // posts, corrugated folded strips, partial rear service wall and broken missing sheet.
 const cx=14.6,cz=-24.2,cy=sampleTerrainSurface(cx,cz,seed),wd=7.7,dp=5.2,ht=3.35;
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const px=cx+sx*(wd/2-.38),pz=cz+sz*(dp/2-.22),f=foundationRange(px,pz,.44,.44,seed),ground=f.top-.03;
  architecture.box([px,(f.base+f.top)/2,pz],[.44,f.top-f.base,.44],'#81766a',0,1);
  architecture.box([px,(ground+cy+ht)/2,pz],[.16,cy+ht-ground,.16],'#63564c',0,2);
 }
 for(const sz of [-1,1])architecture.box([cx,cy+ht,cz+sz*(dp/2-.20)],[wd,.22,.15],'#66554a',-.035,2);
 for(let j=0;j<6;j++)architecture.box([cx-wd*.42+j*wd*.168,cy+ht+.09,cz],[.11,.11,dp+.45],'#756455',0,2);
 for(let j=0;j<18;j++)if(j!==13&&j!==14&&j!==17){
  const x=cx-wd*.5+(j+.5)*wd/18;
  architecture.box([x,cy+ht+.18+(j%2)*.045,cz-(j>=13?.32:0)],[wd/18+.025,.055,dp+.40-(j>=13?.7:0)],j%3?'#88715b':'#6c6254',-.035,2);
 }
 architecture.box([cx+wd*.12,cy+.78,cz-dp*.5],[wd*.68,1.56,.22],'#a2907a',0,1);
 for(let j=0;j<7;j++){const px=cx-2+4*hash(j,30,seed),pz=cz+2.8+.65*hash(j,31,seed),py=sampleTerrainSurface(px,pz,seed);
  architecture.box([px,py+.10,pz],[.20+.19*hash(j,29,seed),.16,.23],'#8b7b67',.3*hash(j,32,seed),1);}

 // Actual 3D utility poles and sagging wire runs following the cracked road.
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
 // Small mineral fragments only; the visually significant shrubs/boulders
 // are actual low-LOD scanned instances in mojaveScans, not angular toy proxies.
 for(let i=0;i<20;i++){
  const z=-6.2-28*hash(i,54,seed),side=i%2?1:-1,x=roadCenter(z)+side*(3.45+7.8*hash(i,5,seed)),y=sampleTerrainSurface(x,z,seed),r=.025+.075*hash(i,6,seed);
  props.add(new THREE.IcosahedronGeometry(1,0),[x,y+r*.18,z],i%2?'#8f8373':'#746758',new THREE.Quaternion().setFromEuler(new THREE.Euler(.1*i,.7*i,.17*i)),[r,r*.58,r*.79]);
 }

 return {architecture:architecture.finish(),props:props.finish()};
}
export function makeMojaveGeometry(seed=MOJAVE_SEED){return {...makeMojaveTerrain(seed),...makeRoadside(seed)};}
