import type { PortfolioProject } from '../store/usePipBoyStore';
import {CRT_TYPE, baselineAdvance} from './pipBoyTypography';
import { wrapCompact } from './pipBoyCompact';

/** Orthographic design coordinates on the actual CRT, not CSS. The local
 * DejaVu Sans Mono font has 0.602 em advance. A 4% horizontal reserve
 * accommodates screen clipping, glyph overhang and bilingual diacritics. */
export const PROJECT_LAYOUT = {
  left:CRT_TYPE.left, right:CRT_TYPE.right, column:-.10, divider:-.25,
  rowX:-1.53, rowWidth:2.46, rowY:.60, rowHeight:.48, rowStep:.57,
  maxRows:4, titleX:-2.43, titleWidth:2.11, titleSize:.145,
  detailButtonY:-1.46, detailButtonHeight:.35, openX:1.30, openWidth:2.55,
  backWidth:2.40,
} as const;
export function monoLines(text:string,width:number,fontSize:number){
  return wrapCompact(text,Math.max(1,Math.floor(width*.96/(fontSize*.602))));
}
export function projectWindow(selected:number,count:number){
  const start=Math.max(0,Math.min(selected-1,count-PROJECT_LAYOUT.maxRows));
  return {start,count:Math.min(PROJECT_LAYOUT.maxRows,count-start)};
}
export function projectListTitle(text:string){
  const rows=monoLines(text,PROJECT_LAYOUT.titleWidth,PROJECT_LAYOUT.titleSize);
  if(rows.length<=2)return rows;
  const last=rows[1];
  return [rows[0],Array.from(last).slice(0,-1).join('')+'…'];
}
export interface CRTLine {text:string; x:number;y:number;size:number;kind:'label'|'body'|'title';}
export function projectDetailLines(p:PortfolioProject,es:boolean):CRTLine[]{
  const lines:CRTLine[]=[];
  const x=PROJECT_LAYOUT.left,width=PROJECT_LAYOUT.right-x;
  let y=1.40, previous:CRTLine|undefined, pendingGap=0;
  const section=(text:string,size:number,kind:CRTLine['kind'],gap=0)=>{
    const rows=monoLines(text,width,size);
    const leading=kind==='title'?CRT_TYPE.titleLeading:kind==='label'?CRT_TYPE.labelLeading:CRT_TYPE.bodyLeading;
    for(const row of rows){
      if(previous)y-=baselineAdvance(previous.size,size,leading)+pendingGap;
      const line={text:row,x,y,size,kind};lines.push(line);previous=line;pendingGap=0;
    }
    pendingGap=gap;
  };
  section(p.title,.205,'title',.04);
  section([p.client,p.location,p.sector].filter(Boolean).join(' · '),.145,'body',.075);
  section(es?'DESCRIPCIÓN':'DESCRIPTION',.115,'label',.015);
  section(p.description,.174,'body',.07);
  section(es?'TECNOLOGÍAS':'TECH STACK',.115,'label',.015);
  section(p.technologies.join(' / '),.146,'body',.035);
  if(p.context)section(p.context,.137,'body',.025);
  if(p.englishCommunication)section(es?'EQUIPO EN INGLÉS':'ENGLISH-SPEAKING TEAM',.115,'label');
  return lines;
}
export type ProjectAction={kind:'select';index:number}|{kind:'open'}|{kind:'back'};
/** Focused standard screen hits use the same layout coordinates as geometry.
 * No overlay or competing virtual handlers: the native capture consumes them
 * only when a hit is inside these exact projected controls. */
export function projectActionFromUv(u:number,v:number,w:number,h:number,selected:number,count:number,detail:boolean):ProjectAction|null{
  if(![u,v,w,h].every(Number.isFinite)||u<0||u>1||v<0||v>1||w<=0||h<=0||count<=0)return null;
  const x=(u-.5)*w,y=(v-.5)*h,L=PROJECT_LAYOUT;
  if(detail)return Math.abs(x)<=L.backWidth/2&&Math.abs(y-L.detailButtonY)<=L.detailButtonHeight/2?{kind:'back'}:null;
  const {start,count:rows}=projectWindow(selected,count);
  for(let i=0;i<rows;i++)if(Math.abs(x-L.rowX)<=L.rowWidth/2&&Math.abs(y-(L.rowY-i*L.rowStep))<=L.rowHeight/2){
    return start+i===selected?{kind:'open'}:{kind:'select',index:start+i};
  }
  return Math.abs(x-L.openX)<=L.openWidth/2&&Math.abs(y-L.detailButtonY)<=L.detailButtonHeight/2?{kind:'open'}:null;
}
