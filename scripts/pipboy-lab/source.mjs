import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){try{return next(specifier,context)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&specifier.startsWith('.')&&!specifier.endsWith('.ts'))return next(specifier+'.ts',context);throw e}}});
const root='../../src/app/[locale]/components/3d/';
const {labProjects,labCase,labRoute,labVisitPath,careerBoundary,labDirectoryEnabled}=await import(root+'ui/pipBoyLabDirectory.ts');
const {PROJECT_LAYOUT:L,projectWindow,projectRow,projectActionFromUv,projectDetailLines,monoLines}=await import(root+'ui/pipBoyProjectLayout.ts');
const {COMPACT:C,compactActionFromUv,compactItems,stepCompact}=await import(root+'ui/pipBoyCompact.ts');
const {PIPBOY_TABS}=await import(root+'store/usePipBoyStore.ts');
const {featuredCases}=await import('../../src/features/observable/caseRegistry.ts');
const W=4.18*3.3/2.24,H=4.18,advance=1233/2048,norm=s=>s.normalize('NFC').replace(/\s/g,'');
const hit=(x,y,index,detail=false,visit=false,boundary=3)=>projectActionFromUv(x/W+.5,y/H+.5,W,H,index,7,detail,boundary,visit);
const compactHit=(x,y,detail,visit)=>compactActionFromUv(x/W+.5,y/H+.5,W,H,detail,true,visit);
assert.deepEqual(PIPBOY_TABS,['STATS','PROJECTS','SKILLS','DATA']);
assert.equal(labDirectoryEnabled(''),true);assert.equal(labDirectoryEnabled('?view=other'),true);assert.equal(labDirectoryEnabled('?pipboyLab=original'),false);assert.equal(labDirectoryEnabled('?pipboyLab=detail'),true);for(const q of ['?pipboyLab=','?pipboyLab=unknown','?pipboyLab=detail&pipboyLab=original','?pipboyLab=detail&pipboyLab=detail'])assert.equal(labDirectoryEnabled(q),false);
const report=[];
for(const locale of ['en','es']){
 const career=JSON.parse(readFileSync(new URL('../../messages/'+locale+'.json',import.meta.url))).projects.list,entries=[...career,...labProjects(locale)],labs=entries.slice(3);assert.equal(entries.length,7);assert.deepEqual(entries.slice(0,3),career);assert.equal(careerBoundary(entries),3);assert.equal(careerBoundary(career),undefined);
 assert.deepEqual(labs.map(p=>p.labId),featuredCases.map(p=>p.id));
 for(let index=0;index<7;index++){
  const p=entries[index],lab=!!labCase(p),window=projectWindow(index,7,3);assert.deepEqual(window,index<3?{start:0,count:3}:{start:3,count:4});
  for(let i=0;i<window.count;i++)assert.deepEqual(hit(L.rowX,projectRow(i,lab).y,index),window.start+i===index?{kind:'open'}:{kind:'select',index:window.start+i});
  assert.deepEqual(hit(L.openX,L.detailButtonY,index),{kind:'open'});
  assert.equal(hit(0,0,index),null);
  const state={currentTab:'PROJECTS',isViewingDetail:true,projects:entries,selectedItemIndex:index};
  if(!lab){assert.equal(labRoute(p,locale),null);assert.equal(labVisitPath(state,locale),null);assert.deepEqual(hit(0,L.detailButtonY,index,true),{kind:'back'});continue;}
  const c=featuredCases[index-3],path='/'+locale+c.route;assert.equal(labRoute(p,locale),path);assert.equal(labVisitPath(state,locale),path);assert.equal(labVisitPath({...state,isViewingDetail:false},locale),null);assert.equal(labVisitPath({...state,currentTab:'SKILLS'},locale),null);assert.equal(labRoute({...p,labId:'https://evil.example'},locale),null);
  assert.ok(existsSync(new URL('../../src/app/[locale]'+c.route+'/page.tsx',import.meta.url)));
  assert.deepEqual(hit(L.labBackX,L.detailButtonY,index,true,true),{kind:'back'});assert.deepEqual(hit(L.labVisitX,L.detailButtonY,index,true,true),{kind:'visit'});assert.equal(hit(0,L.detailButtonY,index,true,true),null);
  for(const x of [L.labVisitX-.9,L.labVisitX+.9])assert.deepEqual(hit(x,L.detailButtonY,index,true,true),{kind:'visit'});
  const lines=projectDetailLines(p,locale==='es'),all=norm(lines.map(r=>r.text).join(' ')),fields=[c.title,c.thesis[locale],c.summary[locale],c.status[locale],...c.facts.map(([label,v])=>label[locale]+': '+v)];
  for(const f of fields)assert.ok(all.includes(norm(f)),locale+' missing '+f);
  for(const [i,r] of lines.entries()){assert.ok(r.x+r.size*advance*Array.from(r.text).length<=L.right);if(i)assert.ok(lines[i-1].y-r.y>=Math.max(r.size,lines[i-1].size)*.80);}
  const bottom=lines.at(-1).y-lines.at(-1).size*.5;assert.ok(bottom>L.detailButtonY+L.detailButtonHeight/2+.08,locale+' '+p.title+' detail bottom '+bottom);
  const title=monoLines(p.title,2.70,.183),meta=monoLines([p.client,p.location,p.sector].filter(Boolean).join(' · '),2.7,.132),tech=monoLines(p.technologies.join(' / '),2.70,.132),previewBottom=.72-title.length*.225-meta.length*.175-.22-tech.length*.165-.066;
  assert.ok(previewBottom>L.detailButtonY+L.detailButtonHeight/2+.085,locale+' preview overlap '+previewBottom);
  const compact=compactItems('PROJECTS',true,{projects:entries},locale==='es')[index],txt=norm(compact.pages.flat().join(' '));
  for(const f of fields)assert.ok(txt.includes(norm(f)),locale+' compact missing '+f);
  for(const page of compact.pages){assert.ok(page.length<=C.lines);for(const line of page)assert.ok(Array.from(line).length<=C.maxChars);}
  for(const x of [C.visitX,C.visitX-.9,C.visitX+.9])assert.deepEqual(compactHit(x,C.tabY,true,true),{kind:'visit'});
  assert.equal(compactHit(C.visitX,C.tabY,true,false),null);assert.deepEqual(compactHit(0,C.footerY,true,true),{kind:'detail'});
  assert.deepEqual(compactHit(-C.footerX,C.footerY,true,true),{kind:'step',direction:-1});assert.deepEqual(compactHit(C.footerX,C.footerY,true,true),{kind:'step',direction:1});
  report.push({locale,index,title:p.title,path,detailRows:lines.length,detailBottom:bottom,previewBottom,compactPages:compact.pages.length});
 }
 const list=compactItems('PROJECTS',false,{projects:entries},locale==='es');assert.deepEqual(stepCompact(list,6,list[6].pages.length-1,1,false),{index:0,page:0});assert.equal(stepCompact(list,0,0,-1,false).index,6);
}
console.log(JSON.stringify(report,null,2));console.log('LAB DIRECTORY SOURCE PASS');
