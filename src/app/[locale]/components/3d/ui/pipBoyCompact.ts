import type { PortfolioProject, PortfolioSkill, PipBoyTab } from '../store/usePipBoyStore';
import {labCase} from './pipBoyLabDirectory';

/** The physical CRT stays 3.5 × 2.2; these are its existing orthographic units. */
export const COMPACT = {
  thresholdPx: 540, fontSize: .5, maxChars: 20, lines: 3,
  tabY: 1.54, tabSpacing: 1.5, tabWidth: 1.40, tabHeight: .68,
  footerY: -1.57, footerX: 2.18, footerWidth: 1.64, footerHeight: .74,
  centerWidth: 2.40, bodyLeft: -3.02, bodyY: .42, lineHeight: .53,
  metaY: .95, visitX:1.67, visitWidth:2.65, visitLabelX:-1.48,
} as const;

export type CompactAction = {kind:'tab'; index:number}|{kind:'step'; direction:-1|1}|{kind:'detail'}|{kind:'visit'};
export function compactFocused(screenFocused:boolean, width:number,height:number,physicalAspect:number){
  return screenFocused && Math.min(width*.88,height*.88*physicalAspect)<COMPACT.thresholdPx;
}
export function compactTabX(i:number){return (i-1.5)*COMPACT.tabSpacing;}
export function compactActionFromUv(u:number,v:number,viewWidth:number,viewHeight:number,detail:boolean,project:boolean,visit=false):CompactAction|null{
  if(![u,v,viewWidth,viewHeight].every(Number.isFinite)||u<0||u>1||v<0||v>1||viewWidth<=0||viewHeight<=0)return null;
  const x=(u-.5)*viewWidth,y=(v-.5)*viewHeight;
  if(detail&&visit&&Math.abs(y-COMPACT.tabY)<=COMPACT.tabHeight/2&&Math.abs(x-COMPACT.visitX)<=COMPACT.visitWidth/2)return {kind:'visit'};
  if(!detail&&Math.abs(y-COMPACT.tabY)<=COMPACT.tabHeight/2){
    for(let i=0;i<4;i++)if(Math.abs(x-compactTabX(i))<=COMPACT.tabWidth/2)return {kind:'tab',index:i};
  }
  if(Math.abs(y-COMPACT.footerY)<=COMPACT.footerHeight/2){
    if(Math.abs(x+COMPACT.footerX)<=COMPACT.footerWidth/2)return {kind:'step',direction:-1};
    if(Math.abs(x-COMPACT.footerX)<=COMPACT.footerWidth/2)return {kind:'step',direction:1};
    if((detail||project)&&Math.abs(x)<=COMPACT.centerWidth/2)return {kind:'detail'};
  }
  return null;
}

/** Word-wrap at the measured mono-font advance; long tokens are continued,
 * never ellipsized. A new field starts on a new line. */
export function wrapCompact(text:string,maxChars:number=COMPACT.maxChars):string[]{
  if(!Number.isInteger(maxChars)||maxChars<1)throw new Error('Invalid compact line width');
  const lines:string[]=[];let line='';
  const count=(s:string)=>Array.from(s).length;
  for(const word of text.normalize('NFC').trim().split(/\s+/u).filter(Boolean)){
    let chars=Array.from(word);
    if(count(word)>maxChars){
      if(line){lines.push(line);line='';}
      while(chars.length>maxChars){lines.push(chars.slice(0,maxChars).join(''));chars=chars.slice(maxChars);}
      line=chars.join('');continue;
    }
    if(!line)line=word;
    else if(count(line)+1+count(word)<=maxChars)line+=' '+word;
    else{lines.push(line);line=word;}
  }
  if(line)lines.push(line);return lines;
}
export interface CompactItem {label:string; pages:string[][];}
export function compactItem(label:string,fields:string[]):CompactItem{
  const rows=fields.flatMap(field=>wrapCompact(field));
  const pages:string[][]=[];for(let i=0;i<rows.length;i+=COMPACT.lines)pages.push(rows.slice(i,i+COMPACT.lines));
  return {label,pages:pages.length?pages:[[]]};
}
export interface CompactSource {
  profile:{name:string;title:string;about:string;employment:{position:string;company:string;period:string;description:string;}};
  data:{education:{title:string;institution:string;period:string;focus:string;};languages:{spanish:{name:string;level:string;};english:{name:string;level:string;}}};
  projects:PortfolioProject[];skills:PortfolioSkill[];
}
export function compactItems(tab:PipBoyTab,detail:boolean,source:CompactSource,es:boolean):CompactItem[]{
  const p=source.profile,d=source.data,l=(en:string,sp:string)=>es?sp:en;
  switch(tab){
    case 'STATS':return [
      compactItem(l('NAME','NOMBRE'),[p.name,p.title,p.about]),
      compactItem(l('ROLE','ROL'),[p.employment.position]),
      compactItem(l('EMPLOYMENT','EMPLEO'),[p.employment.company,p.employment.period,p.employment.description]),
      compactItem(l('STATUS','ESTADO'),[l('Available','Disponible')]),
    ];
    case 'PROJECTS':return source.projects.map(project=>{
      const c=labCase(project),locale=es?'es':'en';
      if(c)return compactItem('LAB',detail?[c.title,c.thesis[locale],c.summary[locale],c.status[locale],...c.facts.map(([label,value])=>`${label[locale]}: ${value}`)]:[c.title,c.thesis[locale]]);
      return compactItem(l('PROJECT','PROYECTO'),detail?[
      project.title,`${l('Client','Cliente')}: ${project.client}`,`${l('Location','Ubicación')}: ${project.location}`,`${l('Sector','Sector')}: ${project.sector}`,project.description,`${l('Technology','Tecnología')}: ${project.technologies.join(', ')}`,project.context||'',project.englishCommunication?l('English team','Equipo en inglés'):'',
    ]:[project.title,project.sector]);});
    case 'SKILLS':return source.skills.map(skill=>compactItem(l('SKILL','HABILIDAD'),[skill.name,`${l('Level','Nivel')}: ${skill.level}/100`,skill.category==='core'?l('Technical','Técnica'):skill.category==='tools'?l('Tools','Herramientas'):l('Professional','Profesional')]));
    case 'DATA':return [
      compactItem(l('EDUCATION','EDUCACIÓN'),[d.education.title,d.education.institution,d.education.period,d.education.focus]),
      compactItem(l('LANGUAGES','IDIOMAS'),[`${d.languages.spanish.name}: ${d.languages.spanish.level}`,`${d.languages.english.name}: ${d.languages.english.level}`]),
      compactItem(l('CONTACT','CONTACTO'),[l('Available for opportunities','Disponible para oportunidades'),'github.com/lucasdiazcano']),
    ];
  }
}
export function stepCompact(items:CompactItem[],index:number,page:number,direction:-1|1,detail:boolean){
  if(!items.length)return {index:0,page:0};
  index=Math.max(0,Math.min(index,items.length-1));
  const count=items[index].pages.length;page=Math.max(0,Math.min(page,count-1));
  if(page+direction>=0&&page+direction<count)return {index,page:page+direction};
  if(detail)return {index,page};
  const next=(index+direction+items.length)%items.length;
  return {index:next,page:direction<0?items[next].pages.length-1:0};
}

/** Bounded by the finite store item identities (not by frames or visits).
 * List and detail scopes are independent, so BACK never loses the list page. */
export type CompactCursors=Readonly<Record<string,number>>;
export function compactCursorKey(tab:PipBoyTab,detail:boolean,index:number){return `${tab}:${detail?'detail':'list'}:${index}`;}
export function compactCursorPage(cursors:CompactCursors,key:string,count:number){return Math.max(0,Math.min(cursors[key]??0,Math.max(0,count-1)));}
export function withCompactCursor(cursors:CompactCursors,key:string,page:number,count:number):CompactCursors{
  const bounded=Math.max(0,Math.min(page,Math.max(0,count-1)));
  return cursors[key]===bounded?cursors:{...cursors,[key]:bounded};
}
