import {CRT_TYPE} from './pipBoyTypography';
import {monoLines} from './pipBoyProjectLayout';
/** Three existing compact/store archive categories, keeping public contact
 * information purely as display. No external navigation or fake credentials. */
export const DATA_LAYOUT={
 left:CRT_TYPE.left,right:CRT_TYPE.right,rowX:-1.53,rowWidth:2.46,rowY:.60,rowStep:.57,rowHeight:.48,
 rowTitleX:-2.36,column:-.10,detailWidth:2.76,footerY:-1.56,
} as const;
export interface ArchiveData{
 education:{title:string;institution:string;period:string;focus:string};
 languages:{spanish:{name:string;level:string};english:{name:string;level:string}};
}
export function archiveItems(d:ArchiveData,es:boolean){
 return [
  {label:es?'EDUCACIÓN':'EDUCATION',summary:d.education.institution,fields:[d.education.title,d.education.institution,d.education.period,d.education.focus]},
  {label:es?'IDIOMAS':'LANGUAGES',summary:[d.languages.spanish.name,d.languages.english.name].join(' · '),fields:[d.languages.spanish.name+': '+d.languages.spanish.level,d.languages.english.name+': '+d.languages.english.level]},
  {label:es?'CONTACTO':'CONTACT',summary:'GitHub',fields:[es?'Disponible para oportunidades':'Available for opportunities','github.com/lucasdiazcano']},
 ];
}
export function dataRowY(i:number){return DATA_LAYOUT.rowY-i*DATA_LAYOUT.rowStep;}
export function archiveDetailLines(item:ReturnType<typeof archiveItems>[number]){
 const L=DATA_LAYOUT;let y=.53;
 return item.fields.flatMap((field,i)=>{
  const size=i===0?.178:.149;
  const rows=monoLines(field,L.detailWidth,size).map(text=>{const line={text,x:L.column,y,size,primary:i===0};y-=size*CRT_TYPE.bodyLeading;return line;});y-=CRT_TYPE.sectionGap;return rows;
 });
}
export function dataSelectionFromUv(u:number,v:number,w:number,h:number):number|null{
 if(![u,v,w,h].every(Number.isFinite)||u<0||u>1||v<0||v>1||w<=0||h<=0)return null;
 const x=(u-.5)*w,y=(v-.5)*h,L=DATA_LAYOUT;
 if(Math.abs(x-L.rowX)>L.rowWidth/2)return null;
 for(let i=0;i<3;i++)if(Math.abs(y-dataRowY(i))<=L.rowHeight/2)return i;
 return null;
}
