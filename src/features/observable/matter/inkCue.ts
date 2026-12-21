import { MATTER_DURATION, smoothMatter } from './cycle';

const HOLD_START=6.7;
const HOLD=4.8;
export const MATTER_WITH_INK_DURATION=MATTER_DURATION+HOLD;
const cue=(t:number,a:number,b:number)=>smoothMatter((t-a)/(b-a));

export function inkCue(seconds:number){
  const t=Number.isFinite(seconds)?((seconds%MATTER_WITH_INK_DURATION)+MATTER_WITH_INK_DURATION)%MATTER_WITH_INK_DURATION:0;
  const oldTime=t-Math.min(HOLD,Math.max(0,t-HOLD_START));
  const paint=cue(t,5.55,7.15)*(1-cue(t,10.65,12.75));
  const grains=1-cue(t,5.8,7.2);
  return {
    oldTime,
    inkTime:Math.max(0,t-5.55),
    paint,
    // Continue into the existing nebula at the end of the inserted beat.
    // Its center remains distinct from the adjacent ink emulsion.
    grains,
    gas:(1-cue(t,5.55,6.7))+cue(t,11.05,12.55),
  };
}
