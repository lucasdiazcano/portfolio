import assert from 'node:assert/strict';
import {PHOSPHORS,DEFAULT_DISPLAY,parseDisplay,parseStoredDisplay,displayPixel,linearPhosphor,luminance,hexLinear,LEGACY_TINT} from '../src/app/[locale]/components/3d/display/phosphor.ts';
assert.equal(parseDisplay(null),DEFAULT_DISPLAY);assert.equal(parseStoredDisplay('bad json'),DEFAULT_DISPLAY);
assert.deepEqual(parseDisplay({phosphor:'x',brightness:Infinity}),DEFAULT_DISPLAY);
assert.equal(parseDisplay({phosphor:'amber',brightness:100}).brightness,1.15);assert.equal(parseDisplay({phosphor:'ice',brightness:-4}).brightness,.8);
const base=hexLinear(PHOSPHORS.green).map((v,i)=>v*LEGACY_TINT[i]);
const report=[];
for(const phosphor of Object.keys(PHOSPHORS)){
 const settings={phosphor,brightness:1};
 assert.deepEqual(displayPixel([0,0,0],settings),[0,0,0]);
 let last=-1;
 for(let i=0;i<=100;i++){
  const input=base.map(v=>v*i/100),rgb=displayPixel(input,settings);
  assert(rgb.every(v=>Number.isFinite(v)&&v>=0&&v<=1+1e-14));
  assert(luminance(rgb)>=last-1e-14);last=luminance(rgb);
  if(phosphor==='green')assert.deepEqual(rgb,input);
 }
 const got=displayPixel(base,settings),target=hexLinear(PHOSPHORS[phosphor]);
 if(phosphor!=='green')assert(got.every((v,i)=>Math.abs(v-target[i])<1e-12),phosphor+' reference mapping');
 const p=linearPhosphor(phosphor);assert(p.every(Number.isFinite));
 if(phosphor==='amber'||phosphor==='ice'){const input=base.map(v=>v*.4),mapped=displayPixel(input,settings);assert(Math.abs(luminance(mapped)-luminance(input))<1e-12);}
 report.push({phosphor,reference:got,brightness:luminance(got)});
}
console.log(report);
