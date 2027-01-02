import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,next){try{return next(specifier,context)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&specifier.startsWith('.')&&!specifier.endsWith('.ts'))return next(specifier+'.ts',context);throw e}}});
const {COMPACT,compactFocused,compactTabX,compactActionFromUv,compactItems,wrapCompact,stepCompact,compactCursorKey,compactCursorPage,withCompactCursor}=await import('../src/app/[locale]/components/3d/ui/pipBoyCompact.ts');
import {MKIV_LAYOUT} from '../src/app/[locale]/components/3d/models/mkIVLayout.ts';
import {CRT_VIEW_HEIGHT,crtViewWidth} from '../src/app/[locale]/components/3d/ui/pipBoyScreen.ts';
const {width:physicalWidth,height:physicalHeight}=MKIV_LAYOUT.screen,aspect=physicalWidth/physicalHeight;
const vw=crtViewWidth(physicalWidth,physicalHeight),vh=CRT_VIEW_HEIGHT;
const u=x=>x/vw+.5,v=y=>y/vh+.5;
// Actual local DejaVu Mono profile: unitsPerEm2048, advance1233, cap1493, x1120.
const advance=1233/2048,cap=1493/2048,xheight=1120/2048;
// New physical 3.3×2.24 aperture has different lateral margins. Body
// lines lie in the central unrounded part of the CRT. Require positive
// margins in actual orthographic coordinates and >2.5 CSS px at 320.
const leftMargin=COMPACT.bodyLeft+vw/2,rightMargin=vw/2-(COMPACT.bodyLeft+COMPACT.maxChars*COMPACT.fontSize*advance);
assert(leftMargin>=.05&&rightMargin>=.07);
assert(Math.min(leftMargin,rightMargin)*(320*.88/vw)>=2.5);
assert(COMPACT.bodyY<=vh/2-.4&&COMPACT.bodyY-(COMPACT.lines-1)*COMPACT.lineHeight>=-vh/2+.4);
const rows=[];
for(const [width,height] of [[320,384],[390,588],[1440,750],[700,278]]){
 const projectedWidth=Math.min(width*.88,height*.88*aspect),pxPerUnit=projectedWidth/vw;
 const enabled=compactFocused(true,width,height,aspect);
 assert.equal(compactFocused(false,width,height,aspect),false);
 if(enabled&&width>=320){assert(COMPACT.tabHeight*pxPerUnit>=24);assert(COMPACT.footerHeight*pxPerUnit>=24);assert(Math.round(COMPACT.fontSize*xheight*pxPerUnit)>=13);}
 rows.push({width,height,enabled,projectedWidth,em:COMPACT.fontSize*pxPerUnit,cap:COMPACT.fontSize*pxPerUnit*cap,xheight:COMPACT.fontSize*pxPerUnit*xheight,tabTarget:[COMPACT.tabWidth*pxPerUnit,COMPACT.tabHeight*pxPerUnit],footerTarget:[COMPACT.footerWidth*pxPerUnit,COMPACT.footerHeight*pxPerUnit]});
}
assert.equal(rows[2].enabled,false);
for(let i=0;i<4;i++){
 for(const dx of [-.69,0,.69])for(const dy of [-.33,0,.33]){
  assert.deepEqual(compactActionFromUv(u(compactTabX(i)+dx),v(COMPACT.tabY+dy),vw,vh,false,true),{kind:'tab',index:i});
  assert.equal(compactActionFromUv(u(compactTabX(i)+dx),v(COMPACT.tabY+dy),vw,vh,true,true),null);
 }
}
for(const d of [-1,1])assert.deepEqual(compactActionFromUv(u(COMPACT.footerX*d),v(COMPACT.footerY),vw,vh,false,false),{kind:'step',direction:d});
assert.deepEqual(compactActionFromUv(.5,v(COMPACT.footerY),vw,vh,false,true),{kind:'detail'});
assert.deepEqual(compactActionFromUv(.5,v(COMPACT.footerY),vw,vh,true,false),{kind:'detail'});
assert.equal(compactActionFromUv(.5,v(COMPACT.footerY),vw,vh,false,false),null);
for(const y of [-1.1,-.7,0,.8,1.04])assert.equal(compactActionFromUv(.5,v(y),vw,vh,false,true),null);
for(let i=0;i<3;i++)assert.equal(compactActionFromUv(u((i-1)*COMPACT.tabSpacing),v(COMPACT.tabY),vw,vh,false,true),null);
assert.equal(compactActionFromUv(NaN,.5,vw,vh,false,true),null);
const normalize=s=>s.normalize('NFC').replace(/\s/g,'');
for(const word of ['Una descripción con múltiples palabras y café','https://example.test/una-ruta-larga-sin-espacios','ÁéíóúÑ'.repeat(20)]){
 const lines=wrapCompact(word);assert.equal(normalize(lines.join('')),normalize(word));assert(lines.every(l=>Array.from(l).length<=20));
}
let totalPages=0,totalRows=0;
for(const locale of ['en','es']){
 const d=JSON.parse(readFileSync(new URL(`../messages/${locale}.json`,import.meta.url)));
 const skills=Array.from({length:14},(_,i)=>({name:`Skill ${i+1}`,level:60+i,category:i%3===0?'core':i%3===1?'tools':'soft'}));
 const projects=d.projects.list.map((p,i)=>({...p,id:String(i)}));
 const profile={name:d.hero.name,title:d.hero.title,about:d.profile.about.description,employment:d.profile.employment};
 const languages={spanish:{name:d.profile.languages.spanish,level:d.profile.languages.native},english:{name:d.profile.languages.english,level:d.profile.languages.advanced}};
 const source={projects,skills,profile,data:{education:d.education,languages}};
 for(const tab of ['STATS','PROJECTS','SKILLS','DATA'])for(const detail of tab==='PROJECTS'?[false,true]:[false]){
  const items=compactItems(tab,detail,source,locale==='es');
  assert.equal(items.length,{STATS:4,PROJECTS:projects.length,SKILLS:skills.length,DATA:3}[tab]);
  for(const item of items)for(const page of item.pages){assert(page.length<=3);assert(page.every(line=>Array.from(line).length<=20));totalPages++;totalRows+=page.length;}
  if(tab==='PROJECTS')for(let i=0;i<projects.length;i++){
   const text=normalize(items[i].pages.flat().join('')),p=projects[i];
   for(const value of detail?[p.title,p.client,p.location,p.sector,p.description,p.technologies.join(', '),p.context]:[p.title,p.sector])if(value)assert(text.includes(normalize(value)),`${locale}: missing field ${value}`);
  }
  // Traversal covers every page of every item then loops exactly once; reverse is inverse.
  if(!detail){let cursor={index:0,page:0};const seen=new Set();const n=items.reduce((a,i)=>a+i.pages.length,0);
   for(let i=0;i<n;i++){seen.add(`${cursor.index}:${cursor.page}`);const next=stepCompact(items,cursor.index,cursor.page,1,false);assert.deepEqual(stepCompact(items,next.index,next.page,-1,false),cursor);cursor=next;}
   assert.equal(seen.size,n);assert.deepEqual(cursor,{index:0,page:0});
  }else for(let i=0;i<items.length;i++){let cursor={index:i,page:0};for(let j=0;j<items[i].pages.length+2;j++)cursor=stepCompact(items,cursor.index,cursor.page,1,true);assert.equal(cursor.index,i);assert.equal(cursor.page,items[i].pages.length-1);}
 }
}
console.log({rows,totalPages,totalRows,coverage:'actual EN/ES projects and metadata, all item pages, detail boundaries, physical tabs/footer hit regions and misses'});

// Independent list/detail scope, tab revisit and bounded restore across responsive changes.
let cursors={};const list=compactCursorKey('PROJECTS',false,0),detail=compactCursorKey('PROJECTS',true,0),other=compactCursorKey('PROJECTS',false,1),skills=compactCursorKey('SKILLS',false,0);
cursors=withCompactCursor(cursors,list,1,2);cursors=withCompactCursor(cursors,detail,4,9);cursors=withCompactCursor(cursors,other,2,3);cursors=withCompactCursor(cursors,skills,1,2);
assert.equal(compactCursorPage(cursors,list,2),1);assert.equal(compactCursorPage(cursors,detail,9),4);assert.equal(compactCursorPage(cursors,other,3),2);assert.equal(compactCursorPage(cursors,skills,2),1);assert.equal(compactCursorPage(cursors,detail,2),1);assert.equal(compactCursorPage(cursors,compactCursorKey('DATA',false,0),2),0);
