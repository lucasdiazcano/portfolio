import assert from 'node:assert/strict';import {registerHooks} from 'node:module';import {existsSync,readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context)}});
const {COMPARE_FRAMES,COMPARE_NAMES,compareFrame}=await import('../src/features/observable/capillaryCompare.ts');
const {packetCenter}=await import('../src/features/observable/capillaryWave.ts');
const m=JSON.parse(readFileSync('public/observable/capillary-wave/comparison-manifest.json','utf8'));
assert.deepEqual(COMPARE_FRAMES,m.frameIndices);assert.equal(m.columns,4);assert.equal(m.rows,3);assert.equal(m.tileWidth,384);assert.equal(m.tileHeight,240);assert.equal(m.mediaFps,24);
for(const [j,i] of COMPARE_FRAMES.entries()){const f=compareFrame(j);assert.equal(f.frame,i);assert.equal(f.timeS,i*.5/119);assert.equal(f.row,Math.floor(j/4));assert.equal(f.col,j%4);assert.deepEqual(f.positions,[0,1,2].map(b=>packetCenter(b,i).positionM));}
assert.equal(compareFrame(0).timeS,0);assert.equal(compareFrame(10).timeS,.5);assert(Math.abs(compareFrame(10).leadCm-13.17460833)<1e-8);
for(const b of COMPARE_NAMES){const s=m.sources[b];assert.equal(s.tileRGBSHA256.length,11);assert.equal(new Set(s.tileRGBSHA256).size,11);for(const [file,hash] of [[b+'.mp4',s.sourceSHA256],[b+'-compare.webp',s.atlasSHA256]])assert.equal(createHash('sha256').update(readFileSync('public/observable/capillary-wave/'+file)).digest('hex'),hash);}
for(const v of [-1,11,1.2,NaN,Infinity])assert.throws(()=>compareFrame(v));
console.log('33 exact native frame indices / 3 atlas hashes / synchronized centroids verified');
