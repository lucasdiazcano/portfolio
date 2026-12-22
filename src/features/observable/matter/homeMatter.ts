import { smoothMatter } from './cycle';

export type InkLook = {
  roseLow: string; roseHigh: string; roseScale: number;
  cyanLow: string; cyanHigh: string; cyanScale: number;
  lean: number; lift: number;
};

// Pairs are ordered to take the warm/cool split through highly contrasting
// complements and quieter accents. They are colour stops, not separate clouds.
export const INK_LOOKS: readonly InkLook[] = [
  {roseLow:'#8c1d50',roseHigh:'#ff99bb',roseScale:1,cyanLow:'#073a82',cyanHigh:'#61d9ff',cyanScale:1,lean:0,lift:0},
  {roseLow:'#431194',roseHigh:'#c58cff',roseScale:1.08,cyanLow:'#77360f',cyanHigh:'#ffc874',cyanScale:.90,lean:-.12,lift:.04},
  {roseLow:'#8f2817',roseHigh:'#ffad83',roseScale:.94,cyanLow:'#10237f',cyanHigh:'#8bb7ff',cyanScale:1.20,lean:.13,lift:-.09},
  {roseLow:'#2631a4',roseHigh:'#a5b5ff',roseScale:1.06,cyanLow:'#7d1643',cyanHigh:'#ffa4d1',cyanScale:.92,lean:-.16,lift:.09},
  {roseLow:'#5b1a79',roseHigh:'#f5b5fb',roseScale:.88,cyanLow:'#045658',cyanHigh:'#60f2d4',cyanScale:1.22,lean:.15,lift:.07},
  {roseLow:'#94233c',roseHigh:'#ff897d',roseScale:1.17,cyanLow:'#123b7b',cyanHigh:'#a3f0fe',cyanScale:.87,lean:-.10,lift:-.05},
  {roseLow:'#5c3815',roseHigh:'#ffdf92',roseScale:1.10,cyanLow:'#251583',cyanHigh:'#aa80ff',cyanScale:1.16,lean:.08,lift:.10},
  {roseLow:'#812063',roseHigh:'#f689e1',roseScale:.94,cyanLow:'#0c4d72',cyanHigh:'#76ebef',cyanScale:1.04,lean:-.06,lift:-.09},
  {roseLow:'#662817',roseHigh:'#f4b89f',roseScale:1.10,cyanLow:'#164034',cyanHigh:'#83e9c7',cyanScale:.94,lean:.14,lift:.05},
  {roseLow:'#512486',roseHigh:'#d2acff',roseScale:.95,cyanLow:'#8f214e',cyanHigh:'#ff86bf',cyanScale:1.11,lean:-.08,lift:-.02},
];
// The retired ink cue contract still uses this period.
export const HOME_MATTER_DURATION = 56;
export const HERO_LOOP_SECONDS = 22;
export const HERO_HANDOFF_START = 20.8;
export const HERO_HANDOFF_SWAP = 21.4;
export const HERO_HANDOFF_END = HERO_LOOP_SECONDS;
export type HeroStates = {cloud:number;liquid:number;crystal:number;granular:number};
export type HeroState = "cloud"|"condensing"|"liquid"|"crystallizing"|"crystal"|"sublimating"|"granular";
export const INK_LOOK_SECONDS = 2.45;
const ease = (x: number, a: number, b: number) => smoothMatter((x - a) / (b - a));
export function homeMatterAt(seconds: number) {
  const t=Number.isFinite(seconds)?((seconds%HOME_MATTER_DURATION)+HOME_MATTER_DURATION)%HOME_MATTER_DURATION:0;
  const local=Number.isFinite(seconds)?seconds%HERO_LOOP_SECONDS:0;
  const heroTime=local<0?local+HERO_LOOP_SECONDS:local;
  let state:HeroState='cloud';
  let states:HeroStates={cloud:1,liquid:0,crystal:0,granular:0};
  if(heroTime>=1.8&&heroTime<4.6){
    const f=ease(heroTime,1.8,4.6);
    state='condensing';states={cloud:1-f,liquid:f,crystal:0,granular:0};
  }else if(heroTime>=4.6&&heroTime<7.4){
    state='liquid';states={cloud:0,liquid:1,crystal:0,granular:0};
  }else if(heroTime>=7.4&&heroTime<10.6){
    const f=ease(heroTime,7.4,10.6);
    state='crystallizing';states={cloud:0,liquid:1-f,crystal:f,granular:0};
  }else if(heroTime>=10.6&&heroTime<13.8){
    state='crystal';states={cloud:0,liquid:0,crystal:1,granular:0};
  }else if(heroTime>=13.8&&heroTime<16.2){
    const f=ease(heroTime,13.8,16.2);
    state='sublimating';states={cloud:f,liquid:0,crystal:1-f,granular:0};
  }else if(heroTime>=16.2&&heroTime<17.8){
    // Smoothly condense vapor/dust into collective granular clusters (no hard cut).
    const f=ease(heroTime,16.2,17.8);
    state='granular';states={cloud:1-f,liquid:0,crystal:0,granular:f};
  }else if(heroTime>=17.8&&heroTime<19.4){
    state='granular';states={cloud:0,liquid:0,crystal:0,granular:1};
  }else if(heroTime>=19.4&&heroTime<HERO_HANDOFF_START){
    // Smoothly disperse granular clusters back into luminous cloud before handoff.
    const f=ease(heroTime,19.4,HERO_HANDOFF_START);
    state='cloud';states={cloud:f,liquid:0,crystal:0,granular:1-f};
  }
  const phase=1-states.cloud;
  const sublimation=state==='sublimating'?4*states.cloud*states.crystal:0;
  // Compatibility witnesses for the retired layered design. The new renderer
  // consumes the hero cue only; no periodic ink/splash weights reach WebGL.
  const returnInk=t>=40;
  const intent=returnInk?0:Math.min(9,Math.floor(t/INK_LOOK_SECONDS));
  const blend=intent<9&&!returnInk?ease(t-intent*INK_LOOK_SECONDS,1.42,INK_LOOK_SECONDS):0;
  const veil=ease(t,24.15,26.2)*(1-ease(t,40,41.92));
  const splashMix=ease(t,32.75,33.6);
  return {t,heroTime,phase,state,states,sublimation,intent,blend,veil,diffusion:veil*(1-splashMix),
    splash:veil*splashMix,ink:1-veil,inkTime:returnInk?Math.max(0,t-(HOME_MATTER_DURATION-.8)):t+.8,
    veilTime:Math.max(0,t-24.15),splashTime:Math.max(0,t-32.75)};
}
