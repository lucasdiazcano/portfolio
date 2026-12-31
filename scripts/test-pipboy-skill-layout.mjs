import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){try{return n(s,c)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&s.startsWith('.')&&!s.endsWith('.ts'))return n(s+'.ts',c);throw e}}});
import assert from 'node:assert/strict';
import {PORTFOLIO_SKILLS} from '../src/app/[locale]/components/3d/hooks/pipBoySkillsData.ts';
const {SKILL_LAYOUT:L,skillWindow,skillRowY,skillSelectionFromUv,skillLevelFraction,skillBarRects}=await import('../src/app/[locale]/components/3d/ui/pipBoySkillLayout.ts');
import {MKIV_LAYOUT} from '../src/app/[locale]/components/3d/models/mkIVLayout.ts';
import {CRT_VIEW_HEIGHT,crtViewWidth} from '../src/app/[locale]/components/3d/ui/pipBoyScreen.ts';
const vH=CRT_VIEW_HEIGHT,vW=crtViewWidth(MKIV_LAYOUT.screen.width,MKIV_LAYOUT.screen.height),advance=1233/2048;
const hit=(x,y,selected,count=PORTFOLIO_SKILLS.length)=>skillSelectionFromUv(x/vW+.5,y/vH+.5,vW,vH,selected,count);
assert.deepEqual(PORTFOLIO_SKILLS.map(s=>[s.name,s.level,s.category]),[
 ['React',95,'core'],['TypeScript',90,'core'],['Next.js',85,'core'],['JavaScript',95,'core'],['CSS/SASS',85,'core'],['Three.js',40,'core'],
 ['Git',90,'tools'],['Jest/Testing',80,'tools'],['Cypress',75,'tools'],['Redux',85,'tools'],
 ['Team Leadership',85,'soft'],['Code Review',90,'soft'],['Agile/SCRUM',85,'soft'],['Documentation',80,'soft']
]);
const seen=new Set(),windows=new Set();let probes=0,maxTriangles=0;
for(let selected=0;selected<PORTFOLIO_SKILLS.length;selected++){
 const win=skillWindow(selected,PORTFOLIO_SKILLS.length),items=PORTFOLIO_SKILLS.slice(win.start,win.start+win.count);
 assert(win.start<=selected&&selected<win.start+win.count);windows.add(win.start+':'+win.count);
 const rects=skillBarRects(items.map(s=>s.level),win.start,selected);maxTriangles=Math.max(maxTriangles,rects.length*2);
 for(const [row,s] of items.entries()){
  const index=row+win.start;seen.add(index);
  for(const x of [L.left+.001,0,L.right-.001])for(const dy of [-L.rowHeight*.49,0,L.rowHeight*.49]){
   assert.equal(hit(x,skillRowY(row)+dy,selected),index);probes++;
  }
  assert(L.nameX+advance*L.nameSize*s.name.length<=L.categoryX-.07,'name collision '+s.name);
  const track=rects.find(r=>r.kind==='track'&&r.y===skillRowY(row)),fill=rects.find(r=>r.kind!=='track'&&r.y===skillRowY(row));
  assert(track&&fill);
  assert(Math.abs(fill.width/track.width-skillLevelFraction(s.level))<2e-16);assert.equal(fill.kind,index===selected?'active':'fill');
 }
 assert.equal(hit(L.right+.02,L.rowY,selected),null);assert.equal(hit(0,.79,selected),null);assert.equal(hit(0,L.footerY,selected),null);
 if(win.count>1)assert.equal(hit(0,skillRowY(0)-L.rowStep/2,selected),null);
 if(win.count<L.rows)assert.equal(hit(0,skillRowY(win.count),selected),null);
}
assert(.79-.104/2-(L.rowY+L.rowHeight/2)>=.05);assert(skillRowY(L.rows-1)-L.rowHeight/2-(L.footerY+.126/2)>=.08);
assert.equal(seen.size,14);assert.deepEqual([...windows],['0:5','5:5','10:4']);assert.equal(maxTriangles,20);
for(const label of ['Technical','Tools','Professional','Técnica','Herramientas','Profesional'])assert(L.categoryX+advance*L.categorySize*Array.from(label).length<=L.barLeft-.1,label);
assert(L.barLeft+L.barWidth<=L.levelX-3*.142*advance-.1);assert.equal(skillLevelFraction(NaN),0);assert.equal(skillLevelFraction(-1),0);assert.equal(skillLevelFraction(101),1);
assert.equal(skillSelectionFromUv(NaN,0,vW,vH,0,14),null);
assert.equal(skillBarRects([0,100],0,1).length,3);
console.log({actualSkills:seen.size,windows:[...windows],nativeUVprobes:probes,barTriangles:maxTriangles,barDraws:1,oldSegmentBarDraws:77,newFraction95:skillLevelFraction(95),coverage:'real all14 values retained, fixed page indexing, selected cue, exact width, no false hits'});
