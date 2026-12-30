// Deterministic PNG witnesses from actual browser raster, no external assets.
import {mkdirSync,writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';
import {MIRAGE,DEFAULT_MIRAGE,mirageRaster} from '../src/features/observable/thermalMirage.ts';
function crc32(bytes){let c=0xffffffff;for(const v of bytes){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function chunk(type,bytes){const name=Buffer.from(type),n=Buffer.alloc(4),crc=Buffer.alloc(4);n.writeUInt32BE(bytes.length);crc.writeUInt32BE(crc32(Buffer.concat([name,bytes])));return Buffer.concat([n,name,bytes,crc])}
const {width:w,height:h}=MIRAGE,head=Buffer.alloc(13);head.writeUInt32BE(w);head.writeUInt32BE(h,4);head[8]=8;head[9]=2;
const out=new URL('../public/observable/mirage/',import.meta.url);mkdirSync(out,{recursive:true});
for(const [name,delta] of [['uniform',0],['warm',DEFAULT_MIRAGE.delta]]){
 const rgba=mirageRaster(delta,DEFAULT_MIRAGE.distance),raw=Buffer.alloc(h*(1+3*w));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=4*(y*w+x),b=y*(1+3*w)+1+3*x;raw[b]=rgba[a];raw[b+1]=rgba[a+1];raw[b+2]=rgba[a+2]}
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);writeFileSync(new URL(name+'.png',out),png);console.log(name,png.length)
}
