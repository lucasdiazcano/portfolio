/**
 * Texture-backed capillary-gravity ripples for an interactive liquid surface.
 * Small-amplitude radial modes; not a nonlinear shallow-water or impact solve.
 * References:
 * - Cambridge DAMTP, https://www.damtp.cam.ac.uk/user/hinch/teaching/D24c.pdf
 * - NIST DLMF 10.22.19 (compact radial-window integrals), https://dlmf.nist.gov/10.22.E19
 *
 * Encode RED8 UNORM without color-space conversion, row index grows toward +z.
 * X/Z texel centers span [-DOMAIN,+DOMAIN], baseline byte 128.
 * To decode sampled R: (R * 255.0 - 128.0) * LIQUID_CAPILLARY_SCALE.
 */
export const LIQUID_CAPILLARY_DOMAIN=.66;
export const LIQUID_CAPILLARY_SCALE=.15/127;
export const LIQUID_CAPILLARY_PERIOD=4.55;

const HITS=[
  { x:-.115,z:.037,r:.515,start:.95,duration:1.89,strength:.155 },
  { x: .304,z:-.136,r:.350,start:2.94,duration:1.25,strength:.084 },
] as const;
const modes=[3.831705970,7.015586670,10.17346814,13.32369194,16.47063005] as const;
const relative=[.33,.63,.91,1,.83] as const;
const weightSum=relative.reduce<number>((a,b)=>a+b,0);
const clockScale=.60;
const metersPerUnit=.24;
const depthMeters=.044;
const airWaterTension=.072;
const waterDensity=998;
const effectiveViscosity=4e-5; // Deliberate art damping beyond molecular water viscosity.
const smooth=(x:number)=>{
  const u=Math.min(1,Math.max(0,x));
  return u*u*(3-2*u);
};
// J0(x)=sum_{m>=0} (-x²/4)^m/(m!)²; used once for the radial lookup.
function j0(x:number):number{
  const x2=-x*x/4;
  let v=1, sum=1;
  for(let m=1;m<=35;m++){ v*=x2/(m*m); sum+=v; }
  return sum;
}

const caches=new Map<number,ReturnType<typeof prepare>>();

function prepare(size:number){
  const length=size*size, bases=HITS.map(hit=>{
    const window=new Float32Array(length);
    const modal=modes.map(()=>new Float32Array(length));
    const sum=new Float64Array(modes.length);
    const omega=new Float64Array(modes.length),damping=new Float64Array(modes.length);
    const resolution=1024;
    // Leave one bilinear texel footprint inside the circular domain even on
    // coarse tiers; cap the local basis radius, not the sampled output.
    const footprint=Math.SQRT2*(2*LIQUID_CAPILLARY_DOMAIN/size);
    const radius=Math.min(hit.r,LIQUID_CAPILLARY_DOMAIN-Math.hypot(hit.x,hit.z)-footprint);
    const table=modes.map((mode,i)=>{
      const k=mode/(metersPerUnit*radius);
      omega[i]=Math.sqrt((9.81*k+airWaterTension/waterDensity*k*k*k)*Math.tanh(k*depthMeters));
      damping[i]=2*effectiveViscosity*k*k;
      return Float64Array.from({length:resolution+1},(_,j)=>j0(mode*j/resolution));
    });
    let sumWindow=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const X=LIQUID_CAPILLARY_DOMAIN*(2*(x+.5)/size-1);
      const Z=LIQUID_CAPILLARY_DOMAIN*(2*(y+.5)/size-1);
      const u=Math.hypot(X-hit.x,Z-hit.z)/radius;
      if(u>=1) continue;
      const i=x+size*y;
      const w=(1-u*u)**2;
      const lookup=u*resolution,l=Math.floor(lookup),f=lookup-l;
      window[i]=w;sumWindow+=w;
      for(let j=0;j<modes.length;j++){
        const v=w*(table[j][l]+f*(table[j][l+1]-table[j][l]));
        modal[j][i]=v;sum[j]+=v;
      }
    }
    // Project each windowed mode to zero displaced volume on this actual grid.
    // Continuum mean: 48*J3(mode)/mode³ by the Sonine integral.
    for(let j=0;j<modes.length;j++){
      const mean=sumWindow>0?sum[j]/sumWindow:0;
      for(let i=0;i<length;i++)modal[j][i]-=mean*window[i];
    }
    return {window,modal,omega,damping};
  });
  return {size,bases,error:new Float32Array(length),coefficient:new Float64Array(modes.length)};
}

/** Modify exactly size*size bytes; seekable and deterministic. */
export function writeLiquidCapillary(dst:Uint8Array,size:number,phase:number):void{
  if(!Number.isInteger(size)||size<12||size>128||dst.length!==size*size||!Number.isFinite(phase)){
    throw new RangeError('capillary texture dimensions or phase');
  }
  const t=(phase%LIQUID_CAPILLARY_PERIOD+LIQUID_CAPILLARY_PERIOD)%LIQUID_CAPILLARY_PERIOD;
  const j=HITS.findIndex(hit=>t>hit.start&&t<hit.start+hit.duration);
  if(j<0){dst.fill(128);return;}
  let cache=caches.get(size);
  if(!cache){
    cache=prepare(size);
    if(caches.size>=2)caches.delete(caches.keys().next().value!);
    caches.set(size,cache);
  }
  const hit=HITS[j],{window,modal,omega,damping}=cache.bases[j],{error,coefficient}=cache;
  const age=t-hit.start, elapsed=age*clockScale;
  const gate=smooth(age/.065)*smooth((hit.duration-age)/.31);
  for(let m=0;m<modes.length;m++){
    coefficient[m]=-hit.strength*gate*relative[m]/weightSum
      *Math.sin(omega[m]*elapsed)*Math.exp(-damping[m]*elapsed)/LIQUID_CAPILLARY_SCALE;
  }
  let byteSum=0;
  for(let i=0;i<dst.length;i++){
    let v=0;
    for(let m=0;m<modes.length;m++)v+=modal[m][i]*coefficient[m];
    const q=Math.max(-127,Math.min(127,Math.round(v)));
    dst[i]=128+q;error[i]=v-q;byteSum+=q;
  }
  // Correct byte-level rounding drift using interior voxels that were nearest
  // to their rounding boundary; adjust each selected byte by only one count.
  if(byteSum!==0){
    const sign=byteSum>0?1:-1;
    for(const cutoff of [.47,.35,.19,0,-Infinity]){
      for(let i=0;i<dst.length&&byteSum!==0;i++){
        if(window[i]<.004||-sign*error[i]<cutoff||!Number.isFinite(error[i]))continue;
        const q=dst[i]-sign;
        if(q<1||q>255)continue;
        dst[i]=q;byteSum-=sign;error[i]=NaN;
      }
      if(byteSum===0)break;
    }
  }
}
