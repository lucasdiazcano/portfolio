import test from 'node:test';
import assert from 'node:assert/strict';
import {parseIntent,confirm,advance,cancel} from '../src/app/[locale]/components/demos/wielReplay.ts';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,nextResolve){
 if(specifier==='./wielReplay' && context.parentURL?.endsWith('/wielSignal.ts')) return nextResolve(specifier+'.ts',context);
 return nextResolve(specifier,context);
}});
const {deriveSignal}=await import('../src/app/[locale]/components/demos/wielSignal.ts');
const render=(s,r=null,dirty=false,es=false)=>deriveSignal(parseIntent(s),r,dirty,es);
test('signal stops at unparsed input or rejecting policy',()=>{
 const a=render('??'),b=render('Buy 100 TSLA');
 assert.deepEqual(a.links,[false,false,false]);assert.equal(a.stage[0].state,'blocked');assert.equal(a.active,0);assert.equal(a.stage[1].state,'idle');
 assert.deepEqual(b.links,[true,false,false]);assert.equal(b.stage[1].state,'blocked');assert.equal(b.active,1);assert.equal(b.stage[2].reached,false);assert.equal(b.stage[3].reached,false);
});
test('valid intent requires human gate and draft evaluation',()=>{
 const a=render('Buy 10 AAPL limit 220'),b=render('Buy 10 AAPL limit 220',null,true,true);
 assert.deepEqual(a.links,[true,true,false]);assert.equal(a.active,2);assert.equal(a.stage[2].state,'pending');assert.equal(a.stage[3].state,'idle');assert.match(b.stage[2].value,/Evaluá/);
});
test('actual replay states govern market trace, not illustrative book',()=>{
 const s='Buy 10 AAPL limit 220';let r=confirm(parseIntent(s));
 let a=render(s,r);assert.deepEqual(a.links,[true,true,true]);assert.equal(a.stage[2].state,'passed');assert.equal(a.stage[3].state,'waiting');
 assert.equal(render(s,cancel(r)).stage[3].state,'closed');
 while(r.status==='waiting')r=advance(r);a=render(s,r);assert.equal(a.stage[3].state,'matched');assert.equal(a.stage[3].value,'$'+r.fill.toFixed(2));
 const b='Buy 1 AAPL limit 1';r=confirm(parseIntent(b));while(r.status==='waiting')r=advance(r);assert.equal(render(b,r).stage[3].state,'closed');
});
test('editing text does not silently replace a confirmed replay',()=>{
 const s='Sell 4 NVDA at market';const r=confirm(parseIntent(s)),a=render(s,r,true);
 assert.equal(a.stage[3].state,'matched');assert.equal(a.stage[2].state,'passed');
});
