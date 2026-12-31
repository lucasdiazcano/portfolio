import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){try{return next(specifier,context)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&specifier.startsWith('.')&&!specifier.endsWith('.ts'))return next(specifier+'.ts',context);throw e}}});
const {PROJECT_LAYOUT:L,monoLines,projectDetailLines,projectListTitle,projectWindow,projectActionFromUv}=await import('../src/app/[locale]/components/3d/ui/pipBoyProjectLayout.ts');
const width=4.18*3.3/2.24,height=4.18,advance=1233/2048;
const normalize=s=>s.normalize('NFC').replace(/\s/g,'');
const hit=(x,y,selected,count,detail=false)=>projectActionFromUv(x/width+.5,y/height+.5,width,height,selected,count,detail);
const report=[];
for(const locale of ['en','es']){
 const data=JSON.parse(readFileSync(new URL('../messages/'+locale+'.json',import.meta.url)));
 for(const [i,p] of data.projects.list.entries()){
  const rows=projectDetailLines(p,locale==='es'),text=normalize(rows.map(r=>r.text).join(' '));
  for(const f of [p.title,p.client,p.location,p.sector,p.description,p.technologies.join(' / '),p.context])if(f)assert(text.includes(normalize(f)),locale+': data missing '+f);
  if(p.englishCommunication)assert(text.includes(normalize(locale==='es'?'EQUIPO EN INGLÉS':'ENGLISH-SPEAKING TEAM')));
  for(const [j,r] of rows.entries()){
   assert(r.x+r.size*advance*Array.from(r.text).length<=L.right,locale+': width overflow');
   if(j)assert(rows[j-1].y-r.y>=Math.max(r.size,rows[j-1].size)*.80,locale+': overlapping line');
  }
  const bottom=rows.at(-1).y-rows.at(-1).size*.5;
  assert(bottom>L.detailButtonY+L.detailButtonHeight/2+.03,locale+' '+p.title+' bottom '+bottom);
  const title=monoLines(p.title,2.70,.183),meta=monoLines([p.client,p.location,p.sector].filter(Boolean).join(' · '),2.7,.132),tech=monoLines(p.technologies.join(' / '),2.70,.132);
  const previewBottom=.72-title.length*.225-meta.length*.175-.22-tech.length*.165-.066;
  assert(previewBottom>L.detailButtonY+L.detailButtonHeight/2+.035,locale+' preview overlap '+previewBottom);
  assert(projectListTitle(p.title).length<=2);
  for(let j=0;j<3;j++)assert.deepEqual(hit(L.rowX,L.rowY-j*L.rowStep,i,3),j===i?{kind:'open'}:{kind:'select',index:j});
  assert.deepEqual(hit(L.openX,L.detailButtonY,i,3),{kind:'open'});
  assert.deepEqual(hit(0,L.detailButtonY,i,3,true),{kind:'back'});
  assert.equal(hit(L.openX,0,i,3),null);
  report.push({locale,index:i,detailLines:rows.length,detailBottom:bottom,previewBottom,titleLines:title.length});
 }
}
for(let selected=0;selected<10;selected++){
 const win=projectWindow(selected,10);assert(win.start<=selected&&selected<win.start+win.count);
 assert.equal(hit(L.rowX,L.rowY-(selected-win.start)*L.rowStep,selected,10).kind,'open');
}
console.log(JSON.stringify(report,null,2));console.log('PROJECT LAYOUT PASS');
