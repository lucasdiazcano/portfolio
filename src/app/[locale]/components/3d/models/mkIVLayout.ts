/** Original illustrative Mk IV-inspired dimensions. X along wrist, +Z front, +Y up. */
export type V3=readonly [number,number,number];
export type CuffSection={x:number;innerY:number;innerZ:number;outerY:number;outerZ:number};
export type RectLoftSection={z:number;cx:number;cy:number;halfW:number;halfH:number;radius:number};
export type MkIVControlId='tab'|'item'|'inspect';
export type MkIVControl={id:MkIVControlId;anchor:V3;axis:V3;frontAnchor:V3;frontNormal:V3;radius:number;length:number;carrierHalf:V3};
export const MKIV_LAYOUT={
 scale:1.5,screen:{center:[-.62,.12,.625] as V3,width:3.30,height:2.24,radius:.15,viewHeight:4.18,resolution:[1024,696] as const},
 cuff:{centerY:-.015,centerZ:-.87,segments:96,sections:[
 {x:-2.17,innerY:1.035,innerZ:.820,outerY:1.36,outerZ:1.13},{x:-2.09,innerY:1.015,innerZ:.805,outerY:1.39,outerZ:1.16},{x:-1.93,innerY:1.010,innerZ:.801,outerY:1.39,outerZ:1.16},{x:-1.83,innerY:1.004,innerZ:.797,outerY:1.33,outerZ:1.10},{x:-.70,innerY:.970,innerZ:.786,outerY:1.33,outerZ:1.10},{x:.72,innerY:.929,innerZ:.769,outerY:1.27,outerZ:1.06},{x:1.82,innerY:.888,innerZ:.746,outerY:1.23,outerZ:1.03},{x:1.93,innerY:.883,innerZ:.741,outerY:1.28,outerZ:1.08},{x:2.08,innerY:.881,innerZ:.740,outerY:1.28,outerZ:1.08},{x:2.16,innerY:.900,innerZ:.755,outerY:1.25,outerZ:1.05}] as readonly CuffSection[]},
 chassis:[{z:.04,cx:-.03,cy:-.02,halfW:2.32,halfH:1.40,radius:.34},{z:.18,cx:-.03,cy:-.02,halfW:2.48,halfH:1.50,radius:.36},{z:.35,cx:-.05,cy:-.025,halfW:2.47,halfH:1.50,radius:.31},{z:.46,cx:-.08,cy:-.035,halfW:2.39,halfH:1.42,radius:.28}] as readonly RectLoftSection[],
 crtFrame:{cx:-.62,cy:.12,outer:[{z:.43,cx:-.62,cy:.12,halfW:1.90,halfH:1.36,radius:.23},{z:.48,cx:-.62,cy:.12,halfW:1.96,halfH:1.42,radius:.27},{z:.74,cx:-.62,cy:.12,halfW:1.96,halfH:1.42,radius:.27},{z:.80,cx:-.62,cy:.12,halfW:1.90,halfH:1.36,radius:.22}] as readonly RectLoftSection[],lip:{z:.80,cx:-.62,cy:.12,halfW:1.755,halfH:1.245,radius:.19},throat:{z:.61,cx:-.62,cy:.12,halfW:1.658,halfH:1.128,radius:.159},hoodLift:.11},
 instrumentBay:[{z:.43,cx:1.95,cy:-.045,halfW:.59,halfH:1.37,radius:.23},{z:.53,cx:1.95,cy:-.045,halfW:.62,halfH:1.40,radius:.25},{z:.67,cx:1.94,cy:-.045,halfW:.57,halfH:1.34,radius:.21}] as readonly RectLoftSection[],
 controls:[{id:'tab',anchor:[2.13,.99,.68],axis:[1,0,0],frontAnchor:[2.21,.99,.935],frontNormal:[0,0,1],radius:.255,length:.50,carrierHalf:[.47,.37,.35]},{id:'item',anchor:[2.04,-.20,.68],axis:[0,0,1],frontAnchor:[2.04,-.20,.90],frontNormal:[0,0,1],radius:.215,length:.22,carrierHalf:[.38,.32,.26]},{id:'inspect',anchor:[1.91,-.96,.68],axis:[0,0,1],frontAnchor:[1.91,-.96,.84],frontNormal:[0,0,1],radius:.135,length:.16,carrierHalf:[.38,.34,.21]}] as readonly MkIVControl[],
 gauge:{center:[1.70,.44,.675] as V3,radius:.22},power:{center:[1.47,-1.12,.72] as V3,radius:.065},clasp:{center:[-.55,-1.38,.57] as V3,width:.82,height:.39,depth:.29},
} as const;
