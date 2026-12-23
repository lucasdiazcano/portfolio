// Regenerate the public preview images and measured RMS audio envelope from
// the assembled publication, without any private production assets.
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {SOURCE,SHOTS} from '../src/app/[locale]/components/demos/documentaryEdit.ts';
mkdirSync('public/demos/editor',{recursive:true});
const data={};
for(const {id,at,lo,hi} of SHOTS){
 execFileSync('ffmpeg',['-v','error','-ss',String(at),'-i','public'+SOURCE.file,'-frames:v','1','-vf','scale=960:-2','-c:v','libwebp','-quality','84','-y','public/demos/editor/shot-'+at+'.webp']);
 const pcm=execFileSync('ffmpeg',['-v','error','-ss',String(lo),'-i','public'+SOURCE.file,'-t',String(hi-lo),'-vn','-ac','1','-ar','8000','-f','s16le','-']);
 const samples=pcm.length/2, rms=[];
 for(let i=0;i<samples;i+=1000){let sum=0;const n=Math.min(1000,samples-i);for(let j=0;j<n;j++)sum+=pcm.readInt16LE((i+j)*2)**2;rms.push(Math.round(Math.min(1,4*Math.sqrt(sum/n)/32768)*1000)/1000);}
 data[id]=rms;
}
writeFileSync('src/app/[locale]/components/demos/PerceptionWaveforms.json',JSON.stringify(data)+'\n');
