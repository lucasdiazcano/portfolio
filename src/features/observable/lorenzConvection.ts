/** Lorenz (1963) three-mode Galerkin truncation of 2D Rayleigh–Bénard
 * convection with stress-free isothermal plates. τ is nondimensional. */
export const LORENZ=Object.freeze({a:Math.SQRT1_2,b:8/3,pr:10,criticalRa:27*Math.PI**4/4,
  duration:20,frameDt:.05,dt:.005,frames:401,width:640,height:226,columns:9,rows:4});
export type RayleighRatio=.5|1.5|3;
export type Mode=readonly [number,number,number];
export const DEFAULT_R:RayleighRatio=3;
const {a,b,pr,duration,frameDt,frames,width,height,columns,rows}=LORENZ;
export const DOMAIN_WIDTH=2/a;
const root2=Math.SQRT2,pa=Math.PI*a;
const initial:Mode=[.01,.01,0];
const N=columns*rows;
function ratio(r:number):asserts r is RayleighRatio{
  if(r!==.5&&r!==1.5&&r!==3)throw new RangeError('Unsupported Lorenz Rayleigh ratio');
}
export function modalDerivative(r:RayleighRatio,m:Mode):Mode{
  const [X,Y,Z]=m;return [pr*(Y-X),X*(r-Z)-Y,X*Y-b*Z];
}
const add=(m:Mode,k:Mode,h:number):Mode=>[m[0]+h*k[0],m[1]+h*k[1],m[2]+h*k[2]];
export function temperature(r:RayleighRatio,m:Mode,x:number,z:number){
  return 1-z+(root2*m[1]*Math.cos(pa*x)*Math.sin(Math.PI*z)-m[2]*Math.sin(2*Math.PI*z))/(Math.PI*r);
}
export function tracerVelocity(X:number,x:number,z:number):readonly[number,number]{
  return [-root2*X/(Math.PI*a)*Math.sin(pa*x)*Math.cos(Math.PI*z),root2*X/Math.PI*Math.cos(pa*x)*Math.sin(Math.PI*z)];
}
export function wallNu(r:RayleighRatio,m:Mode){return 1+2*m[2]/r}
export function volumeNu(r:RayleighRatio,m:Mode){return 1+(1+a*a)*m[0]*m[1]/(2*r)}
export function originGrowthRate(r:RayleighRatio){return (-(pr+1)+Math.sqrt((pr-1)**2+4*pr*r))/2}
export function initialTracers(){
  const out=new Float64Array(N*2);
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const k=2*(j*columns+i);out[k]=.12+(DOMAIN_WIDTH-.24)*i/(columns-1);out[k+1]=.14+.72*j/(rows-1);
  }
  return out;
}
export type Timeline={r:RayleighRatio;states:Float64Array;particles:Float64Array|null;maximumInvariantError:number};
export function modeAt(t:Timeline,frame:number):Mode{
  if(!Number.isInteger(frame)||frame<0||frame>=frames)throw new RangeError('Invalid Lorenz frame');
  const k=frame*3;return [t.states[k],t.states[k+1],t.states[k+2]];
}
const invariant=(x:number,z:number)=>Math.sin(pa*x)*Math.sin(Math.PI*z);
/** Same RK4 stages for the modal ODE and its driven passive tracers. No
 * animation-derived velocity and no projection/clipping of particle position. */
export function buildLorenzTimeline(r:RayleighRatio,withTracers=true,dt=LORENZ.dt):Timeline{
  ratio(r);if(dt!==.005&&dt!==.0025)throw new RangeError('Unsupported Lorenz time step');
  const stride=Math.round(frameDt/dt),steps=Math.round(duration/dt);
  const states=new Float64Array(frames*3),particles=withTracers?new Float64Array(frames*N*2):null;
  const pos=withTracers?initialTracers():null,start=pos?.slice();let m=initial,maximumInvariantError=0;
  states.set(m,0);if(pos&&particles)particles.set(pos,0);
  for(let i=1;i<=steps;i++){
    const k1=modalDerivative(r,m),m2=add(m,k1,dt/2),k2=modalDerivative(r,m2);
    const m3=add(m,k2,dt/2),k3=modalDerivative(r,m3),m4=add(m,k3,dt),k4=modalDerivative(r,m4);
    if(pos&&start){
      for(let j=0;j<N;j++){
        const p=j*2,x=pos[p],z=pos[p+1],v1=tracerVelocity(m[0],x,z),
          v2=tracerVelocity(m2[0],x+dt*v1[0]/2,z+dt*v1[1]/2),
          v3=tracerVelocity(m3[0],x+dt*v2[0]/2,z+dt*v2[1]/2),
          v4=tracerVelocity(m4[0],x+dt*v3[0],z+dt*v3[1]);
        let nx=x+dt*(v1[0]+2*v2[0]+2*v3[0]+v4[0])/6;
        const nz=z+dt*(v1[1]+2*v2[1]+2*v3[1]+v4[1])/6;
        if(nx<0||nx>=DOMAIN_WIDTH)nx=(nx%DOMAIN_WIDTH+DOMAIN_WIDTH)%DOMAIN_WIDTH;
        if(nz<0||nz>1||!Number.isFinite(nx)||!Number.isFinite(nz))throw new Error('Lorenz tracer left impermeable domain');
        pos[p]=nx;pos[p+1]=nz;
        maximumInvariantError=Math.max(maximumInvariantError,Math.abs(invariant(nx,nz)-invariant(start[p],start[p+1])));
      }
    }
    m=[m[0]+dt*(k1[0]+2*k2[0]+2*k3[0]+k4[0])/6,m[1]+dt*(k1[1]+2*k2[1]+2*k3[1]+k4[1])/6,
      m[2]+dt*(k1[2]+2*k2[2]+2*k3[2]+k4[2])/6];
    if(i%stride===0){const frame=i/stride;states.set(m,frame*3);if(pos&&particles)particles.set(pos,frame*N*2)}
  }
  return {r,states,particles,maximumInvariantError};
}
const modalCache=new Map<RayleighRatio,Timeline>(),flowCache=new Map<RayleighRatio,Timeline>();
export function lorenzTimeline(r:RayleighRatio,withTracers=false){
  const cache=withTracers?flowCache:modalCache;
  let t=cache.get(r);if(!t){t=buildLorenzTimeline(r,withTracers);cache.set(r,t)}return t;
}
const palette=[[10,24,42],[31,102,145],[94,180,189],[218,174,105],[244,110,55],[255,227,177]] as const;
export const LORENZ_COLORS=palette;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
let basis:{base:Float64Array;Y:Float64Array;Z:Float64Array}|undefined;
function grid(){
  if(basis)return basis;
  const base=new Float64Array(width*height),Y=new Float64Array(width*height),Z=new Float64Array(width*height);
  for(let j=0;j<height;j++){
    const z=1-(j+.5)/height,sin=Math.sin(Math.PI*z),sin2=-Math.sin(2*Math.PI*z);
    for(let i=0;i<width;i++){const k=j*width+i,x=(i+.5)*DOMAIN_WIDTH/width;base[k]=1-z;Y[k]=root2*Math.cos(pa*x)*sin;Z[k]=sin2}
  }
  return basis={base,Y,Z};
}
function thermalPixel(bytes:Uint8ClampedArray,k:number,T:number){
  const value=clamp(T),u=value*(palette.length-1),i=Math.min(palette.length-2,Math.floor(u)),f=u-i;
  // Thin isolines at fixed normalized temperatures, not arbitrary texture.
  const edge=.15*Math.max(0,1-Math.abs(value*10-Math.round(value*10))/.025),p=4*k;
  for(let c=0;c<3;c++)bytes[p+c]=(palette[i][c]+(palette[i+1][c]-palette[i][c])*f)*(1-edge);
  bytes[p+3]=255;
}
function blend(bytes:Uint8ClampedArray,x:number,y:number,alpha:number){
  if(x<0||x>=width||y<0||y>=height||alpha<=0)return;
  const k=4*(y*width+x),v=clamp(alpha);
  bytes[k]+=(243-bytes[k])*v;bytes[k+1]+=(244-bytes[k+1])*v;bytes[k+2]+=(234-bytes[k+2])*v;
}
function stroke(bytes:Uint8ClampedArray,x0:number,y0:number,x1:number,y1:number,opacity:number,radius:number){
  const dx=x1-x0,dy=y1-y0,l2=dx*dx+dy*dy,pad=radius+.5;
  const xa=Math.max(0,Math.floor(Math.min(x0,x1)-pad)),xb=Math.min(width-1,Math.ceil(Math.max(x0,x1)+pad));
  const ya=Math.max(0,Math.floor(Math.min(y0,y1)-pad)),yb=Math.min(height-1,Math.ceil(Math.max(y0,y1)+pad));
  for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++){
    const f=l2>0?clamp(((x+.5-x0)*dx+(y+.5-y0)*dy)/l2):0,d=Math.hypot(x+.5-x0-f*dx,y+.5-y0-f*dy);
    blend(bytes,x,y,opacity*clamp(pad-d));
  }
}
export function lorenzRaster(t:Timeline,frame:number,bytes=new Uint8ClampedArray(width*height*4),reference=false){
  if(bytes.length!==width*height*4)throw new RangeError('Invalid Lorenz raster length');
  const m=modeAt(t,frame);
  if(reference){
    for(let j=0;j<height;j++)for(let i=0;i<width;i++)thermalPixel(bytes,j*width+i,temperature(t.r,m,(i+.5)*DOMAIN_WIDTH/width,1-(j+.5)/height));
  }else{
    const g=grid(),den=Math.PI*t.r;
    for(let k=0;k<width*height;k++)thermalPixel(bytes,k,g.base[k]+(m[1]*g.Y[k]+m[2]*g.Z[k])/den);
  }
  const path=t.particles;
  if(path){
    const first=Math.max(0,frame-20),toX=(x:number)=>x/DOMAIN_WIDTH*width,toY=(z:number)=>(1-z)*height;
    for(let q=0;q<N;q++){
      for(let f=first+1;f<=frame;f++){
        const a=(f-1)*N*2+2*q,b=f*N*2+2*q;
        // Periodic crossing is not drawn as a false connecting chord.
        if(Math.abs(path[b]-path[a])>DOMAIN_WIDTH/2)continue;
        const x0=toX(path[a]),y0=toY(path[a+1]),x1=toX(path[b]),y1=toY(path[b+1]);
        if(Math.hypot(x1-x0,y1-y0)<.08)continue;
        stroke(bytes,x0,y0,x1,y1,.14+.53*(f-first)/Math.max(1,frame-first),.65);
      }
      const k=frame*N*2+2*q,x=toX(path[k]),y=toY(path[k+1]);
      stroke(bytes,x,y,x,y,.95,1.8);
    }
  }
  return bytes;
}
