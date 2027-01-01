/** Monotonic content/resource revisions; no React state or allocation per idle frame. */
export class CrtInvalidation {
  private requested=1;
  private painted=0;
  private active=0;
  private readonly wake:()=>void;
  constructor(wake:()=>void=()=>{}){this.wake=wake;}
  readonly mark=()=>{this.requested++;this.wake();};
  readonly beginAnimation=()=>{
    this.active++;
    this.mark();
    let released=false;
    return ()=>{
      if(released)return;
      released=true;
      this.active--;
      // The final mutation must be painted even if GSAP finishes between frames.
      this.mark();
    };
  };
  /** Snapshot before rendering; a newer mutation must never be acknowledged by
   * this draw. Continuous reference paths still record successful revisions. */
  snapshot(continuous=false):number|null{
    return continuous||this.active>0||this.requested!==this.painted?this.requested:null;
  }
  didPaint(revision:number){
    if(revision>this.painted&&revision<=this.requested)this.painted=revision;
    // An active tween may mutate again between frames; static content stops.
    if(this.active>0||this.requested!==this.painted)this.wake();
  }
}
