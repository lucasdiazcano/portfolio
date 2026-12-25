import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../src/features/observable/MatterLiveLab.tsx',import.meta.url),'utf8');
const registry=readFileSync(new URL('../src/features/observable/caseRegistry.ts',import.meta.url),'utf8');
test('public solver frame is explicitly opt-in with removable isolated session',()=>{
  assert.match(ui,/useState<'volume'\|'cpu'\|null>\(null\)/);
  assert.match(ui,/\{liveMode&&<iframe key=\{liveMode\}/);
  assert.match(ui,/setLiveMode\(null\)/);
  assert.match(ui,/start\.current\?\.focus\(\)/);
  assert.match(ui,/sandbox="allow-scripts allow-same-origin"/);
  assert.match(ui,/referrerPolicy="no-referrer"/);
  assert.match(ui,/matterLaboratoryUrl\+'\?view=cpu'/);
  assert.match(registry,/https:\/\/lucasdiazcano\.github\.io\/matter-engine\//);
  assert.doesNotMatch(ui,/postMessage|allow-top-navigation|allow-popups/);
});
