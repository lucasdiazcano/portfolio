import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
registerHooks({resolve(s,c,n){try{return n(s,c)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&s.startsWith('.')&&!s.endsWith('.ts'))return n(s+'.ts',c);throw e}}});
const {DATA_LAYOUT:L,archiveItems,dataRowY,archiveDetailLines,dataSelectionFromUv}=await import('../src/app/[locale]/components/3d/ui/pipBoyDataLayout.ts');
const {MKIV_LAYOUT}=await import('../src/app/[locale]/components/3d/models/mkIVLayout.ts');
const {CRT_VIEW_HEIGHT,crtViewWidth}=await import('../src/app/[locale]/components/3d/ui/pipBoyScreen.ts');
const vw=crtViewWidth(MKIV_LAYOUT.screen.width,MKIV_LAYOUT.screen.height),vh=CRT_VIEW_HEIGHT,advance=1233/2048;
const hit=(x,y)=>dataSelectionFromUv(x/vw+.5,y/vh+.5,vw,vh),normalize=s=>s.normalize('NFC').replace(/\s/g,'');
const rows=[];let probes=0;
for(const locale of ['en','es']){
 const d=JSON.parse(readFileSync(new URL('../messages/'+locale+'.json',import.meta.url))),l=d.profile.languages,es=locale==='es';
 const data={education:d.education,languages:{spanish:{name:l.spanish,level:l.native},english:{name:l.english,level:l.advanced}}};
 const records=archiveItems(data,es);assert.equal(records.length,3);
 const expected=[[d.education.title,d.education.institution,d.education.period,d.education.focus],[l.spanish+': '+l.native,l.english+': '+l.advanced],[es?'Disponible para oportunidades':'Available for opportunities','github.com/lucasdiazcano']];
 for(const [i,item] of records.entries()){
  assert.deepEqual(item.fields,expected[i]);
  const lines=archiveDetailLines(item),text=normalize(lines.map(r=>r.text).join(' '));
  for(const value of expected[i])assert(text.includes(normalize(value)),locale+' missing '+value);
  assert(L.rowTitleX+advance*.155*Array.from(item.label).length<=L.rowX+L.rowWidth/2-.07);
  assert(L.rowTitleX+advance*.123*Array.from(item.summary).length<=L.rowX+L.rowWidth/2-.07);
  for(const line of lines)assert(line.x+advance*line.size*Array.from(line.text).length<L.right-.03);
  const bottom=lines.at(-1).y-lines.at(-1).size/2;assert(bottom>L.footerY+.18);
  for(const x of [L.rowX-L.rowWidth/2+.001,L.rowX,L.rowX+L.rowWidth/2-.001])for(const dy of [-L.rowHeight*.49,0,L.rowHeight*.49]){
   assert.equal(hit(x,dataRowY(i)+dy),i);probes++;
  }
  rows.push({locale,index:i,lines:lines.length,bottom,fields:item.fields.length});
 }
}
assert.equal(hit(.7,0),null);assert.equal(hit(L.rowX,.98),null);assert.equal(hit(L.rowX,dataRowY(0)-L.rowStep/2),null);assert.equal(hit(L.rowX,L.footerY),null);
console.log({rows,probes,coverage:'all real existing education, language strengths, public contact in both locales; no false details or external action'});
