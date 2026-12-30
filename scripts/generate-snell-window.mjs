// Deterministic, dependency-free original RGB PPM output; convert to lossless PNG
// with the local Python Pillow command documented in docs/observable/snell-window.md.
import {mkdirSync,writeFileSync} from 'node:fs';
import {renderSnellWindow,WINDOW_DEPTHS} from '../src/features/observable/snellWindow.ts';
const out=process.argv[2]??'/tmp/snell-poster';
mkdirSync(out,{recursive:true});const size=480;
const save=(name,medium,depth)=>writeFileSync(out+'/'+name+'.ppm',Buffer.concat([Buffer.from(`P6\n${size} ${size}\n255\n`),renderSnellWindow(size,medium,depth)]));
save('air','air',1);
for(const depth of WINDOW_DEPTHS)save('water-'+String(depth).replace('.','-'),'water',depth);
