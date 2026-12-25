'use client';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import Image from 'next/image';
import type {CaseLocale} from '@/features/observable/caseRegistry';
import {BINS,filmScopes,columnStats,scopeRaster,type FilmScopes,type ScopeChannel} from './filmScopes';
import {vectorscope,vectorRaster,vectorPoint,chroma709,type VectorScope} from './vectorscope';
import css from './DocumentaryColorScope.module.css';
const labels={
 en:{title:'Color monitor',before:'Earlier frame',after:'Next frame',wave:'Brightness waveform',rgb:'RGB parade',vector:'Vectorscope',vectorAxis:'Normalized Cb / Cr · full-range',vectorInspect:'Whole frame · every pixel contributes',vectorNeutral:'Near-neutral pixels (radius ≤ 0.025)',vectorMean:'Mean chroma radius',vectorRms:'RMS chroma radius',vectorOccupied:'Occupied bins',vectorCentroid:'Mean Cb / Cr',vectorNote:'Each pixel contributes one chroma sample. Cb is horizontal and Cr is vertical; the center is neutral. Boundary and R/G/B/C/M/Y markers are projections of the full-range RGB coding cube, not calibrated broadcast targets. The gold cross marks the mean chroma coordinates; opposing colors can cancel in that mean. Brightness shows a fixed logarithmic fraction of all pixels, with the same transfer for every frame. The BT.709-derived nonlinear RGB calculation includes titles and letterbox bars; it is not an encoded YCbCr signal, white balance measurement or calibrated display gamut. No grading is applied.',column:'Inspect vertical strip',loading:'Reading source pixels…',error:'The frame could not be decoded.',mean:'Mean Y′ code',low:'Y′ ≤16',high:'Y′ ≥239',pixels:'Pixels',quantiles:'10th / median / 90th percentile',axis:'Display code · 0–255',note:'Every pixel contributes to a waveform: horizontal position is preserved, vertical position is replaced by its 8-bit display value. Brighter marks mean more samples at that level (fixed logarithmic occupancy). Weights follow BT.709; browser-decoded RGB is not a measurement of light, camera exposure, legal broadcast range or clipping. Includes titles and letterbox bars. No grading is applied.'},
 es:{title:'Monitor de color',before:'Fotograma anterior',after:'Fotograma siguiente',wave:'Forma de onda de brillo',rgb:'Desfile RGB',vector:'Vectorescopio',vectorAxis:'Cb / Cr normalizados · rango completo',vectorInspect:'Fotograma completo · cada píxel contribuye',vectorNeutral:'Píxeles casi neutros (radio ≤ 0,025)',vectorMean:'Radio cromático medio',vectorRms:'Radio cromático RMS',vectorOccupied:'Celdas ocupadas',vectorCentroid:'Cb / Cr medios',vectorNote:'Cada píxel aporta una muestra cromática. Cb es horizontal y Cr vertical; el centro corresponde a tonos neutros. El contorno y las marcas R/G/B/C/M/Y son proyecciones del cubo de códigos RGB de rango completo, no objetivos calibrados de televisión. La cruz dorada marca las coordenadas cromáticas medias; colores opuestos pueden cancelarse en ese promedio. El brillo indica una fracción logarítmica fija de todos los píxeles, con la misma transferencia entre fotogramas. El cálculo de RGB no lineal con pesos BT.709 incluye títulos y bandas negras; no es una señal YCbCr codificada, una medida del balance de blancos ni una gama de pantalla calibrada. No se aplica corrección de color.',column:'Inspeccionar franja vertical',loading:'Leyendo los píxeles…',error:'No se pudo decodificar el fotograma.',mean:'Código Y′ medio',low:'Y′ ≤16',high:'Y′ ≥239',pixels:'Píxeles',quantiles:'Percentiles 10 / mediana / 90',axis:'Código de imagen · 0–255',note:'Cada píxel contribuye a la forma de onda: se conserva su posición horizontal y la coordenada vertical pasa a ser su valor de imagen de 8 bits. Las marcas más luminosas indican más muestras en ese nivel (ocupación logarítmica fija). Pesos BT.709; el RGB decodificado no mide luz, exposición de cámara, rango legal televisivo ni recorte. Incluye títulos y bandas negras. No se aplica corrección de color.'}
} as const;
type ScopeBundle={wave:FilmScopes;vector:VectorScope};
const cache=new Map<string,ScopeBundle>();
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
const targets=[
 {id:'R',rgb:[255,0,0],color:'#ff8587',lx:0,ly:-4},
 {id:'M',rgb:[255,0,255],color:'#f4a7ee',lx:5,ly:-5},
 {id:'B',rgb:[0,0,255],color:'#8db5ff',lx:6,ly:1},
 {id:'C',rgb:[0,255,255],color:'#8ce8e8',lx:0,ly:6},
 {id:'G',rgb:[0,255,0],color:'#9deaa6',lx:-3,ly:6},
 {id:'Y',rgb:[255,255,0],color:'#f5d888',lx:-6,ly:1},
] as const;
function plottedPoint(cb:number,cr:number){
 const p=vectorPoint(cb,cr);return {x:10+p.x,y:10+p.y};
}
const gamut=targets.map(({rgb,...rest})=>{
 const {cb,cr}=chroma709(rgb[0],rgb[1],rgb[2]);
 return {...rest,...plottedPoint(cb,cr)};
});
function VectorPlot({data,locale}:{data:VectorScope;locale:CaseLocale}){
 const ref=useRef<HTMLCanvasElement>(null),es=locale==='es';
 const mean=plottedPoint(data.meanCb,data.meanCr);
 useEffect(()=>{const ctx=ref.current?.getContext('2d');if(!ctx)return;
  const im=ctx.createImageData(data.bins,data.bins);im.data.set(vectorRaster(data));ctx.putImageData(im,0,0);
 },[data]);
 const name=es?'Vectorescopio cromático del fotograma completo. Cb positivo hacia la derecha y Cr positivo hacia arriba. Cruces y contorno de referencia RGB; cruz dorada, coordenadas medias.':'Full-frame chroma vectorscope. Positive Cb to the right, positive Cr upward. RGB reference markers and boundary; gold cross shows mean coordinates.';
 return <div className={css.vectorWrap} data-vector-ready data-vector-bins={data.bins}>
  <div className={css.vectorTop}><span>Cr +0.5</span><span>{es?'Códigos RGB · no calibrado':'RGB codes · uncalibrated'}</span></div>
  <div className={css.vectorSquare} role="img" aria-label={name}>
   <canvas ref={ref} width={data.bins} height={data.bins} className={css.vectorCanvas} aria-hidden="true"/>
   <svg viewBox="0 0 120 120" className={css.vectorOverlay} aria-hidden="true">
    <rect x="10" y="10" width="100" height="100" stroke="#4b6074" strokeWidth=".55" fill="none"/>
    {[35,85].map(q=><path key={q} d={`M${q} 10V110M10 ${q}H110`} stroke="#61768b" strokeOpacity=".48" strokeWidth=".35" strokeDasharray="2 2"/>)}
    <path d="M60 10V110M10 60H110" stroke="#8aa4ba" strokeOpacity=".8" strokeWidth=".55"/>
    <polygon points={gamut.map(p=>`${p.x},${p.y}`).join(' ')} stroke="#b1c3d1" strokeWidth=".55" strokeDasharray="2 2" fill="none"/>
    {gamut.map(p=><g key={p.id}><circle cx={p.x} cy={p.y} r="1.45" stroke={p.color} strokeWidth=".7" fill="#06111c"/><text x={p.x+p.lx} y={p.y+p.ly} textAnchor="middle" dominantBaseline="central" fill={p.color}>{p.id}</text></g>)}
    <circle cx="60" cy="60" r="1" fill="none" stroke="#d7e3ee" strokeWidth=".45"/>
    <circle cx={mean.x} cy={mean.y} r="2.6" fill="none" stroke="#f4d38d" strokeWidth=".75"/>
    <path d={`M${mean.x-3.8} ${mean.y}H${mean.x+3.8}M${mean.x} ${mean.y-3.8}V${mean.y+3.8}`} stroke="#f4d38d" strokeWidth=".7" />
   </svg>
  </div>
  <div className={css.vectorBottom}><span>Cb −0.5</span><span>{es?'Neutro · centro':'Neutral · center'}</span><span>Cb +0.5</span></div>
  <div className={css.vectorLegend}><span>Cr −0.5</span><span><i/>{es?'Media Cb/Cr':'Mean Cb/Cr'}</span></div>
 </div>;
}

export function DocumentaryColorScope({locale,itemId}:{locale:CaseLocale;itemId:string}){
 const t=labels[locale];const [frame,setFrame]=useState<'before'|'after'>('after');const [mode,setMode]=useState<'luma'|'rgb'|'vector'>('luma');const [column,setColumn]=useState(63);
 const url='/observable/continuity/'+itemId+'-'+frame+'.webp';
 const [loaded,setLoaded]=useState<{url:string;data:ScopeBundle|null}|null>(null);
 const bundle=loaded?.url===url?loaded.data:null;const data=bundle?.wave??null;const vector=bundle?.vector??null;const failed=loaded?.url===url&&!bundle;const vectorMode=mode==='vector';
 useEffect(()=>{
  let cancelled=false;
  const load=async()=>{try{
   const hit=cache.get(url);if(hit){if(!cancelled)setLoaded({url,data:hit});return;}
   const img=new window.Image();img.src=url;await img.decode();if(cancelled)return;
   const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');
   ctx.drawImage(img,0,0);const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   const result={wave:filmScopes(rgba,canvas.width,canvas.height),vector:vectorscope(rgba,canvas.width,canvas.height)};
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
 const fmt=(v:number,d=3)=>v.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 return <div className={css.root} data-scope-ready={Boolean(data)} data-scope-mode={mode}>
  <div className={css.toolbar}><div role="group" aria-label={t.title}>{(['before','after'] as const).map(k=><button key={k} type="button" aria-pressed={k===frame} onClick={()=>setFrame(k)}>{t[k]}</button>)}</div>
  <div role="group" aria-label={locale==='es'?'Tipo de monitor':'Scope type'}><button type="button" aria-pressed={mode==='luma'} onClick={()=>setMode('luma')}>{t.wave}</button><button type="button" aria-pressed={mode==='rgb'} onClick={()=>setMode('rgb')}>{t.rgb}</button><button type="button" aria-pressed={vectorMode} onClick={()=>setMode('vector')}>{t.vector}</button></div></div>
  <div className={css.instrument}><div className={css.source}>
   <div className={`${css.frame} ${vectorMode?css.vectorFrame:''}`} onPointerDown={vectorMode?undefined:inspect} onPointerMove={vectorMode?undefined:inspect}>
    <Image src={url} width={1280} height={720} alt={t[frame]} unoptimized/>
    {!vectorMode&&<span className={css.band} aria-hidden="true" style={{left:column/BINS*100+'%',width:100/BINS+'%'}}/>}
   </div>
   {vectorMode?<p className={css.vectorInspect}>{t.vectorInspect}</p>:<label className={css.control}>{t.column}<span>{(100*(column+.5)/BINS).toFixed(1)}%</span><input aria-label={t.column} type="range" min={0} max={BINS-1} value={column} onChange={e=>setColumn(Number(e.target.value))}/></label>}
  </div><div className={css.scope}>
   <div className={css.axisTitle}>{vectorMode?t.vectorAxis:t.axis}</div>
   {data?(vectorMode&&vector?<VectorPlot data={vector} locale={locale}/>:<div className={css.plots} data-channels={mode}>{channels.map(c=><ScopePlot key={c} data={data} channel={c} column={column} label={t.axis+' '+['Y′','R','G','B'][c]}/>)}</div>):<p role="status">{failed?t.error:t.loading}</p>}
   {data&&!vectorMode&&<div className={css.quantiles} aria-live="polite"><span>{t.quantiles}</span>{channels.map(c=><strong key={c}>{['Y′','R','G','B'][c]} {columnStats(data,column,c).join(' / ')}</strong>)}</div>}
     {vectorMode&&vector&&<dl className={css.vectorStats} aria-live="polite" aria-atomic="true">
    <div><dt>{t.vectorCentroid}</dt><dd data-vector-mean-cb={vector.meanCb} data-vector-mean-cr={vector.meanCr}>{fmt(vector.meanCb)} / {fmt(vector.meanCr)}</dd></div>
    <div><dt>{t.vectorNeutral}</dt><dd data-vector-neutral={vector.neutralFraction}>{fmt(100*vector.neutralFraction,1)}%</dd></div>
    <div><dt>{t.vectorMean}</dt><dd data-vector-mean-chroma={vector.meanChroma}>{fmt(vector.meanChroma)}</dd></div>
    <div><dt>{t.vectorRms}</dt><dd data-vector-rms-chroma={vector.rmsChroma}>{fmt(vector.rmsChroma)}</dd></div>
    <div><dt>{t.vectorOccupied}</dt><dd data-vector-occupied={vector.occupiedBins}>{vector.occupiedBins.toLocaleString(locale)} / {(vector.bins**2).toLocaleString(locale)}</dd></div>
   </dl>}
  </div></div>
  {data&&<dl className={css.stats}><div><dt>{t.mean}</dt><dd>{data.mean.toFixed(1)}</dd></div><div><dt>{t.low}</dt><dd>{(100*data.low/data.total).toFixed(2)}%</dd></div><div><dt>{t.high}</dt><dd>{(100*data.high/data.total).toFixed(2)}%</dd></div><div><dt>{t.pixels}</dt><dd>{data.total.toLocaleString(locale)}</dd></div></dl>}
  <p className={css.note}>{vectorMode?t.vectorNote:t.note}</p>
  <noscript><p className={css.note}>{locale==='es'?'El monitor interactivo requiere JavaScript. El fotograma de referencia sigue visible.':'The interactive monitor requires JavaScript. The reference frame remains visible.'}</p></noscript>
 </div>;
}
