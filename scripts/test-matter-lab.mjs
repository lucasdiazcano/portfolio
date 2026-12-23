import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {readLabControls,LAB_SEED,labPhaseTime} from '../src/features/observable/matterLabControls.ts';
test('lab controls are bounded, deterministic, and paused by default',()=>{
 assert.deepEqual(readLabControls({}),{phase:'cloud',seed:LAB_SEED,time:1,playing:false});
 assert.deepEqual(readLabControls({labPhase:'liquid',labSeed:'42',labTime:'6',labPlaying:'true'}),{phase:'liquid',seed:42,time:6,playing:true});
 assert.equal(readLabControls({labSeed:'-1'}).seed,LAB_SEED);
 assert.equal(readLabControls({labSeed:'4294967296'}).seed,LAB_SEED);
 assert.equal(readLabControls({labTime:'Infinity',labPhase:'crystal'}).time,12);
 assert.equal(readLabControls({labTime:'500'}).time,21.9);
 assert.equal(labPhaseTime('cycle'),1);
 assert.deepEqual(readLabControls({labPhase:'refraction'}),{phase:'refraction',seed:LAB_SEED,time:6,playing:false});
});
test('lab is a separate shared scissor seat, not an extra context or 2D imitation',()=>{
 const ui=readFileSync(new URL('../src/app/[locale]/components/demos/MatterEngineDemo.tsx',import.meta.url),'utf8');
 const renderer=readFileSync(new URL('../src/features/observable/renderField.ts',import.meta.url),'utf8');
 const lab=readFileSync(new URL('../src/features/observable/matterLab.ts',import.meta.url),'utf8');
 assert.match(ui,/<Exhibit id="matter-lab"/);
 assert.doesNotMatch(ui,/getContext\(|<canvas/);
 assert.match(lab,/createCloudLiquidHero\(atlas\)/);
 assert.match(renderer,/id==='matter-lab'/);
 assert.match(renderer,/labAtlasController\?\.abort\(\)/);
 assert.match(renderer,/labAtlas\?\.dispose\(\)/);
});

test('dispersion is a separate mode with bounded incidence and no phase clock dependence',()=>{
 assert.deepEqual(readLabControls({labPhase:'dispersion',labIncidence:'99'}),{phase:'dispersion',seed:LAB_SEED,time:1,playing:false,incidence:64});
 assert.equal(readLabControls({labPhase:'dispersion',labIncidence:'NaN'}).incidence,48);
 assert.equal(readLabControls({labPhase:'dispersion',labIncidence:'-1'}).incidence,42);
});
