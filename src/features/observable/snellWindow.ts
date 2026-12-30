/** Flat water/air interface, backward rays from a camera looking straight up.
 * Unpolarized Fresnel power. Rendered RGB is illustrative reduced radiance L/n²,
 * not a calibrated camera or a simulated pool.
 */
export const WATER_IOR=1.333,AIR_IOR=1;
export const WINDOW_DEPTHS=[.35,1,2] as const;
export const FLOOR_DEPTH=3;
export const CRITICAL_RAD=Math.asin(AIR_IOR/WATER_IOR);
export const CRITICAL_DEG=CRITICAL_RAD*180/Math.PI;
export const DISK_RADIUS=CRITICAL_RAD/(Math.PI/2);
export function snellRay(theta:number,nFrom=WATER_IOR,nTo=AIR_IOR){
 if(!Number.isFinite(theta)||theta<0||theta>Math.PI/2||!Number.isFinite(nFrom)||!Number.isFinite(nTo)||nFrom<=0||nTo<=0)throw new RangeError('invalid ray or refractive index');
 if(nFrom===nTo)return {thetaOut:theta,reflected:0,transmitted:1,tir:false};
 const st=nFrom/nTo*Math.sin(theta),ci=Math.cos(theta);
 if(st>=1)return {thetaOut:null,reflected:1,transmitted:0,tir:true};
 const ct=Math.sqrt(1-st*st);
 const rs=(nFrom*ci-nTo*ct)/(nFrom*ci+nTo*ct);
 const rp=(nTo*ci-nFrom*ct)/(nTo*ci+nFrom*ct);
 const reflected=Math.min(1,(rs*rs+rp*rp)/2);
 return {thetaOut:Math.asin(st),reflected,transmitted:1-reflected,tir:false};
}
export function surfaceFootprint(depth:number){
 if(!Number.isFinite(depth)||depth<=0||depth>=FLOOR_DEPTH)throw new RangeError('camera must be inside pool');
 return depth*Math.tan(CRITICAL_RAD);
}
type RGB=readonly[number,number,number];
const mix=(a:RGB,b:RGB,t:number):RGB=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const sat=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
function hash(x:number,y:number){const v=Math.sin(x*127.1+y*311.7)*43758.5453123;return v-Math.floor(v)}
function noise(x:number,y:number){const ix=Math.floor(x),iy=Math.floor(y),u=smooth(0,1,x-ix),v=smooth(0,1,y-iy);return (1-v)*(hash(ix,iy)*(1-u)+hash(ix+1,iy)*u)+v*(hash(ix,iy+1)*(1-u)+hash(ix+1,iy+1)*u)}
function fbm(x:number,y:number){let v=0,a=.55;for(let i=0;i<4;i++){v+=a*noise(x,y);x=x*2.03+7.4;y=y*2.03-2.1;a*=.5}return v}
/** Directional sky scene: original procedural clear sky and soft cloud pattern
 * on a distant illustrative shell. Colors are reduced radiance in arbitrary units.
 */
function sky(theta:number,phi:number):RGB{
 const elevation=Math.max(0,Math.cos(theta)),rho=Math.sin(theta);
 const x=rho*Math.cos(phi),y=rho*Math.sin(phi);
 let c=mix([1.45,1.55,1.64],[.055,.26,.72],Math.pow(elevation,.38));
 const clouds=smooth(.49,.68,fbm(x*4.5+5,y*4.5-3))*smooth(.03,.22,elevation);
 c=mix(c,[1.7,1.8,1.9],clouds*.82);
 const sunDot=x*.48+y*(-.29)+elevation*Math.sqrt(1-.48*.48-.29*.29);
 const sun=Math.exp(-Math.max(0,1-sunDot)*75)*.40+smooth(.99935,.9998,sunDot)*3.5;
 return [c[0]+sun,c[1]+sun*.89,c[2]+sun*.67];
}
/** Reflected ray lands on a procedural floor at 3 m below the interface;
 * camera depth d + floor depth D, times tan(theta). Tile/grout geometry uses
 * analytic coordinates, with far-field fade to suppress pixel aliasing.
 */
// Periodic box integral of a grout stripe (width 2g, centered on integers).
function groutPrimitive(x:number,g:number){const i=Math.floor(x),f=x-i;return i*2*g+Math.min(f,g)+Math.max(0,f-(1-g))}
function stripeAverage(x:number,w:number,g=.025){return w<1e-6?(Math.min(x-Math.floor(x),1-(x-Math.floor(x)))<g?1:0):sat((groutPrimitive(x+w/2,g)-groutPrimitive(x-w/2,g))/w)}
function floor(theta:number,phi:number,depth:number,size:number):RGB{
 const r=(depth+FLOOR_DEPTH)*Math.tan(theta);
 const x=r*Math.cos(phi),y=r*Math.sin(phi),cell=.48;
 if(!Number.isFinite(r)||r>80)return [.11,.23,.24];
 const ux=x/cell,uy=y/cell;
 // Local Jacobian of the circular fisheye-to-floor map. Separable box
 // integration in x/y approximates the projected pixel footprint.
 const norm=theta/(Math.PI/2),cp=Math.cos(phi),sp=Math.sin(phi);
 const f=norm>1e-9?r/norm:(depth+FLOOR_DEPTH)*Math.PI/2;
 const radial=(depth+FLOOR_DEPTH)*(Math.PI/2)/(Math.cos(theta)**2);
 const delta=2/size/cell,off=(radial-f)*cp*sp;
 const wx=(Math.abs(f+(radial-f)*cp*cp)+Math.abs(off))*delta;
 const wy=(Math.abs(f+(radial-f)*sp*sp)+Math.abs(off))*delta;
 const gx=stripeAverage(ux,wx),gy=stripeAverage(uy,wy),grout=1-(1-gx)*(1-gy);
 const fine=1-smooth(.30,1.3,Math.max(wx,wy));
 const marble=.7+.3*noise(x*1.6,y*1.6),variation=.5+(hash(Math.floor(ux),Math.floor(uy))-.5)*fine;
 let tile=mix([.052,.21,.26],[.19,.43,.48],.22+.42*variation+.17*marble);
 tile=mix(tile,[.015,.040,.048],grout*.78);
 return mix(tile,[.10,.26,.30],smooth(12,50,r));
}
const absorb:RGB=[.04,.014,.008]; // illustrative homogeneous path attenuation, m^-1
function attenuation(c:RGB,length:number):RGB{return [c[0]*Math.exp(-absorb[0]*length),c[1]*Math.exp(-absorb[1]*length),c[2]*Math.exp(-absorb[2]*length)]}
function display(v:number){const a=1-Math.exp(-Math.max(0,v)*1.4);return Math.round(255*(a<=.0031308?12.92*a:1.055*Math.pow(a,1/2.4)-.055))}
/** Equidistant circular 180° fisheye. Disk r=1 maps to 90° zenith angle.
 * The output uses one fixed display transform for all media and depths.
 */
export function renderSnellWindow(size:number,medium:'air'|'water',depth:number):Uint8Array{
 if(!Number.isInteger(size)||size<32||size>720||!WINDOW_DEPTHS.includes(depth as typeof WINDOW_DEPTHS[number]))throw new RangeError('invalid raster parameters');
 const result=new Uint8Array(size*size*3),center=size/2;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const a=(x+.5-center)/center,b=(center-y-.5)/center,r=Math.hypot(a,b),i=3*(y*size+x);
  if(r>=1){result[i]=5;result[i+1]=15;result[i+2]=24;continue}
  const theta=r*Math.PI/2,phi=Math.atan2(b,a);
  let c:RGB;
  if(medium==='air')c=sky(theta,phi);
  else{
   const ray=snellRay(theta),ci=Math.cos(theta);
   const reflected=attenuation(floor(theta,phi,depth,size),(depth+FLOOR_DEPTH)/ci);
   const transmitted=ray.thetaOut===null?[0,0,0] as const:attenuation(sky(ray.thetaOut,phi),depth/ci);
   c=mix(transmitted,reflected,ray.reflected);
  }
  const edge=smooth(0,2/size,1-r);
  result[i]=Math.round(display(c[0])*edge+5*(1-edge));
  result[i+1]=Math.round(display(c[1])*edge+15*(1-edge));
  result[i+2]=Math.round(display(c[2])*edge+24*(1-edge));
 }
 return result;
}
