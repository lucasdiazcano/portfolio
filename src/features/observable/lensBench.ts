// Spherical single-element lens in air. Units are mm; all ray paths are geometric.
export const lensBench = {radius:45, thickness:10, index:1.5168, clearRadius:15, source:-27, minSensor:30, maxSensor:58} as const;
type Vec=[number,number];
export type BenchRay={start:Vec;entry:Vec;exit:Vec;end:Vec;slope:number;axisFocus:number};
export type LensControls={aperture:number;sensor:number;spectral?:boolean};
// N-BK7 spectral line indices from SCHOTT optical glass datasheet (Fraunhofer F, d, C).
export const lensLines=[
  {id:'F',wavelength:486.1,index:1.52238,color:'#6fcfff'},
  {id:'d',wavelength:587.6,index:1.51680,color:'#f4d07d'},
  {id:'C',wavelength:656.3,index:1.51432,color:'#ff7b80'},
] as const;
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
export function lensControls(aperture:number,sensor:number):LensControls{
  if(!Number.isFinite(aperture)||!Number.isFinite(sensor))throw new RangeError('finite optical controls required');
  return {aperture:clamp(aperture,3,15),sensor:clamp(sensor,lensBench.minSensor,lensBench.maxSensor)};
}
export function readLensControls(dataset:DOMStringMap):LensControls{
  const a=Number(dataset.lensAperture),s=Number(dataset.lensSensor);
  return {...lensControls(Number.isFinite(a)?a:12,Number.isFinite(s)?s:48),spectral:dataset.lensSpectral==="true"};
}
export function lensSurfaces(h:number):[number,number]{
  if(!Number.isFinite(h)||Math.abs(h)>lensBench.clearRadius)throw new RangeError('outside lens');
  const sag=lensBench.radius-Math.sqrt(lensBench.radius**2-h*h);
  return [sag,lensBench.thickness-sag];
}
const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1];
const unit=(a:Vec):Vec=>{const l=Math.hypot(...a);return [a[0]/l,a[1]/l];};
function refract(d:Vec,n:Vec,eta:number):Vec{
  const cos=-dot(n,d),k=1-eta*eta*(1-cos*cos);
  if(cos<0||k<0)throw new RangeError('invalid refraction or total internal reflection');
  const a=eta*cos-Math.sqrt(k);return unit([eta*d[0]+a*n[0],eta*d[1]+a*n[1]]);
}
export function traceBenchRay(height:number,sensor:number,n:number=lensBench.index):BenchRay{
  if(!Number.isFinite(sensor)||sensor<lensBench.minSensor||sensor>lensBench.maxSensor)throw new RangeError('sensor outside range');
  if(!Number.isFinite(n)||n<1.50||n>1.54)throw new RangeError("index outside demonstration range");
  const {radius:R,thickness:t,source}=lensBench;
  const [surface]=lensSurfaces(height),p:Vec=[surface,height],d=refract([1,0],[(surface-R)/R,height/R],1/n);
  const off:Vec=[p[0]-(t-R),p[1]],b=dot(off,d),disc=b*b-dot(off,off)+R*R;
  const step=-b+Math.sqrt(disc);
  if(!(step>0)) throw new RangeError('no exit surface');
  const q:Vec=[p[0]+step*d[0],p[1]+step*d[1]];
  if(Math.abs(q[1])>lensBench.clearRadius+1e-8||q[0]<t/2)throw new RangeError('ray misses second surface');
  const e=refract(d,[(t-R-q[0])/R,-q[1]/R],n),slope=e[1]/e[0];
  const x=t+sensor,end:Vec=[x,q[1]+(x-q[0])*slope];
  return {start:[source,height],entry:p,exit:q,end,slope,axisFocus:height===0?Infinity:q[0]-q[1]/slope-t};
}
export function benchMetrics(aperture:number,sensor:number,n:number=lensBench.index){
  const c=lensControls(aperture,sensor), samples=48, rays:BenchRay[]=[],spots:{y:number;z:number}[]=[];
  let sq=0,num=0,den=0;
  for(let i=0;i<samples;i++){
    const h=c.aperture*Math.sqrt((i+.5)/samples),ray=traceBenchRay(h,c.sensor,n);
    const angle=i*2.399963229728653;
    rays.push(ray);spots.push({y:ray.end[1]*Math.cos(angle),z:ray.end[1]*Math.sin(angle)});
    sq+=ray.end[1]**2;
    const y0=ray.exit[1]+(lensBench.thickness-ray.exit[0])*ray.slope;
    num+=y0*ray.slope;den+=ray.slope**2;
  }
  const best=-num/den;
  const paraxial=traceBenchRay(.001,c.sensor,n).axisFocus;
  const marginal=traceBenchRay(c.aperture,c.sensor,n).axisFocus;
  return {rms:Math.sqrt(sq/samples),best,paraxial,marginal,spots,rays,
    equivalentFocalLength:1/((n-1)*(2/lensBench.radius-(n-1)*lensBench.thickness/(n*lensBench.radius**2)))};
}

// A ray reaches the sensor at a + b*x after exiting the lens. Least squares
// has an exact quadratic form; avoid retracing 144 rays at every focus sample.
export function focusProfile(rays:readonly BenchRay[]){
  if(!rays.length)throw new RangeError('empty ray set');
  let num=0,den=0;
  for(const ray of rays){const b=ray.slope,a=ray.exit[1]+(lensBench.thickness-ray.exit[0])*b;num+=a*b;den+=b*b;}
  if(!(den>0))throw new RangeError('no converging rays');
  const best=-num/den;
  let minimum=0;
  for(const ray of rays){const y=ray.exit[1]+(lensBench.thickness+best-ray.exit[0])*ray.slope;minimum+=y*y;}
  const minRms=Math.sqrt(minimum/rays.length),meanSlopeSq=den/rays.length;
  return {best,minRms,meanSlopeSq,rmsAt:(sensor:number)=>Math.hypot(minRms,Math.sqrt(meanSlopeSq)*(sensor-best))};
}
export function spectralBench(aperture:number,sensor:number){
  const lines=lensLines.map(line=>({...line,metrics:benchMetrics(aperture,sensor,line.index)}));
  const combined=focusProfile(lines.flatMap(line=>line.metrics.rays));
  const spots=lines.flatMap(line=>line.metrics.spots.map(p=>({...p,color:line.color,id:line.id})));
  return {lines,combined,spots,spread:lines[2].metrics.best-lines[0].metrics.best};
}
