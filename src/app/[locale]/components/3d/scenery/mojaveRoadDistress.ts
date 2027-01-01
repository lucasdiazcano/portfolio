// Original physically scaled pavement edge loss, inspired by FHWA edge
// distress descriptions. This is authored deterioration, not a time simulation.
import {BufferGeometry,Float32BufferAttribute} from 'three';
type V3=[number,number,number];
type V={p:V3;n:V3;c:V3;u:[number,number];};
type Event=readonly [center:number,length:number,inset:number];
const LEFT:readonly Event[]=[[4.5,1.7,.26],[8.9,2.4,.41],[14.2,2.8,.31],[21.0,3.1,.44],[29.1,2.4,.28]];
const RIGHT:readonly Event[]=[[3.6,1.4,.32],[6.8,2.2,.23],[11.0,2.0,.40],[17.9,3.2,.35],[26.2,2.7,.43],[33.0,2.1,.30]];
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
export function authoredRoadEdge(d:number,side:-1|1){
 const events=side===-1?LEFT:RIGHT;
 let inset=.025;
 for(const [center,length,depth] of events){
  // Tapered individual broken shoulder reaches with restrained irregular
  // notches. No full lane disappearance or arbitrary fractal crack network.
  const q=Math.abs(d-center)/(length*.5);
  if(q<1)inset=Math.max(inset,depth*smooth(1-q)*(.90+.10*Math.cos((d-center)*12.)));
 }
 return 3.15-clamp(inset,.02,.45);
}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
function interpolate(a:V,b:V,t:number):V{
 const mix3=(x:V3,y:V3):V3=>[lerp(x[0],y[0],t),lerp(x[1],y[1],t),lerp(x[2],y[2],t)];
 return {p:mix3(a.p,b.p),n:mix3(a.n,b.n),c:mix3(a.c,b.c),u:[lerp(a.u[0],b.u[0],t),lerp(a.u[1],b.u[1],t)]};
}
function clipPolygon(poly:V[],distance:(v:V)=>number){
 const out:V[]=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a),db=distance(b),insideA=da>=-1e-10,insideB=db>=-1e-10;
  if(insideA)out.push(a);
  if(insideA!==insideB)out.push(interpolate(a,b,clamp(da/(da-db))));
 }
 return out;
}
/** Clip only existing triangles. Each strip's boundary is linear between
 * original z rows, so every generated vertex remains on its source plane;
 * no independent height field, no terrain holes or floating patch quads. */
export function makeDistressedRoad(source:BufferGeometry){
 const {position:p,normal:n,color:c,uv}=source.attributes,index=source.index;
 if(!index||!p||!n||!c||!uv)throw Error('Road geometry contract');
 const rows=Array.from(new Set(Array.from({length:uv.count},(_,i)=>uv.getY(i)))).sort((a,b)=>b-a);
 const edges=new Map(rows.map(z=>[z,[authoredRoadEdge(-z,-1),authoredRoadEdge(-z,1)] as const]));
 const outP:number[]=[],outN:number[]=[],outC:number[]=[],outUV:number[]=[],dist:number[]=[],tri:number[]=[],keys=new Map<string,number>();
 const vertex=(i:number):V=>({p:[p.getX(i),p.getY(i),p.getZ(i)],n:[n.getX(i),n.getY(i),n.getZ(i)],c:[c.getX(i),c.getY(i),c.getZ(i)],u:[uv.getX(i),uv.getY(i)]});
 const put=(v:V,d:number)=>{
  // Existing source coordinates are unique in road-space. Weld exact shared
  // intersection UVs, with tolerance well below a micrometre.
  const key=v.u.map(x=>Math.round(x*1e7)).join(':');
  const old=keys.get(key);if(old!==undefined){if(Math.hypot(...v.p.map((x,i)=>x-outP[old*3+i]))>2e-6||Math.abs(dist[old]-Math.max(d,0))>2e-6)throw Error('Nonconforming road clip');return old;}
  const k=outP.length/3,len=Math.hypot(...v.n);keys.set(key,k);
  outP.push(...v.p);outN.push(...v.n.map(x=>x/len));outC.push(...v.c);outUV.push(...v.u);dist.push(Math.max(d,0));return k;
 };
 for(let j=0;j<index.count;j+=3){
  const original=[vertex(index.getX(j)),vertex(index.getX(j+1)),vertex(index.getX(j+2))];
  const top=Math.max(...original.map(v=>v.u[1])),bottom=Math.min(...original.map(v=>v.u[1])),a=edges.get(top),b=edges.get(bottom);
  if(!a||!b||top===bottom)throw Error('Road strip topology');
  const width=(v:V,side:0|1)=>lerp(a[side],b[side],clamp((v.u[1]-top)/(bottom-top)));
  const l=(v:V)=>v.u[0]+width(v,0),r=(v:V)=>width(v,1)-v.u[0];
  let clipped=clipPolygon(original,l);if(clipped.length<3)continue;clipped=clipPolygon(clipped,r);if(clipped.length<3)continue;
  const ids=clipped.map(v=>put(v,Math.min(l(v),r(v))));
  for(let k=1;k<ids.length-1;k++){
   const a=ids[0],b=ids[k],c=ids[k+1];if(a===b||b===c||a===c)continue;
   const ax=outUV[a*2],az=outUV[a*2+1],area=(outUV[b*2]-ax)*(outUV[c*2+1]-az)-(outUV[b*2+1]-az)*(outUV[c*2]-ax);
   if(Math.abs(area)>1e-10)tri.push(a,b,c);
  }
 }
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(outP,3));g.setAttribute('normal',new Float32BufferAttribute(outN,3));g.setAttribute('color',new Float32BufferAttribute(outC,3));g.setAttribute('uv',new Float32BufferAttribute(outUV,2));g.setAttribute('aMaterial',new Float32BufferAttribute(dist,1));g.setIndex(tri);g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export const roadDistressEnabled=(search:string)=>new URLSearchParams(search).get('mojaveRoad')!=='original';
