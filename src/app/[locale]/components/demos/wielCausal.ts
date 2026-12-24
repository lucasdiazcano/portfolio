/** Educational deterministic information-time audit. No actual quotes, accounts, money or orders. */
export const changes = [3,-2,4,2,-5,1,3,-4,2,1,-3,5,-2,4,2,-1,3,-5,2,-3,5,1,-4,-2,3,4,-1,-4,2,3,-5,1,4,-3,2,-1,3,-4,2,1] as const;
export const series: readonly number[] = Object.freeze([100,...changes.reduce<number[]>((a,v)=>{a.push((a.at(-1)??100)+v);return a},[])]);
export const minFork=4, maxFork=series.length-5;
export type Reading = { index:number; value:number; available:boolean };
export type Decision = { position:0|1; reads:readonly Reading[]; accepted:boolean };

function validValue(x:number){return Number.isSafeInteger(x)&&x>0&&x<=100000}
function validate(values:readonly number[],t:number) {
  if(!Number.isInteger(t)||t<1||t>=values.length-1||values.length>256||values.some(x=>!validValue(x)))throw new RangeError('invalid synthetic series or decision epoch');
}
export function snapshotAt(values:readonly number[],t:number){
  if(!Number.isInteger(t)||t<1||t>=values.length||t>=256)throw new RangeError('invalid decision epoch');
  // No future values can be read, or even validated, through this snapshot.
  const prefix=values.slice(0,t+1);
  if(prefix.some(x=>!validValue(x)))throw new RangeError('invalid available value');
  const reads:Reading[]=[];
  return {reads,read(i:number){if(i<0||i>t||!Number.isInteger(i))throw new RangeError('future reading blocked');const value=prefix[i];reads.push({index:i,value,available:true});return value;}};
}
function admissible(reads:readonly Reading[],t:number){return reads.every(r=>r.available&&r.index<=t)}

/** Actual access guard: the rule receives only a prefix, reads future index throw. */
export function causalDecision(values:readonly number[],t:number):Decision{
  const {reads,read}=snapshotAt(values,t);
  const position=read(t)>read(t-1)?1:0;
  return {position,reads,accepted:admissible(reads,t)};
}

/** Explicit counterexample, evaluated only as an invalid oracle in the toy lab. */
export function leakedDecision(values:readonly number[],t:number):Decision{
  validate(values,t);
  const snapshot=snapshotAt(values,t);const now=snapshot.read(t);
  let blocked=false;try{snapshot.read(t+1)}catch(e){if(!(e instanceof RangeError))throw e;blocked=true}
  if(!blocked)throw new Error('future guard failed');
  // This branch is only a labelled counterexample outside the executable gate.
  const next=values[t+1],reads=[...snapshot.reads,{index:t+1,value:next,available:false}];
  return {position:next>now?1:0,reads,accepted:admissible(reads,t)};
}
export function counterfactual(values:readonly number[],t:number):readonly number[]{
  validate(values,t);
  const alt=values.slice(0,t+1);
  for(let i=t+1;i<values.length;i++){const prev=alt.at(-1)!;alt.push(prev-(values[i]-values[i-1]));}
  if(alt.some(x=>x<=0||!Number.isSafeInteger(x)||x>100000))throw new RangeError('synthetic alternative outside bounds');
  return alt;
}
/** Fixed one-unit mathematical score. No capital, fees, returns, trade or fill model. */
export function auditScenario(values:readonly number[],t:number){
  const causal=causalDecision(values,t),leaked=leakedDecision(values,t),delta=values[t+1]-values[t];
  return {causal,leaked,delta,causalScore:causal.position?delta:0,leakedScore:leaked.position?delta:0};
}
export function forkAudit(t:number){
  if(t<minFork||t>maxFork||!Number.isInteger(t))throw new RangeError('invalid fork');
  const a=series,b=counterfactual(a,t);
  const A=auditScenario(a,t),B=auditScenario(b,t);
  return {a,b,A,B,t,sharedPrefix:a.slice(0,t+1),invariant:A.causal.position===B.causal.position,leakFlips:A.leaked.position!==B.leaked.position};
}
