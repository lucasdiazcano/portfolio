/** Own async asset results before scheduling UI state, and release them only
 * after a mutually exclusive newer result commits or the route departs.
 * A commit of an older pending result must never dispose a newer queued one. */
export class AvatarResourceOwner<T extends object>{
 private sequence=0;
 private readonly resources=new Map<T,number>();
 constructor(private readonly release:(resource:T)=>void){}
 register(resource:T){
  if(this.resources.has(resource))throw new Error('Resource already owned');
  this.resources.set(resource,++this.sequence);
 }
 commit(resource:T){
  const id=this.resources.get(resource);
  if(id===undefined)throw new Error('Cannot commit unowned avatar resource');
  for(const [other,sequence] of this.resources)if(sequence<id){this.resources.delete(other);this.release(other);}
 }
 disposeAll(){
  for(const resource of this.resources.keys()){this.resources.delete(resource);this.release(resource);}
 }
}

/** An optional local badge must never reject the whole City scene. The lease
 * owns even a texture that arrives after its fallback component unmounts. */
export class OptionalAvatarResource<T extends {dispose():void}>{
 private active=true;
 private resource:T|null=null;
 get isActive(){return this.active;}
 async load(loader:()=>Promise<T>):Promise<T|null>{
  try{
   const resource=await loader();
   if(!this.active){resource.dispose();return null;}
   this.resource=resource;return resource;
  }catch{return null;}
 }
 dispose(){
  this.active=false;
  const resource=this.resource;this.resource=null;resource?.dispose();
 }
}
