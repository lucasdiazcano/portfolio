import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
registerHooks({resolve(s,c,n){try{return n(s,c)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&s.startsWith('.')&&!s.endsWith('.ts'))return n(s+'.ts',c);throw e}}});
const {CRT_TYPE,textBottom,textTop}=await import('../src/app/[locale]/components/3d/ui/pipBoyTypography.ts');
const {STATS_LAYOUT:L,statsRows,statsDetails,statsRowY,statsSelectionFromUv,containedPortrait}=await import('../src/app/[locale]/components/3d/ui/pipBoyStatsLayout.ts');
const {MKIV_LAYOUT}=await import('../src/app/[locale]/components/3d/models/mkIVLayout.ts');
const {CRT_VIEW_HEIGHT,crtViewWidth}=await import('../src/app/[locale]/components/3d/ui/pipBoyScreen.ts');
const vw=crtViewWidth(MKIV_LAYOUT.screen.width,MKIV_LAYOUT.screen.height),vh=CRT_VIEW_HEIGHT,advance=1233/2048;
const hit=(x,y)=>statsSelectionFromUv(x/vw+.5,y/vh+.5,vw,vh),normalize=s=>s.normalize('NFC').replace(/\s/g,'');
const result=[];let probes=0;
const png=readFileSync(new URL('../public/profile.png',import.meta.url)),portraitWidth=png.readUInt32BE(16),portraitHeight=png.readUInt32BE(20);
const portrait=containedPortrait(portraitWidth,portraitHeight,L.photoSize);
assert.deepEqual([portraitWidth,portraitHeight],[601,871]);
assert(Math.abs(portrait.width/portrait.height-portraitWidth/portraitHeight)<1e-14);
assert(Math.max(portrait.width,portrait.height)<=L.photoSize+1e-14);
const photoOuter=L.photoSize+.07;
assert(L.photoX-photoOuter/2>L.rowRight+.1&&L.photoY+photoOuter/2<.865&&L.photoY-photoOuter/2>L.dividerY);
for(const locale of ['en','es']){
 const d=JSON.parse(readFileSync(new URL('../messages/'+locale+'.json',import.meta.url))),p={name:d.hero.name,title:d.hero.title,about:d.profile.about.description,employment:d.profile.employment},es=locale==='es';
 const rows=statsRows(p,es);assert.deepEqual(rows.map(r=>r.value),[p.name,p.employment.position,p.employment.company,es?'Disponible':'Available']);
 for(const [i,row] of rows.entries()){
  assert(L.labelX+advance*.112*row.label.length<L.valueX-.1);
  assert(L.valueX+advance*L.valueSize*Array.from(row.value).length<L.rowRight-.07);
  for(const x of [L.left+.001,(L.left+L.rowRight)/2,L.rowRight-.001])for(const dy of [-L.rowHeight*.49,0,L.rowHeight*.49]){assert.equal(hit(x,statsRowY(i)+dy),i);probes++;}
  const detail=statsDetails(p,es,i),full=normalize(detail.lines.map(r=>r.text).join(' ')),expected=i===0?[p.title,p.about]:i===1?[p.employment.position]:i===2?[p.employment.company,p.employment.period,p.employment.description]:[es?'Disponible':'Available'];
  for(const f of expected)assert(full.includes(normalize(f)),locale+' missing '+f);
  for(const line of detail.lines)assert(line.x+advance*line.size*Array.from(line.text).length<=L.right);
  const bottom=detail.lines.at(-1).y-L.bodySize/2;assert(bottom>textTop(CRT_TYPE.statusY,CRT_TYPE.statusSize)+CRT_TYPE.minimumClearance,locale+' detail overlaps status');
  assert(textBottom(L.detailHeadingY,.115)-textTop(L.bodyY,L.bodySize)>=CRT_TYPE.minimumClearance);
  assert(L.dividerY-.006-textTop(L.detailHeadingY,.115)>=CRT_TYPE.minimumClearance);
  assert(textBottom(CRT_TYPE.statusY,CRT_TYPE.statusSize)>=-vh/2+.08);
  for(let j=1;j<detail.lines.length;j++){
    const prev=detail.lines[j-1],cur=detail.lines[j];
    assert(prev.y-cur.y>=L.lineStep-1e-12);
    if(cur.field!==prev.field)assert(prev.y-cur.y>=L.lineStep+CRT_TYPE.paragraphGap-1e-12);
  }
  result.push({locale,index:i,fields:expected.length,lines:detail.lines.length,bottom});
 }
}
assert.equal(hit(L.photoX,L.photoY),null);assert.equal(hit(0,L.bodyY),null);assert.equal(hit(0,statsRowY(0)-L.rowStep/2),null);assert.equal(hit(0,.99),null);
console.log({result,probes,portrait:{source:[portraitWidth,portraitHeight],display:portrait},coverage:'full actual profile title/about/role/employment/availability in both locales, local portrait clear, physical row hits and misses'});
