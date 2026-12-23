import test from 'node:test';
import assert from 'node:assert/strict';
import {parseIntent,candles,confirm,advance,cancel,rules,prices,startTick,lastTick} from '../src/app/[locale]/components/demos/wielReplay.ts';
test('strict bilingual parser rejects ambiguous grammar, malformed limit and unknown symbol',()=>{
 assert.deepEqual(parseIntent('Comprar 10 AAPL límite 220'),parseIntent('Buy 10 AAPL limit 220'));
 for(const s of ['buy AAPL','buy 0 AAPL','buy 100 XYZ','buy 10 AAPL limit','buy 10 AAPL limit 0','buy 1.5 AAPL','buy 10 AAPL sell 10 MSFT','buy 1 TOString'])assert.equal(parseIntent(s),null,s);
});
test('OHLC ordered, positive, deterministic, start close matches reference',()=>{
 for(const s of Object.keys(prices)){const a=candles(s);assert.deepEqual(a,candles(s));assert.equal(a.length,lastTick+1);assert.equal(a[startTick].close,prices[s]);for(const c of a){assert.ok(c.low>0&&c.high>=Math.max(c.open,c.close)&&c.low<=Math.min(c.open,c.close));}}
});
test('blocked quantity/notional cannot confirm',()=>{for(const cmd of ['Buy 100 TSLA','Buy 50 SPY','Buy 10 AAPL limit 3000']){let i=parseIntent(cmd);assert.ok(!Object.values(rules(i)).every(Boolean));assert.equal(confirm(i),null);}});
test('market fills at initial manufactured close, buy limit waits until closing quote crosses, one-shot terminal states',()=>{
 const market=confirm(parseIntent('Sell 4 NVDA at market'));assert.equal(market.fill,prices.NVDA);assert.equal(advance(market),market);
 let a=confirm(parseIntent('Buy 10 AAPL limit 220'));assert.equal(a.status,'waiting');while(a.status==='waiting')a=advance(a);assert.equal(a.status,'filled');assert.ok(a.fill<=220&&a.tick>startTick);assert.equal(a.fill,candles('AAPL')[a.tick].close);assert.equal(advance(a),a);
 let b=confirm(parseIntent('Buy 1 AAPL limit 1'));while(b.status==='waiting')b=advance(b);assert.equal(b.status,'expired');assert.equal(b.tick,lastTick);assert.equal(b.fill,null);
 let c=cancel(confirm(parseIntent('Buy 10 AAPL limit 220')));assert.equal(c.status,'cancelled');assert.equal(advance(c),c);
});
