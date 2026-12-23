export const SOURCE = {file:'/demos/documentary-engine-en.mp4', sha256:'857ab6623ad7ba19b17a5cdf33e2f57f5ab991aeae52099fbdb5e0ea5e520331', bytes:22212179, duration:600, fps:24} as const;
export const SHOTS = [
 {id:'mist',at:4,lo:0,hi:11,title:['Mist / scattering','Niebla / dispersión']},
 {id:'refraction',at:44,lo:39,hi:53,title:['Glass / refraction','Vidrio / refracción']},
 {id:'retina',at:90,lo:85,hi:97,title:['Retina / signals','Retina / señales']},
 {id:'shadow',at:126,lo:120,hi:137,title:['Shadow / context','Sombra / contexto']},
 {id:'continuity',at:217,lo:210,hi:223,title:['Occlusion / continuity','Oclusión / continuidad']},
 {id:'forest',at:365,lo:360,hi:372,title:['Light / time','Luz / tiempo']},
 {id:'matter',at:510,lo:505,hi:516,title:['Matter / appearance','Materia / apariencia']},
 {id:'eye',at:582,lo:580,hi:589,title:['Eye / synthesis','Ojo / síntesis']},
] as const;
export type Clip={id:string;start:number;end:number};
export const initialEdit=():Clip[]=>SHOTS.map(s=>({id:s.id,start:s.lo,end:s.hi}));
export const validEdit=(clips:Clip[])=>clips.length>0&&new Set(clips.map(c=>c.id)).size===clips.length&&clips.every(c=>{
 const s=SHOTS.find(x=>x.id===c.id);
 return !!s&&Number.isInteger(c.start)&&Number.isInteger(c.end)&&c.start>=s.lo&&c.end<=s.hi&&c.end-c.start>=2;
});
export const duration=(clips:Clip[])=>clips.reduce((n,c)=>n+c.end-c.start,0);
export function moveClip(clips:Clip[],id:string,step:number){
 const i=clips.findIndex(c=>c.id===id),j=i+step;if(i<0||j<0||j>=clips.length)return clips;
 const next=clips.slice();[next[i],next[j]]=[next[j],next[i]];return next;
}
export function manifest(clips:Clip[]){
 if(!validEdit(clips))throw Error('Invalid edit');
 let cursor=0;
 return {schema:1,kind:'portfolio-edit-decision-list',source:SOURCE,edit:clips.map(c=>{
 const inputFrame=c.start*SOURCE.fps, frames=(c.end-c.start)*SOURCE.fps;
 const outputFrame=cursor;cursor+=frames;
 return {id:c.id,inputFrame,frames,outputFrame};
 }),totalFrames:cursor};
}
export async function sha256(bytes:BufferSource){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
