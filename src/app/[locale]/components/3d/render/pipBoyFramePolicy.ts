/** Demand rendering is only for explicitly static reduced-motion Pip-Boy.
 * Keep boot/resource acquisition, rain transitions and reference CRT modes
 * continuously rendered. This changes scheduling, never scene composition. */
export type PipBoyFramePolicy={requested:boolean;reducedMotion:boolean;isRaining:boolean;rainIntensity:number;ready:boolean;referenceCrt:boolean};
export function pipBoyFrameLoop(p:PipBoyFramePolicy):'always'|'demand'{return p.requested&&p.reducedMotion&&!p.isRaining&&p.rainIntensity===0&&p.ready&&!p.referenceCrt?'demand':'always';}
export function pipBoyDemandRequested(search:string){return new URLSearchParams(search).get('renderMode')==='demand';}
export function pipBoyReferenceCRT(search:string){const pass=new URLSearchParams(search).get('crtPass');return pass==='continuous'||pass==='drei';}
/** Actual readiness attributes, not timeout guesses. Undefined loading status
 * on the direct fallback is intentional: it has no separate cloud atlas. */
export function pipBoyStaticReady(d:Record<string,string|undefined>){return d.screenReady==='true'&&d.mojaveReady==='true'&&(d.mojaveMode==='direct'||(d.mojaveMode==='cached-3d'&&['volume','fallback-original','off'].includes(d.mojaveClouds??'')));}
