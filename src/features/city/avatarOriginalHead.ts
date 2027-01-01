/** Original stylized cranial form, not a reconstruction of a real person's face.
 * Metric local coordinates follow the existing neck and torso transform.
 * All static parts share a single indexed vertex-color mesh. */
import * as THREE from 'three';
type V3=readonly[number,number,number];
type RGB=readonly[number,number,number];
const color=(hex:string):RGB=>{const c=new THREE.Color(hex);return [c.r,c.g,c.b];};
const SKIN=color('#c39a7d'),HAIR=color('#2e2827'),EAR=color('#b6876d'),GLASSES=color('#151a1b'),LENS=color('#242e30'),MOUTH=color('#825f53');
const p:number[]=[],n:number[]=[],c:number[]=[],idx:number[]=[];
function append(g:THREE.BufferGeometry,pigment:RGB){
 const position=g.getAttribute('position'),normal=g.getAttribute('normal'),base=p.length/3,index=g.getIndex();
 for(let j=0;j<position.count;j++){p.push(position.getX(j),position.getY(j),position.getZ(j));n.push(normal.getX(j),normal.getY(j),normal.getZ(j));c.push(...pigment);}
 if(index)for(let j=0;j<index.count;j++)idx.push(base+index.getX(j));else for(let j=0;j<position.count;j++)idx.push(base+j);
 g.dispose();
}
/** 16 angular samples and ten nondegenerate cranial rings, closed poles.
 * +Z face. Ring radii [y, transverse, sagittal, centerZ].
 * Jaw narrower than cheekbones; orbital/bridge shape authored locally. */
const RINGS=[
 [1.565,.061,.069,.025],[1.598,.086,.100,.024],[1.63,.119,.121,.020],
 [1.675,.143,.136,.014],[1.725,.155,.146,.005],[1.775,.160,.151,-.005],
 [1.825,.155,.145,-.012],[1.87,.139,.130,-.017],[1.91,.104,.105,-.018],[1.94,.054,.060,-.018],
] as const;
const N=16,POLE_LOW:V3=[0,1.55,.025],POLE_HIGH:V3=[0,1.955,-.018];
function headPoint(r:number,j:number,offset=0):V3{
 const [y,rx,rz,cz]=RINGS[r],a=2*Math.PI*j/N,front=Math.max(0,Math.cos(a)),x=(rx+offset)*Math.sin(a);
 // Cheek/jaw shape is in rings. Soft integrated nose bridge/tip,
 // below the glasses and strictly on the forward hemisphere.
 const nose=(.031*Math.exp(-(((y-1.725)/.038)**2))*Math.exp(-((x/.043)**2))+.013*Math.exp(-(((y-1.775)/.038)**2))*Math.exp(-((x/.042)**2)))*front**3;
 const muzzle=.011*Math.exp(-(((y-1.665)/.038)**2))*front**4;
 return [x,y,cz+(rz+offset)*Math.cos(a)+nose+muzzle];
}
function skull(){
 const pts:number[]=[],tri:number[]=[];
 for(let r=0;r<RINGS.length;r++)for(let j=0;j<N;j++)pts.push(...headPoint(r,j));
 const bottom=pts.length/3;pts.push(...POLE_LOW);const top=pts.length/3;pts.push(...POLE_HIGH);
 for(let j=0;j<N;j++){const k=(j+1)%N;tri.push(bottom,k,j);for(let r=0;r<RINGS.length-1;r++){const a=r*N+j,b=r*N+k,cc=(r+1)*N+k,d=(r+1)*N+j;tri.push(a,b,cc,a,cc,d);}const a=(RINGS.length-1)*N+j,b=(RINGS.length-1)*N+k;tri.push(a,b,top);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setIndex(tri);g.computeVertexNormals();return g;
}
function ellipsoid(center:V3,scale:V3,pigment:RGB,w=6,h=4){
 const g=new THREE.SphereGeometry(1,w,h);g.scale(...scale);g.translate(...center);append(g,pigment);
}
function tubeBetween(a:V3,b:V3,r:number,pigment:RGB){
 const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),g=new THREE.BoxGeometry(r*2,d.length(),r*2);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate(...A.add(B).multiplyScalar(.5).toArray());append(g,pigment);
}
/** Short scalp cap: follows the same cranial rings and has an asymmetric
 * hairline down the sides/back. No box or rear mask. */
function hair(){
 const pts:number[]=[],tri:number[]=[];const M=16;
 for(let row=0;row<5;row++)for(let j=0;j<M;j++){
  const angle=2*Math.PI*j/M,front=Math.max(0,Math.cos(angle));
  // Raised hairline over forehead, lower at temple/back.
  const start=5+.68*front+.10*Math.sin(angle*3)*front,i=row===0?start:5+row,a=Math.floor(i),b=Math.min(9,a+1),t=i-a;
  const A=headPoint(a,j,.008),B=headPoint(b,j,.008);pts.push(A[0]*(1-t)+B[0]*t,A[1]*(1-t)+B[1]*t+.004,A[2]*(1-t)+B[2]*t);
 }
 const top=pts.length/3;pts.push(0,1.966,-.018);
 for(let j=0;j<M;j++){const k=(j+1)%M;for(let r=0;r<4;r++){const a=r*M+j,b=r*M+k,cc=(r+1)*M+k,d=(r+1)*M+j;tri.push(a,b,cc,a,cc,d);}tri.push(4*M+j,4*M+k,top);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setIndex(tri);g.computeVertexNormals();return g;
}
/** Closed eight-sided lens case and normal-facing dark inset lens. */
function sunglasses(side:number){
 const cx=side*.078,cy=1.786;
 const ring:readonly (readonly[number,number])[]=[[-.052,-.027],[-.066,-.014],[-.066,.014],[-.049,.029],[.049,.029],[.066,.014],[.061,-.015],[.046,-.027]];
 const front=(x:number)=>.154-.30*Math.abs(x);
 const verts:number[]=[],tris:number[]=[];
 for(const back of [true,false])for(const [x,y] of ring){const xx=cx+x;verts.push(xx,cy+y,front(xx)+(back?-.012:.012));}
 for(let j=0;j<8;j++){const k=(j+1)%8;tris.push(j,k+8,k,j,j+8,k+8);}
 // ring clockwise in front view, reverse for front; center triangulation
 for(let j=1;j<7;j++){tris.push(0,j,j+1,8,8+j+1,8+j);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(tris);const hard=g.toNonIndexed();g.dispose();hard.computeVertexNormals();append(hard,GLASSES);
 const lens:number[]=[],lt:number[]=[];
 for(const [x,y] of ring){const xx=cx+x*.85;lens.push(xx,cy+y*.80,front(xx)+.014);}
 for(let j=1;j<7;j++)lt.push(0,j+1,j);
 const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lens,3));lg.setIndex(lt);lg.computeVertexNormals();append(lg,LENS);
 tubeBetween([side*.14,1.79,front(side*.14)],[side*.15,1.78,-.025],.006,GLASSES);
}
export function makeOriginalAvatarHead(){
 // Synchronous one-time static assembly, no per-frame allocations.
 p.length=n.length=c.length=idx.length=0;
 append(skull(),SKIN);append(hair(),HAIR);
 for(const side of [-1,1]){ellipsoid([side*.153,1.725,-.003],[.027,.041,.022],EAR);sunglasses(side);}
 tubeBetween([-.014,1.788,.176],[.014,1.788,.176],.007,GLASSES);
 const mouth=new THREE.BufferGeometry();mouth.setAttribute('position',new THREE.Float32BufferAttribute([-.026,1.643,.147,0,1.641,.156,.026,1.643,.147,-.026,1.639,.147,0,1.637,.156,.026,1.639,.147],3));mouth.setIndex([0,3,4,0,4,1,1,4,5,1,5,2]);mouth.computeVertexNormals();append(mouth,MOUTH);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeBoundingBox();g.computeBoundingSphere();return g;
}
