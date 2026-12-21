export const MATTER_DURATION=15.8;
export const smoothMatter=(v:number)=>{
  const x=Math.min(1,Math.max(0,v));
  return Math.min(1,Math.max(0,x*x*x*(10-15*x+6*x*x)));
};
const cue=(t:number,a:number,b:number)=>smoothMatter((t-a)/(b-a));
export function matterAt(seconds:number){
  const t=Number.isFinite(seconds)?((seconds%MATTER_DURATION)+MATTER_DURATION)%MATTER_DURATION:0;
  return {
    t,
    film:1-cue(t,3.25,4.2)+cue(t,14.1,15.8),
    tear:cue(t,2.22,4.05)*(1-cue(t,13.94,15.65)),
    drops:cue(t,2.64,4.2)*(1-cue(t,7.0,9.55)),
    granulize:cue(t,5.4,8.57),
    cloud:cue(t,5.65,9.05)*(1-cue(t,13.1,15.47)),
    charge:cue(t,10.03,12.04)*(1-cue(t,12.4,14.4)),
  };
}
export function seededMatter(seed:number){
  return ()=>{
    seed=(seed+0x6d2b79f5)|0;
    let n=Math.imul(seed^(seed>>>15),seed|1);
    n^=n+Math.imul(n^(n>>>7),n|61);
    return ((n^(n>>>14))>>>0)/4294967296;
  };
}
