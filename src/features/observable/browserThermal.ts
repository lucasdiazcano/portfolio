// Exact finite cosine-mode solution to the constant-coefficient heat equation
// on an insulated rectangle. Quantities are SI; Celsius offsets are harmless
// for differences, derivatives and the constant mean.
export const THERMAL_PLATE={length:.20,width:.12,mean:30,volumetricHeatCapacity:2.5e6,range:[8,52] as const} as const;
export const THERMAL_MODES=[{m:1,n:0,amplitude:12},{m:0,n:1,amplitude:6},{m:2,n:2,amplitude:4}] as const;
export const THERMAL_TIMES=[0,8,28,75,200,450,1200] as const;
export const THERMAL_FLUX_REFERENCE=16000;
export function thermalParameters(variation:number){
 if(!Number.isFinite(variation)||variation<0||variation>1)throw new RangeError('Invalid thermal variation');
 const alpha=(.8+.4*variation)*1e-5;
 return {alpha,conductivity:alpha*THERMAL_PLATE.volumetricHeatCapacity};
}
export function thermalTimeAt(frame:number){
 if(!Number.isInteger(frame)||frame<0||frame>1439)throw new RangeError('Invalid film frame');
 const beat=Math.floor(frame/240),u=(frame%240)/239;
 return THERMAL_TIMES[beat]+u*(THERMAL_TIMES[beat+1]-THERMAL_TIMES[beat]);
}
export function thermalState(time:number,variation:number){
 if(!Number.isFinite(time)||time<0)throw new RangeError('Invalid physical time');
 const {alpha,conductivity}=thermalParameters(variation);
 const modes=THERMAL_MODES.map(({m,n,amplitude})=>{
  const kx=m*Math.PI/THERMAL_PLATE.length,ky=n*Math.PI/THERMAL_PLATE.width,rate=alpha*(kx*kx+ky*ky);
  return {m,n,kx,ky,rate,amplitude:amplitude*Math.exp(-rate*time)};
 });
 const variance=modes.reduce((s,q)=>s+q.amplitude**2*(q.m===0?1:.5)*(q.n===0?1:.5),0);
 return {time,alpha,conductivity,modes,variance,rms:Math.sqrt(variance),mean:THERMAL_PLATE.mean};
}
export type ThermalState=ReturnType<typeof thermalState>;
export function thermalPoint(state:ThermalState,x:number,y:number){
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>THERMAL_PLATE.length||y<0||y>THERMAL_PLATE.width)throw new RangeError('Point outside the plate');
 let temperature:number=THERMAL_PLATE.mean,gx=0,gy=0,laplacian=0,dt=0;
 for(const q of state.modes){
  const cx=Math.cos(q.kx*x),cy=Math.cos(q.ky*y),sx=Math.sin(q.kx*x),sy=Math.sin(q.ky*y);
  const value=q.amplitude*cx*cy;temperature+=value;
  gx-=q.amplitude*q.kx*sx*cy;gy-=q.amplitude*q.ky*cx*sy;
  laplacian-=(q.kx*q.kx+q.ky*q.ky)*value;dt-=q.rate*value;
 }
 return {temperature,gradient:[gx,gy] as const,flux:[-state.conductivity*gx,-state.conductivity*gy] as const,laplacian,dt};
}
