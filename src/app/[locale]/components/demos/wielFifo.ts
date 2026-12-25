// Fictional one-level, one-side FIFO witness. Not a broker/exchange simulator.
export type QueueOrder={id:string;original:number;remaining:number;filled:number;cancelled:number;arrival:number};
export type QueueEvent=
 |{kind:'add';id:string;quantity:number}
 |{kind:'cancel';id:string;quantity:number}
 |{kind:'opposing';quantity:number}
 |{kind:'observation';touch:boolean};
export type Execution={id:string;quantity:number};
export type QueueSnapshot={
 step:number;event:QueueEvent|null;orders:QueueOrder[];executions:Execution[];
 ahead:number|null;behind:number|null;targetFilled:number;targetResting:number;targetCancelled:number;
 targetOriginal:number;naiveFilled:number;naiveTouched:boolean;
 totalSubmitted:number;totalResting:number;totalFilled:number;totalCancelled:number;
 totalOpposing:number;totalUnallocated:number;eventUnallocated:number;
}
const sum=(a:number[])=>a.reduce((x,y)=>x+y,0);
const quantity=(n:number)=>{if(!Number.isSafeInteger(n)||n<=0||n>10000)throw new RangeError('Invalid synthetic quantity');return n};
const checkId=(id:string)=>{if(typeof id!=='string'||! /^[A-Za-z0-9_-]{1,32}$/.test(id))throw new RangeError('Invalid synthetic ID');return id};
export function replayFifo(initial:readonly {id:string;quantity:number}[], events:readonly QueueEvent[], targetId:string):QueueSnapshot[]{
 checkId(targetId);
 if(initial.length+events.length>10000)throw new RangeError('Fixture too large');
 const orders:QueueOrder[]=[]; const ids=new Set<string>();
 let totalOpposing=0,totalUnallocated=0,naiveTouched=false;
 function add(id:string,q:number,arrival:number){
  checkId(id);quantity(q);
  if(ids.has(id))throw new RangeError('Order ID already used');
  ids.add(id);orders.push({id,original:q,remaining:q,filled:0,cancelled:0,arrival});
 }
 initial.forEach((o,j)=>add(o.id,o.quantity,j-initial.length));
 const target=orders.find(o=>o.id===targetId);
 if(!target)throw new RangeError('Target must exist in initial queue');
 function snapshot(step:number,event:QueueEvent|null,exec:Execution[],unallocated:number):QueueSnapshot{
  const totalSubmitted=sum(orders.map(o=>o.original)),totalResting=sum(orders.map(o=>o.remaining)),totalFilled=sum(orders.map(o=>o.filled)),totalCancelled=sum(orders.map(o=>o.cancelled));
  if(totalSubmitted!==totalResting+totalFilled+totalCancelled||totalOpposing!==totalFilled+totalUnallocated)throw new Error('Conservation failed');
  for(const o of orders)if(o.original!==o.remaining+o.filled+o.cancelled||Math.min(o.remaining,o.filled,o.cancelled)<0)throw new Error('Per-order conservation failed');
  const ahead=target!.remaining?sum(orders.filter(o=>o.arrival<target!.arrival).map(o=>o.remaining)):null;
  const behind=target!.remaining?sum(orders.filter(o=>o.arrival>target!.arrival).map(o=>o.remaining)):null;
  return {step,event:event?{...event}:null,orders:orders.map(o=>({...o})),executions:exec.map(o=>({...o})),ahead,behind,targetFilled:target!.filled,targetResting:target!.remaining,targetCancelled:target!.cancelled,targetOriginal:target!.original,naiveFilled:naiveTouched?target!.original:0,naiveTouched,totalSubmitted,totalResting,totalFilled,totalCancelled,totalOpposing,totalUnallocated,eventUnallocated:unallocated}
 }
 const out=[snapshot(0,null,[],0)];
 for(let i=0;i<events.length;i++){
  const e=events[i];const executed:Execution[]=[];let left=0;
  switch(e.kind){
   case 'add': add(e.id,e.quantity,i);break;
   case 'cancel':{
    checkId(e.id);const q=quantity(e.quantity),o=orders.find(o=>o.id===e.id);
    if(!o||q>o.remaining)throw new RangeError('Cannot cancel unavailable quantity');
    o.remaining-=q;o.cancelled+=q;break;
   }
   case 'opposing':
    left=quantity(e.quantity);totalOpposing+=left;
    for(const o of orders){
     const q=Math.min(o.remaining,left);
     if(q>0){o.remaining-=q;o.filled+=q;left-=q;executed.push({id:o.id,quantity:q})}
     if(!left)break;
    }
    totalUnallocated+=left;break;
   case 'observation':
    if(typeof e.touch!=='boolean')throw new RangeError('Invalid touch observation');
    // Observation is abstract and external to this modeled queue, never a match event.
    // Deliberately wrong baseline assumes original target filled on first touch.
    naiveTouched=naiveTouched||e.touch;break;
   default:throw new RangeError('Unknown event');
  }
  out.push(snapshot(i+1,e,executed,left));
 }
 return out;
}
export const syntheticQueueInitial=[{id:'A',quantity:8},{id:'B',quantity:7},{id:'Y',quantity:10},{id:'C',quantity:6}] as const;
export const syntheticQueueEvents:readonly QueueEvent[]=[
 {kind:'observation',touch:true},
 {kind:'opposing',quantity:6},
 {kind:'cancel',id:'B',quantity:4},
 {kind:'add',id:'D',quantity:4},
 {kind:'opposing',quantity:7},
 {kind:'cancel',id:'Y',quantity:1},
 {kind:'opposing',quantity:4},
 {kind:'opposing',quantity:10},
 {kind:'opposing',quantity:10}
];
export const syntheticQueueTimeline=()=>replayFifo(syntheticQueueInitial,syntheticQueueEvents,'Y');

export const contrastInitial=[{id:'A',quantity:4},{id:'Y',quantity:3},{id:'B',quantity:4}] as const;
export function syntheticQueueContrast(){
 const branch=(id:'A'|'B')=>replayFifo(contrastInitial,[
  {kind:'observation',touch:true},{kind:'cancel',id,quantity:4},{kind:'opposing',quantity:4}
 ],'Y');
 return {aheadCancelled:branch('A'),behindCancelled:branch('B')};
}


