import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {decodePositiveHalf,decodeLightMix,renderLightMix,srgbCode,srgbCodeReference,displayLightMixPixel,validateLightMixManifest,LIGHT_MIX_CHANNELS,LIGHT_MIX_PIXELS,LIGHT_MIX_BYTES} from '../src/features/observable/sceneLinearLightMix.ts';
const sha=b=>createHash('sha256').update(b).digest('hex');
const m=JSON.parse(fs.readFileSync('src/features/observable/generated/lightMix.json'));
test('source and packed disjoint radiance bases exact hash, dimensions and finite half floats',()=>{
 validateLightMixManifest(m);assert.equal(m.exposure,.6);assert.equal(m.samples,128);assert.equal(m.keyEnergyW,10);assert.deepEqual(m.keyAngles,[-55,55]);assert.deepEqual(m.directIndirectClamp,[0,0]);assert.deepEqual(JSON.parse(fs.readFileSync('public/observable/light-mix/metrics.json')),m);
 assert.equal(sha(fs.readFileSync('public/observable/spatial.glb')),m.sourceSha256);
 const raw=fs.readFileSync('public/observable/light-mix/bases.bin');assert.equal(raw.length,LIGHT_MIX_BYTES);assert.equal(sha(raw),m.assetSha256);
 const a=decodeLightMix(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));assert.equal(a.length,LIGHT_MIX_CHANNELS*3);assert.ok(a.every(x=>Number.isFinite(x)&&x>=0));
 for(const w of ['0.25','0.75']){const r=m.reference[w];assert.ok(r.displayRmseCodes<3.5&&r.relativeLinearRmse<.18&&r.quantizationRmse<.0002);}
 assert.ok(m.endpointChangedPixelFraction>.6&&m.endpointMeanAbsCodes>20);
 assert.ok(fs.statSync('public/observable/light-mix/preview.webp').size>1000);assert.ok(fs.statSync('public/observable/light-mix/validation.webp').size>1000);
});
test('IEEE binary16 positive zero, normal/subnormal and failures',()=>{
 for(const [bits,value] of [[0,0],[0x8000,0],[1,2**-24],[0x3c00,1],[0x4000,2],[0x7bff,65504]])assert.equal(decodePositiveHalf(bits),value);
 for(const bits of [0xbc00,0x7c00,0x7e00,0xfc00])assert.throws(()=>decodePositiveHalf(bits));
 assert.throws(()=>decodeLightMix(new ArrayBuffer(8)));
 const bad=new ArrayBuffer(LIGHT_MIX_BYTES);new DataView(bad).setUint16(0,0x7c00,true);assert.throws(()=>decodeLightMix(bad));
 assert.throws(()=>validateLightMixManifest({...m,bytes:7}));
});
test('optimized OETF matches direct reference at dense and threshold-adjacent samples',()=>{
 for(let i=0;i<=200000;i++)assert.equal(srgbCode(i/200000),srgbCodeReference(i/200000));
 for(let i=0;i<255;i++){const v=(i+.5)/255,x=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;for(const d of [-1e-9,1e-9])assert.equal(srgbCode(x+d),srgbCodeReference(x+d))}
 assert.equal(srgbCode(-1),0);assert.equal(srgbCode(2),255);
});
test('actual scene-linear mixing is not LDR blending; all five weights match direct fixed formula every pixel',()=>{
 const raw=fs.readFileSync('public/observable/light-mix/bases.bin'),a=decodeLightMix(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),out=new Uint8ClampedArray(LIGHT_MIX_PIXELS*4);
 const byWeight=new Map();
 for(const wt of [0,25,50,75,100]){
  const stats=renderLightMix(a,wt,m.exposure,out),w=wt/100,v=1-w,n=LIGHT_MIX_CHANNELS;let sum=0,clip=0;
  for(let i=0,j=0;i<n;i+=3,j+=4){
   const rgb=[0,1,2].map(c=>a[i+c]+w*a[n+i+c]+v*a[2*n+i+c]),y=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2],s=m.exposure/(1+m.exposure*y);sum+=y;if(rgb.some(c=>c*s>1))clip++;
   for(let c=0;c<3;c++)assert.equal(out[j+c],srgbCodeReference(rgb[c]*s));assert.equal(out[j+3],255);
  }
  assert.ok(Math.abs(stats.meanSceneLinear-sum/LIGHT_MIX_PIXELS)<1e-13);assert.equal(stats.clippedFraction,clip/LIGHT_MIX_PIXELS);byWeight.set(wt,Uint8Array.from(out));
 }
 const left=byWeight.get(100),right=byWeight.get(0),middle=byWeight.get(50);
 let changed=0,different=0;for(let i=0;i<middle.length;i+=4){for(let c=0;c<3;c++){if(Math.abs(left[i+c]-right[i+c])>8)changed++;if(middle[i+c]!==Math.round((left[i+c]+right[i+c])/2))different++;}}
 assert.ok(changed>LIGHT_MIX_PIXELS*.4);assert.ok(different>LIGHT_MIX_PIXELS*.3);
 assert.notDeepEqual(displayLightMixPixel(2,0,0,.6),displayLightMixPixel(1,0,0,.6));
});
