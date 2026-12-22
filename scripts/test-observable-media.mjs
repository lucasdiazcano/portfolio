import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assembleBundle } from './assemble-media.mjs';
const sha = b => createHash('sha256').update(b).digest('hex');
test('media bundle assembles exactly, reuses correct output, rejects corrupt input atomically', () => {
  const dir = mkdtempSync(join(tmpdir(),'media-bundle-test-'));
  try {
    const a = Buffer.from([2,4,6]), b = Buffer.from([1,3,5]), result = Buffer.concat([a,b]);
    const manifest = join(dir, 'manifest.json'), dest = join(dir,'film.mp4');
    writeFileSync(join(dir,'part-000.bin'),a);writeFileSync(join(dir,'part-001.bin'),b);
    writeFileSync(manifest,JSON.stringify({schema:1,bytes:6,sha256:sha(result),parts:[a,b].map((v,i)=>({name:'part-00'+i+'.bin',bytes:v.length,sha256:sha(v)}))}));
    assert.deepEqual(assembleBundle(manifest,dest),{bytes:6,reused:false});
    assert.deepEqual(readFileSync(dest),result);
    assert.deepEqual(assembleBundle(manifest,dest),{bytes:6,reused:true});
    writeFileSync(dest,'old');writeFileSync(join(dir,'part-001.bin'),'bad');
    assert.throws(()=>assembleBundle(manifest,dest),/checksum mismatch/);assert.equal(readFileSync(dest,'utf8'),'old');
  } finally {rmSync(dir,{recursive:true,force:true});}
});
