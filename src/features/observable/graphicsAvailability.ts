/** Runtime capability is session-local, not the user's persisted graphics preference.
 * The one global SpatialRuntime reports actual context lifecycle to every control. */
export type GraphicsAvailability = 'idle' | 'starting' | 'available' | 'recovering' | 'unavailable';
let status:GraphicsAvailability='idle';
const observers=new Set<()=>void>();
export function readGraphicsAvailability(){return status;}
export function serverGraphicsAvailability():GraphicsAvailability{return 'idle';}
export function subscribeGraphicsAvailability(notify:()=>void){observers.add(notify);return()=>{observers.delete(notify);};}
export function reportGraphicsAvailability(next:GraphicsAvailability){
 if(status===next)return;
 status=next;
 observers.forEach(notify=>notify());
}
