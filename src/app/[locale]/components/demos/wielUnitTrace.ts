import type {QueueEvent,QueueSnapshot} from './wielFifo';

/** Educational unit bookkeeping for the existing fictional aggregate FIFO
 * snapshots. Units inside an order are fungible: ordinals are a deterministic
 * display convention, not exchange-observed identities. Fill the lowest
 * remaining ordinal; cancel the highest remaining ordinal of that order.
 * Never inspects future snapshots when a prefix is requested. */
export const MAX_VISUAL_UNITS=512;
const MAX_VISUAL_STEP=256;
export type UnitFate='resting'|'filled'|'cancelled';
export type UnitRecord={
 unitId:string;orderId:string;ordinal:number;arrivalStep:number;
 state:UnitFate;fateStep:number|null;
};
export type UnitTraceStep={
 step:number;units:UnitRecord[];resting:UnitRecord[];
 filledThisStep:UnitRecord[];cancelledThisStep:UnitRecord[];addedThisStep:UnitRecord[];
};
export type UnitPathState={
 step:number;state:UnitFate|'notBorn';queuePosition:number|null;transition:boolean;
 terminal:boolean;queuePositionChanged:boolean;
};
export type UnitPath=UnitRecord&{states:UnitPathState[]};
export type QueueLifecycle={
 columns:{step:number;event:QueueEvent|null}[];
 units:UnitPath[];latest:UnitTraceStep;
};
function fail():never{throw Error('Inconsistent synthetic queue snapshot');}
const whole=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const copy=(u:UnitRecord):UnitRecord=>({...u});

function buildPrefix(timeline:readonly QueueSnapshot[],step:number):UnitTraceStep[]{
 if(!Number.isInteger(step)||step<0||step>MAX_VISUAL_STEP||step>=timeline.length)throw new RangeError('Invalid visual queue step');
 const units:UnitRecord[]=[];const orders=new Map<string,UnitRecord[]>();
 const out:UnitTraceStep[]=[];
 function add(id:string,quantity:number,arrivalStep:number){
  if(!/^[A-Za-z0-9_-]{1,32}$/.test(id)||orders.has(id)||!whole(quantity)||quantity<1||units.length+quantity>MAX_VISUAL_UNITS)fail();
  const batch=Array.from({length:quantity},(_,j):UnitRecord=>({unitId:id+':'+String(j+1).padStart(2,'0'),orderId:id,ordinal:j+1,arrivalStep,state:'resting',fateStep:null}));
  orders.set(id,batch);units.push(...batch);
  return batch;
 }
 function verify(s:QueueSnapshot){
  if(s.orders.length!==orders.size||s.totalSubmitted!==units.length)fail();
  const keys=[...orders.keys()];
  for(let j=0;j<keys.length;j++){
   const o=s.orders[j],batch=orders.get(keys[j])!;
   if(o.id!==keys[j]||o.original!==batch.length||
     o.remaining!==batch.filter(u=>u.state==='resting').length||
     o.filled!==batch.filter(u=>u.state==='filled').length||
     o.cancelled!==batch.filter(u=>u.state==='cancelled').length)fail();
  }
  const remaining=units.filter(u=>u.state==='resting').length;
  const filled=units.filter(u=>u.state==='filled').length;
  const cancelled=units.length-remaining-filled;
  if(s.totalResting!==remaining||s.totalFilled!==filled||s.totalCancelled!==cancelled||
    s.totalOpposing!==s.totalFilled+s.totalUnallocated)fail();
 }
 function capture(s:QueueSnapshot,filled:UnitRecord[],cancelled:UnitRecord[],added:UnitRecord[]){
  verify(s);
  out.push({step:s.step,units:units.map(copy),resting:units.filter(u=>u.state==='resting').map(copy),
    filledThisStep:filled.map(copy),cancelledThisStep:cancelled.map(copy),addedThisStep:added.map(copy)});
 }

 const first=timeline[0];
 if(first.step!==0||first.event!==null||first.executions.length!==0||first.totalOpposing!==0||first.eventUnallocated!==0||first.totalUnallocated!==0)fail();
 for(let j=0;j<first.orders.length;j++){
  const o=first.orders[j];
  if(o.remaining!==o.original||o.filled!==0||o.cancelled!==0||o.arrival!==j-first.orders.length)fail();
  add(o.id,o.original,0);
 }
 capture(first,[],[],units);
 for(let i=1;i<=step;i++){
  const previous=timeline[i-1],s=timeline[i],e=s.event;
  if(s.step!==i||!e)fail();
  // Keep aggregate order records immutable across transitions; only quantities
  // and a permitted append can change. Current snapshot is authoritative.
  for(let j=0;j<previous.orders.length;j++){
   const a=previous.orders[j],b=s.orders[j];
   if(!b||a.id!==b.id||a.original!==b.original||a.arrival!==b.arrival)fail();
  }
  const filled:UnitRecord[]=[],cancelled:UnitRecord[]=[],added:UnitRecord[]=[];
  let left=0;
  switch(e.kind){
   case 'add':{
    added.push(...add(e.id,e.quantity,i));
    const newOrder=s.orders[s.orders.length-1];
    if(!newOrder||newOrder.arrival!==i-1||s.orders.length!==previous.orders.length+1)fail();
    break;
   }
   case 'cancel':{
    const batch=orders.get(e.id);
    if(!batch||!whole(e.quantity)||e.quantity<1)fail();
    const available=batch!.filter(u=>u.state==='resting');
    if(e.quantity>available.length)fail();
    // Cancel tail ordinals. This does not change relative FIFO priority.
    cancelled.push(...available.slice(-e.quantity));
    for(const u of cancelled){u.state='cancelled';u.fateStep=i;}
    break;
   }
   case 'opposing':{
    if(!whole(e.quantity)||e.quantity<1)fail();
    const standing=units.filter(u=>u.state==='resting');
    filled.push(...standing.slice(0,e.quantity));left=e.quantity-filled.length;
    for(const u of filled){u.state='filled';u.fateStep=i;}
    break;
   }
   case 'observation':
    if(typeof e.touch!=='boolean')fail();
    break;
   default:fail();
  }
  if(e.kind!=='add'&&s.orders.length!==previous.orders.length)fail();
  // Validate aggregate executions (which order, quantity AND ordering).
  const match:{id:string;quantity:number}[]=[];
  for(const u of filled){
   const last=match[match.length-1];
   if(last?.id===u.orderId)last.quantity++;
   else match.push({id:u.orderId,quantity:1});
  }
  if(match.length!==s.executions.length||match.some((m,j)=>m.id!==s.executions[j].id||m.quantity!==s.executions[j].quantity))fail();
  if(s.eventUnallocated!==left||s.totalUnallocated!==previous.totalUnallocated+left||
    s.totalOpposing!==previous.totalOpposing+(e.kind==='opposing'?e.quantity:0))fail();
  capture(s,filled,cancelled,added);
 }
 return out;
}

/** Selected snapshot only; hidden mode returns nothing before accessing data. */
export function unitTraceAt(timeline:readonly QueueSnapshot[],step:number,reveal=true):UnitTraceStep|null{
 if(!reveal)return null;
 return buildPrefix(timeline,step)[step]!;
}
/** Complete per-unit selected prefix, including notBorn for later arrivals
 * within the selected prefix. Queue positions are zero-based and nullable.
 * No unit row or fate from beyond selected step can be present. */
export function queueLifecycle(timeline:readonly QueueSnapshot[],step:number,reveal=true):QueueLifecycle|null{
 if(!reveal)return null;
 const prefix=buildPrefix(timeline,step),latest=prefix[step]!;
 const byStep=prefix.map(p=>({
  units:new Map(p.units.map(u=>[u.unitId,u])),
  positions:new Map(p.resting.map((u,j)=>[u.unitId,j]))
 }));
 const units=latest.units.map((u):UnitPath=>{
  let lastPosition:number|null=null;
  const states=byStep.map((m,j):UnitPathState=>{
   const item=m.units.get(u.unitId);
   const state=item?.state??'notBorn';
   const queuePosition=m.positions.get(u.unitId)??null;
   const terminal=state==='filled'||state==='cancelled';
   const transition=j===u.arrivalStep||(terminal&&item?.fateStep===j);
   const queuePositionChanged=lastPosition!==null&&queuePosition!==null&&lastPosition!==queuePosition;
   lastPosition=queuePosition;
   return {step:j,state,queuePosition,terminal,transition,queuePositionChanged};
  });
  return {...u,states};
 });
 return {columns:prefix.map((p,j)=>({step:p.step,event:timeline[j].event?{...timeline[j].event!}:null})),units,latest};
}
