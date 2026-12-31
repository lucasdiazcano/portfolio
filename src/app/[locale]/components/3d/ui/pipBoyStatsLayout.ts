import {CRT_TYPE} from './pipBoyTypography';
import {monoLines} from './pipBoyProjectLayout';
/** Four actual store items, matching the compact NAME/ROLE/EMPLOYMENT/STATUS
 * semantics. The full-width lower panel preserves long real portfolio data. */
export const STATS_LAYOUT={
 left:CRT_TYPE.left,right:CRT_TYPE.right,rowRight:1.12,rowY:.69,rowStep:.28,rowHeight:.25,
 labelX:-2.64,valueX:-1.59,valueSize:.145,photoX:1.86,photoY:.28,photoSize:1.06,
 dividerY:-.34,detailHeadingY:-.45,bodyY:-.63,bodySize:.135,lineStep:.135*CRT_TYPE.bodyLeading,
} as const;
export interface StatsProfile {name:string;title:string;about:string;employment:{position:string;company:string;period:string;description:string};}
export function statsRows(p:StatsProfile,es:boolean){
 return [
  {label:es?'NOMBRE':'NAME',value:p.name},
  {label:es?'ROL':'ROLE',value:p.employment.position},
  {label:es?'EMPLEO':'EMPLOYMENT',value:p.employment.company},
  {label:es?'ESTADO':'STATUS',value:es?'Disponible':'Available'},
 ];
}
export function statsRowY(i:number){return STATS_LAYOUT.rowY-i*STATS_LAYOUT.rowStep;}
export function statsDetails(p:StatsProfile,es:boolean,index:number){
 let label:string,fields:string[];
 switch(index){
  case 0:label=es?'SOBRE MÍ':'ABOUT';fields=[p.title,p.about];break;
  case 1:label=es?'ROL PROFESIONAL':'PROFESSIONAL ROLE';fields=[p.employment.position];break;
  case 2:label=es?'EMPLEO ACTUAL':'CURRENT EMPLOYMENT';fields=[p.employment.company+' · '+p.employment.period,p.employment.description];break;
  default:label=es?'ESTADO':'STATUS';fields=[es?'Disponible':'Available'];break;
 }
 const L=STATS_LAYOUT;
 let y=L.bodyY;
 const lines=fields.flatMap((f,field)=>{
   if(field) y-=CRT_TYPE.paragraphGap;
   return monoLines(f,L.right-L.left,L.bodySize).map(text=>{
     const line={text,x:L.left,y,size:L.bodySize,field};
     y-=L.lineStep;return line;
   });
 });
 return {label,lines};
}
export function statsSelectionFromUv(u:number,v:number,w:number,h:number):number|null{
 if(![u,v,w,h].every(Number.isFinite)||u<0||u>1||v<0||v>1||w<=0||h<=0)return null;
 const x=(u-.5)*w,y=(v-.5)*h,L=STATS_LAYOUT;if(x<L.left||x>L.rowRight)return null;
 for(let i=0;i<4;i++)if(Math.abs(y-statsRowY(i))<=L.rowHeight/2)return i;
 return null;
}

/** Contain the actual local portrait without stretching either axis. */
export function containedPortrait(width:number,height:number,maxSide:number){
 if(![width,height,maxSide].every(Number.isFinite)||width<=0||height<=0||maxSide<=0)throw new Error('Invalid portrait dimensions');
 const scale=maxSide/Math.max(width,height);return {width:width*scale,height:height*scale};
}
