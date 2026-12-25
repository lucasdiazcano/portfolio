'use client';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import Image from 'next/image';
import type {CaseLocale} from '@/features/observable/caseRegistry';
import {BINS,filmScopes,columnStats,scopeRaster,type FilmScopes,type ScopeChannel} from './filmScopes';
import css from './DocumentaryColorScope.module.css';
const labels={
 en:{title:'Color monitor',before:'Earlier frame',after:'Next frame',wave:'Brightness waveform',rgb:'RGB parade',column:'Inspect vertical strip',loading:'Reading source pixels…',error:'The frame could not be decoded.',mean:'Mean Y′ code',low:'Y′ ≤16',high:'Y′ ≥239',pixels:'Pixels',quantiles:'10th / median / 90th percentile',axis:'Display code · 0–255',note:'Every pixel contributes to a waveform: horizontal position is preserved, vertical position is replaced by its 8-bit display value. Brighter marks mean more samples at that level (fixed logarithmic occupancy). Weights follow BT.709; browser-decoded RGB is not a measurement of light, camera exposure, legal broadcast range or clipping. Includes titles and letterbox bars. No grading is applied.'},
 es:{title:'Monitor de color',before:'Fotograma anterior',after:'Fotograma siguiente',wave:'Forma de onda de brillo',rgb:'Desfile RGB',column:'Inspeccionar franja vertical',loading:'Leyendo los píxeles…',error:'No se pudo decodificar el fotograma.',mean:'Código Y′ medio',low:'Y′ ≤16',high:'Y′ ≥239',pixels:'Píxeles',quantiles:'Percentiles 10 / mediana / 90',axis:'Código de imagen · 0–255',note:'Cada píxel contribuye a la forma de onda: se conserva su posición horizontal y la coordenada vertical pasa a ser su valor de imagen de 8 bits. Las marcas más luminosas indican más muestras en ese nivel (ocupación logarítmica fija). Pesos BT.709; el RGB decodificado no mide luz, exposición de cámara, rango legal televisivo ni recorte. Incluye títulos y bandas negras. No se aplica corrección de color.'}
} as const;
const cache=new Map<string,FilmScopes>();
function ScopePlot({data,channel,column,label}:{data:FilmScopes;channel:ScopeChannel;column:number;label:string}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const ctx=ref.current?.getContext('2d');if(!ctx)return;
  const im=ctx.createImageData(data.bins,256);im.data.set(scopeRaster(data,channel));ctx.putImageData(im,0,0);
 },[data,channel]);
 return <div className={css.plot}><div className={css.axis}><span>255</span><span>192</span><span>128</span><span>64</span><span>0</span></div><div className={css.plotImage}>
 <canvas ref={ref} width={data.bins} height={256} aria-label={label} role="img"/>
 <span className={css.grid} aria-hidden="true"/><span className={css.cursor} style={{left:(column+.5)/data.bins*100+'%'}} aria-hidden="true"/>
 </div><div className={css.plotLabel}>{['Y′','R','G','B'][channel]}</div></div>
}
export function DocumentaryColorScope({locale,itemId}:{locale:CaseLocale;itemId:string}){
 const t=labels[locale];const [frame,setFrame]=useState<'before'|'after'>('after');const [mode,setMode]=useState<'luma'|'rgb'>('luma');const [column,setColumn]=useState(63);
 const url='/observable/continuity/'+itemId+'-'+frame+'.webp';
 const [loaded,setLoaded]=useState<{url:string;data:FilmScopes|null}|null>(null);
 const data=loaded?.url===url?loaded.data:null;const failed=loaded?.url===url&&!data;
 useEffect(()=>{
  let cancelled=false;
  const load=async()=>{try{
   const hit=cache.get(url);if(hit){if(!cancelled)setLoaded({url,data:hit});return;}
   const img=new window.Image();img.src=url;await img.decode();if(cancelled)return;
   const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');
   ctx.drawImage(img,0,0);const result=filmScopes(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
   // Six published inputs at most; retain only counts, not source pixels.
   if(cache.size>=6)cache.delete(cache.keys().next().value!);cache.set(url,result);
   if(!cancelled)setLoaded({url,data:result});
  }catch{if(!cancelled)setLoaded({url,data:null});}};
  void load();return()=>{cancelled=true};
 },[url]);
 const inspect=(e:PointerEvent<HTMLDivElement>)=>{
  if(e.type==='pointerdown')e.currentTarget.setPointerCapture(e.pointerId);
  else if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
  const r=e.currentTarget.getBoundingClientRect();setColumn(Math.max(0,Math.min(BINS-1,Math.floor((e.clientX-r.left)/r.width*BINS))));
 };
 const channels:ScopeChannel[]=mode==='luma'?[0]:[1,2,3];
 return <div className={css.root} data-scope-ready={Boolean(data)}>
  <div className={css.toolbar}><div role="group" aria-label={t.title}>{(['before','after'] as const).map(k=><button key={k} type="button" aria-pressed={k===frame} onClick={()=>setFrame(k)}>{t[k]}</button>)}</div>
  <div role="group" aria-label={t.axis}><button type="button" aria-pressed={mode==='luma'} onClick={()=>setMode('luma')}>{t.wave}</button><button type="button" aria-pressed={mode==='rgb'} onClick={()=>setMode('rgb')}>{t.rgb}</button></div></div>
  <div className={css.instrument}><div className={css.source}>
   <div className={css.frame} onPointerDown={inspect} onPointerMove={inspect}>
    <Image src={url} width={1280} height={720} alt={t[frame]} unoptimized/>
    <span className={css.band} aria-hidden="true" style={{left:column/BINS*100+'%',width:100/BINS+'%'}}/>
   </div>
   <label className={css.control}>{t.column}<span>{(100*(column+.5)/BINS).toFixed(1)}%</span><input aria-label={t.column} type="range" min={0} max={BINS-1} value={column} onChange={e=>setColumn(Number(e.target.value))}/></label>
  </div><div className={css.scope}>
   <div className={css.axisTitle}>{t.axis}</div>
   {data?<div className={css.plots} data-channels={mode}>{channels.map(c=><ScopePlot key={c} data={data} channel={c} column={column} label={t.axis+' '+['Y′','R','G','B'][c]}/>)}</div>:<p role="status">{failed?t.error:t.loading}</p>}
   {data&&<div className={css.quantiles} aria-live="polite"><span>{t.quantiles}</span>{channels.map(c=><strong key={c}>{['Y′','R','G','B'][c]} {columnStats(data,column,c).join(' / ')}</strong>)}</div>}
  </div></div>
  {data&&<dl className={css.stats}><div><dt>{t.mean}</dt><dd>{data.mean.toFixed(1)}</dd></div><div><dt>{t.low}</dt><dd>{(100*data.low/data.total).toFixed(2)}%</dd></div><div><dt>{t.high}</dt><dd>{(100*data.high/data.total).toFixed(2)}%</dd></div><div><dt>{t.pixels}</dt><dd>{data.total.toLocaleString(locale)}</dd></div></dl>}
  <p className={css.note}>{t.note}</p>
 </div>;
}
