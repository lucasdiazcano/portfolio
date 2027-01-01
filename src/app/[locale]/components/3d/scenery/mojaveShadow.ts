// Offline object-cast directional visibility bake for the original local scenic world.
// No runtime rays, light/shadow pass, GPU readback, or device light mutation.
import * as THREE from 'three';
import {makeMojaveScans,scanCasterGeometries} from './mojaveScans';
import {makeMojaveGeometry,sampleTerrainSurface} from './mojaveGeometry';
import {SHADOW_MAP_SIZE,SHADOW_MAP_BOUNDS,SCENIC_LIGHT_DIRS} from './mojaveLighting';
export {SHADOW_MAP_SIZE,SHADOW_MAP_BOUNDS,SCENIC_LIGHT_DIRS} from './mojaveLighting';
type V=[number,number,number];
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const normalize=(a:V):V=>{const q=Math.hypot(...a);return [a[0]/q,a[1]/q,a[2]/q];};
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
type Depth={values:Float32Array;u:V;v:V;sun:V;umin:number;vmin:number;du:number;dv:number;size:number};
function lightDepth(casters:readonly THREE.BufferGeometry[],direction:readonly [number,number,number],size:number,alpha:Uint8Array):Depth{
 const sun=normalize([...direction]),u=normalize(cross([0,1,0],sun)),v=normalize(cross(sun,u));
 let umin=Infinity,vmin=Infinity,umax=-Infinity,vmax=-Infinity;
 const b=SHADOW_MAP_BOUNDS;
 for(const x of [b.minX,b.maxX])for(const y of [-.4,6])for(const z of [b.minZ,b.maxZ]){const p:V=[x,y,z],a=dot(p,u),c=dot(p,v);umin=Math.min(umin,a);vmin=Math.min(vmin,c);umax=Math.max(umax,a);vmax=Math.max(vmax,c);}
 const du=(umax-umin)/(size-4),dv=(vmax-vmin)/(size-4);umin-=2*du;vmin-=2*dv;
 const values=new Float32Array(size*size).fill(-Infinity);
 const p=(pos:THREE.BufferAttribute,i:number):V=>{const a:V=[pos.getX(i),pos.getY(i),pos.getZ(i)];return [(dot(a,u)-umin)/du,(dot(a,v)-vmin)/dv,dot(a,sun)];};
 // Conservative sample centers, linear triangle depth interpolation. No backface culling:
 // shell walls, columns and foliage can occlude from either side.
 for(const g of casters){const pos=g.attributes.position as THREE.BufferAttribute,idx=g.index!,uv=g.attributes.uv,mask=g.attributes.aMaterial,masked=g.userData.shadowAlpha===true;
  for(let k=0;k<idx.count;k+=3){const ia=idx.getX(k),ib=idx.getX(k+1),ic=idx.getX(k+2),a=p(pos,ia),b=p(pos,ib),c=p(pos,ic),det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<1e-10)continue;
   const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(size-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(size-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5-c[0],py=y+.5-c[1],w0=((b[1]-c[1])*px+(c[0]-b[0])*py)/det,w1=((c[1]-a[1])*px+(a[0]-c[0])*py)/det,w2=1-w0-w1;if(w0>=-1e-7&&w1>=-1e-7&&w2>=-1e-7){
    if(masked&&mask.getX(ia)>.5){const tu=uv.getX(ia)*w0+uv.getX(ib)*w1+uv.getX(ic)*w2,tv=uv.getY(ia)*w0+uv.getY(ib)*w1+uv.getY(ic)*w2;
     if(sampleShrubAlpha(alpha,tu,tv)<.45)continue;
    }
    const d=a[2]*w0+b[2]*w1+c[2]*w2,at=y*size+x;if(d>values[at])values[at]=d;}}
  }
 }
 return {values,u,v,sun,umin,vmin,du,dv,size};
}
function visibility(depth:Depth,p:V){
 const x=Math.floor((dot(p,depth.u)-depth.umin)/depth.du),y=Math.floor((dot(p,depth.v)-depth.vmin)/depth.dv),z=dot(p,depth.sun)+.035;
 let visible=0,total=0;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const a=x+i,b=y+j;total++;if(a<0||b<0||a>=depth.size||b>=depth.size||depth.values[b*depth.size+a]<=z)visible++;}
 return visible/total;
}
// Linear bilinear sampling of mip0 source alpha, same UV orientation/cutoff as live shader.
export function sampleShrubAlpha(alpha:Uint8Array,u:number,v:number){
 const x=Math.max(0,Math.min(511,u*512-.5)),y=Math.max(0,Math.min(511,v*512-.5)),i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,ix=Math.min(511,i+1),jy=Math.min(511,j+1);
 const get=(xx:number,yy:number)=>alpha[(yy*512+xx)*4+3]/255;
 return (get(i,j)*(1-a)+get(ix,j)*a)*(1-b)+(get(i,jy)*(1-a)+get(ix,jy)*a)*b;
}
export function bakeMojaveShadow(alpha:Uint8Array,size=SHADOW_MAP_SIZE,poleDetail=false){
 const g=makeMojaveGeometry(undefined,poleDetail),scans=makeMojaveScans(),scan=scanCasterGeometries(scans),casters=[g.architecture,g.props,...scan.shrub,...scan.rock],bytes=new Uint8Array(size*size*4),b=SHADOW_MAP_BOUNDS;
 const xs=new Float32Array(size),zs=new Float32Array(size),heights=new Float32Array(size*size);
 for(let i=0;i<size;i++){xs[i]=THREE.MathUtils.lerp(b.minX,b.maxX,(i+.5)/size);zs[i]=THREE.MathUtils.lerp(b.minZ,b.maxZ,(i+.5)/size);}
 for(let j=0;j<size;j++)for(let i=0;i<size;i++)heights[j*size+i]=sampleTerrainSurface(xs[i],zs[j])+.025;
 const summary=[];
 for(const [channel,d] of SCENIC_LIGHT_DIRS.entries()){
  const depth=lightDepth(casters,d,size,alpha),p:V=[0,0,0];let dark=0,partial=0,lit=0;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){const k=j*size+i;p[0]=xs[i];p[1]=heights[k];p[2]=zs[j];const v=Math.round(visibility(depth,p)*255);bytes[k*4+channel]=v;if(v===0)dark++;else if(v===255)lit++;else partial++;}
  summary.push({channel,direction:d,dark,partial,lit});
 }
 Object.values(g).forEach(v=>v.dispose());[...scan.shrub,...scan.rock,scans.shrub.geometry,scans.rock.geometry].forEach(v=>v.dispose());return {bytes,summary};
}
