// Deterministic RGB PNG no-JS witnesses, generated from the actual browser raster.
import {mkdirSync,writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';
import {SCHLIEREN,DEFAULT,schlierenRaster} from '../src/features/observable/thermalSchlieren.ts';
function crc32(bytes){let c=0xffffffff;for(const v of bytes){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function chunk(type,bytes){const name=Buffer.from(type),n=Buffer.alloc(4),crc=Buffer.alloc(4);n.writeUInt32BE(bytes.length);crc.writeUInt32BE(crc32(Buffer.concat([name,bytes])));return Buffer.concat([n,name,bytes,crc])}
const n=SCHLIEREN.size,head=Buffer.alloc(13);head.writeUInt32BE(n);head.writeUInt32BE(n,4);head[8]=8;head[9]=2;
const out=new URL('../public/observable/schlieren/',import.meta.url);mkdirSync(out,{recursive:true});
for(const kind of ['thermal','optical']){
 const rgba=schlierenRaster(kind,DEFAULT.delta,DEFAULT.slit,DEFAULT.cut,DEFAULT.knife),raw=Buffer.alloc(n*(1+3*n));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=4*(y*n+x),b=y*(1+3*n)+1+3*x;raw[b]=rgba[a];raw[b+1]=rgba[a+1];raw[b+2]=rgba[a+2]}
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
 writeFileSync(new URL(kind+'.png',out),png);console.log(kind,png.length)
}
