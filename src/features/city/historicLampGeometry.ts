// Original historic street lantern, inspired by CABA's cast iron / opal glazing
// design manual. Metric dimensions retain the district's existing lamp footprint.
type V=[number,number,number];
export type LampMesh={positions:Float32Array;normals:Float32Array;indices:Uint16Array};
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a:V,s:number):V=>[a[0]*s,a[1]*s,a[2]*s];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:V):V=>mul(a,1/Math.hypot(...a));
class Builder{
 p:number[]=[];n:number[]=[];i:number[]=[];
 vertex(p:V,n:V){const i=this.p.length/3;this.p.push(...p);this.n.push(...n);return i;}
 tri(a:number,b:number,c:number){this.i.push(a,b,c);}
 quad(a:V,b:V,c:V,d:V){const n=norm(cross(sub(b,a),sub(c,a))),i=this.p.length/3;for(const p of [a,b,c,d])this.vertex(p,n);this.tri(i,i+1,i+2);this.tri(i,i+2,i+3);}
 mesh():LampMesh{return {positions:new Float32Array(this.p),normals:new Float32Array(this.n),indices:new Uint16Array(this.i)};}
}
function lathe(b:Builder,profile:readonly (readonly[number,number])[],sides=8){
 const start=b.p.length/3;
 for(let j=0;j<profile.length;j++){
  const [y,r]=profile[j],p=profile[Math.max(0,j-1)],q=profile[Math.min(profile.length-1,j+1)],slope=(q[1]-p[1])/(q[0]-p[0]);
  for(let k=0;k<sides;k++){
   const a=k*Math.PI*2/sides,c=Math.cos(a),s=Math.sin(a);
   b.vertex([c*r,y,s*r],norm([c,-slope,s]));
  }
 }
 for(let j=0;j<profile.length-1;j++)for(let k=0;k<sides;k++){
  const a=start+j*sides+k,c=start+j*sides+(k+1)%sides;
  b.tri(a,a+sides,c+sides);b.tri(a,c+sides,c);
 }
 for(const j of [0,profile.length-1]){
  const [y,r]=profile[j],n:V=[0,j===0?-1:1,0],center=b.vertex([0,y,0],n),ring=b.p.length/3;
  for(let k=0;k<sides;k++){const a=k*Math.PI*2/sides;b.vertex([Math.cos(a)*r,y,Math.sin(a)*r],n);}
  for(let k=0;k<sides;k++)if(j===0)b.tri(center,ring+k,ring+(k+1)%sides);else b.tri(center,ring+(k+1)%sides,ring+k);
 }
}
const octagon=(y:number,r:number):V[]=>Array.from({length:8},(_,k)=>{const a=Math.PI/8-k*Math.PI/4;return [r*Math.cos(a),y,r*Math.sin(a)];});
function shell(builder:Builder,low:V[],high:V[]){
 for(let k=0;k<low.length;k++)builder.quad(low[k],low[(k+1)%low.length],high[(k+1)%low.length],high[k]);
}
function cap(builder:Builder,ring:V[],top:boolean){
 const n:V=[0,top?1:-1,0],center=builder.vertex([0,ring[0][1],0],n),base=builder.p.length/3;
 for(const p of ring)builder.vertex(p,n);
 for(let k=0;k<ring.length;k++){const next=(k+1)%ring.length;if(top)builder.tri(center,base+k,base+next);else builder.tri(center,base+next,base+k);}
}
function frame(builder:Builder,a:V,b:V,width:number){
 const axis=norm(sub(b,a)),u=norm(cross(axis,[1,0,0])),v=cross(axis,u),ring=(p:V)=>[
  add(p,add(mul(u,-width/2),mul(v,-width/2))),add(p,add(mul(u,width/2),mul(v,-width/2))),
  add(p,add(mul(u,width/2),mul(v,width/2))),add(p,add(mul(u,-width/2),mul(v,width/2))),
 ];
 const low=ring(a),high=ring(b);
 for(let k=0;k<low.length;k++)builder.quad(low[k],low[(k+1)%low.length],high[(k+1)%low.length],high[k]);
}
export const LAMP_FOOT_RADIUS=.205;
export const LAMP_HEIGHT=4.56;
export function buildHistoricLamp(){
 const metal=new Builder(),glass=new Builder();
 // Cast iron tapered shaft, plinth, collar and neck, with metric moldings.
 lathe(metal,[[0,.18],[.035,LAMP_FOOT_RADIUS],[.14,.145],[.44,.137],[.49,.165],[.55,.108],[.65,.075],[3.42,.048],[3.63,.105],[3.73,.095]]);
 // Tapered octagonal lantern: metal lower cup and top lip frame the opal side panes.
 const base=octagon(3.73,.105),sill=octagon(3.82,.215),paneBase=octagon(3.85,.187),paneTop=octagon(4.28,.255);
 shell(metal,base,sill);cap(metal,base,false);shell(metal,sill,octagon(3.85,.215));cap(metal,octagon(3.85,.215),true);
 shell(glass,paneBase,paneTop);
 for(let k=0;k<8;k++)frame(metal,paneBase[k],paneTop[k],.020);
 const eaves=octagon(4.28,.282),lip=octagon(4.32,.325),shoulder=octagon(4.36,.27),crown=octagon(4.47,.038);
 shell(metal,eaves,lip);cap(metal,eaves,false);shell(metal,lip,shoulder);shell(metal,shoulder,crown);cap(metal,crown,true);
 lathe(metal,[[4.47,.037],[4.505,.045],[LAMP_HEIGHT,.006]],6);
 return {metal:metal.mesh(),glass:glass.mesh()};
}
