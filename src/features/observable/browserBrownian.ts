import { createExperiment, STEP_SECONDS, ENSEMBLE_SIZE, type Point, type Snapshot } from './brownianTrap';
export const BROWNIAN_FILM_FRAMES=1440;
export const BROWNIAN_FILM_FPS=24;
export const BROWNIAN_FILM_TEMPERATURES=[15,25,35] as const;
export const BROWNIAN_FILM_STIFFNESS=.08;
const STRIDE=8;
export type BrownianFilmCondition=0|1|2;
export type BrownianFilmMotion='free'|'trap';
export type BrownianFilmCache=ReturnType<typeof buildBrownianFilm>;
function checkedFrame(i:number){
 if(!Number.isSafeInteger(i)||i<0||i>=BROWNIAN_FILM_FRAMES)throw new RangeError('Invalid film frame');
 return i*STRIDE;
}
function checkedCondition(c:BrownianFilmCondition){
 if(c!==0&&c!==1&&c!==2)throw new RangeError('Invalid Brownian film condition');
 return c;
}
export function brownianFilmSeed(variation:number){
 if(!Number.isFinite(variation)||variation<0||variation>1)throw new RangeError('Invalid film variation');
 return 4711+Math.round(variation*65535);
}
/** Each frame is one actual 120 Hz transition; 24 fps playback shows 5× slow motion.
 * Conditions deliberately share seeded normal innovations for a paired comparison;
 * within each condition, distinct particle innovations model independent draws. */
export function buildBrownianFilm(variation:number,n=ENSEMBLE_SIZE){
 const seed=brownianFilmSeed(variation);
 const runs=BROWNIAN_FILM_TEMPERATURES.map(temperatureC=>createExperiment({temperatureC,stiffnessPnPerUm:BROWNIAN_FILM_STIFFNESS},seed,n));
 const data=[new Float64Array(STRIDE*BROWNIAN_FILM_FRAMES),new Float64Array(STRIDE*BROWNIAN_FILM_FRAMES),new Float64Array(STRIDE*BROWNIAN_FILM_FRAMES)] as const;
 for(const c of [0,1,2] as const){
  const run=runs[c],v=data[c];
  for(let i=0;i<BROWNIAN_FILM_FRAMES;i++){
   const s=i===0?run.snapshot():run.step(),j=i*STRIDE;
   v[j]=s.free[0];v[j+1]=s.free[1];v[j+2]=s.trap[0];v[j+3]=s.trap[1];
   v[j+4]=s.freeRms;v[j+5]=s.trapRms;v[j+6]=s.expectedFree;v[j+7]=s.expectedTrap;
  }
 }
 return {
  seed,ensembleSize:n,frameCount:BROWNIAN_FILM_FRAMES,physicalStepSeconds:STEP_SECONDS,playbackFps:BROWNIAN_FILM_FPS,bytes:data.reduce((sum,v)=>sum+v.byteLength,0),
  conditions:BROWNIAN_FILM_TEMPERATURES.map((temperatureC,c)=>({temperatureC,stiffnessPnPerUm:BROWNIAN_FILM_STIFFNESS,D:runs[c].coefficients.D,variance:runs[c].coefficients.variance,tau:runs[c].coefficients.tau})),
  at(c:BrownianFilmCondition,i:number):Snapshot{
   const v=data[checkedCondition(c)],j=checkedFrame(i);
   return {seconds:i*STEP_SECONDS,free:[v[j],v[j+1]],trap:[v[j+2],v[j+3]],freeRms:v[j+4],trapRms:v[j+5],expectedFree:v[j+6],expectedTrap:v[j+7]};
  },
  point(c:BrownianFilmCondition,motion:BrownianFilmMotion,i:number):Point{
   const v=data[checkedCondition(c)],j=checkedFrame(i)+(motion==='trap'?2:motion==='free'?0:(()=>{throw new RangeError('Invalid film motion')})());
   return [v[j],v[j+1]];
  },
  trace(c:BrownianFilmCondition,motion:BrownianFilmMotion,i:number,count=240,stride=1):Point[]{
   checkedFrame(i);
   if(!Number.isSafeInteger(count)||count<1||count>BROWNIAN_FILM_FRAMES||!Number.isSafeInteger(stride)||stride<1||stride>BROWNIAN_FILM_FRAMES)throw new RangeError('Invalid film trail');
   const v=data[checkedCondition(c)],k=motion==='free'?0:motion==='trap'?2:-1;
   if(k<0)throw new RangeError('Invalid film motion');
   const out:Point[]=[];
   for(let f=i-Math.min(Math.floor(i/stride),count-1)*stride;f<=i;f+=stride){const j=f*STRIDE+k;out.push([v[j],v[j+1]])}
   return out;
  }
 };
}
const byOwner=new WeakMap<object,{variation:number;cache:BrownianFilmCache}>();
export function brownianFilmFor(owner:object,variation:number):BrownianFilmCache{
 const present=byOwner.get(owner);
 if(present&&present.variation===variation)return present.cache;
 const cache=buildBrownianFilm(variation);
 byOwner.set(owner,{variation,cache});
 return cache;
}
