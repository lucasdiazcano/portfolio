import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filamentMode} from '../src/features/observable/matterLabSurfaces.ts';
test('filament normalization preserves cross-sectional volume with capped ends',()=>{
 for(const t of [0,1,6,12,22]){
  const {amplitude,scale}=filamentMode(t);let base=0,area=0;
  for(let i=0;i<20000;i++){const u=(i+.5)/20000,x=Math.min(1,u/.12),y=Math.min(1,(1-u)/.12),c=Math.sin(x*Math.PI/2)*Math.sin(y*Math.PI/2);base+=c;area+=c*(1+amplitude*Math.cos(4*Math.PI*u-.85*t))*scale*scale}
  assert.ok(Math.abs(area/base-1)<1e-6);
 }
});
