'use client';

import {useId,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from '@/features/observable/caseRegistry';
import {documentaryEvidenceEvent} from '@/features/observable/productionEvidence';
import evidence from './filmScaleEvidence.json';
import s from './FilmScaleLab.module.css';

const copy={
 en:{kicker:'DOCUMENTARY / SPATIAL FREQUENCY',heading:'How much detail makes a picture?',intro:'Separate broad forms from fine texture in actual public film frames. Choose a spatial scale and slide the boundary to see exactly what the Gaussian filter removes.',frames:['Human eye','Forest light'],frame:'Source frame',scale:'Gaussian width (σ)',source:'Original',base:'Smoothed image',detail:'Signed detail',boundary:'Original / smooth comparison',formula:'Linear RGB = smooth RGB + residual RGB',rms:'Detail luminance RMS',clip:'Detail display clipped',recon:'Numerical reconstruction error',legend:'Relative linear luminance residual',watch:'See frame in film',note:'This is an image-processing demonstration inspired by Burt and Adelson, not a model of human eyesight. We assume sRGB for the published 960 × 540 editor stills; linearized RGB values are display-referred, not measurements of scene light. The normalized Gaussian uses reflected boundaries and a 4σ kernel radius and includes original titles and letterboxing. The signed grayscale detail map uses a fixed range, with neutral gray representing zero. Values outside the range are clipped only for this display. The underlying unquantized RGB decomposition reconstructs the original; the displayed images are not additive layers. No sharpening, hallucinated detail or hidden AI processing.',fallback:'The default decomposition is visible without JavaScript; controls require it.',error:'Image unavailable. The source still remains available below.'},
 es:{kicker:'DOCUMENTARY / FRECUENCIA ESPACIAL',heading:'¿Cuánto detalle construye una imagen?',intro:'Separá las formas amplias de las texturas finas en fotogramas de la película pública. Elegí una escala espacial y deslizá la frontera para ver exactamente qué elimina el filtro gaussiano.',frames:['Ojo humano','Luz del bosque'],frame:'Fotograma fuente',scale:'Ancho gaussiano (σ)',source:'Original',base:'Imagen suavizada',detail:'Detalle con signo',boundary:'Comparación original / suavizada',formula:'RGB lineal = RGB suavizado + RGB residual',rms:'RMS de luminancia residual',clip:'Mapa de detalle saturado',recon:'Error numérico de reconstrucción',legend:'Residuo de luminancia lineal relativa',watch:'Ver fotograma en la película',note:'Demostración de procesamiento de imágenes inspirada en Burt y Adelson, no un modelo de la visión humana. Se asume sRGB para los fotogramas publicados de 960 × 540; el RGB lineal se refiere a pantalla, no mide la luz de la escena. El gaussiano normalizado usa borde reflejado y radio 4σ; incluye títulos y bandas. El mapa gris con signo usa un rango fijo, con gris neutro para cero. Los valores fuera del rango se recortan solo para visualizar. La descomposición RGB sin cuantizar reconstruye el original; las imágenes mostradas no son capas aditivas. No se enfoca ni se inventan detalles con IA.',fallback:'La descomposición inicial se ve sin JavaScript; los controles lo requieren.',error:'Imagen no disponible. El fotograma fuente sigue accesible abajo.'}
} as const;

export function FilmScaleLab({locale}:{locale:CaseLocale}){
 const t=copy[locale],id=useId(),[frameIndex,setFrameIndex]=useState(1),[scaleIndex,setScaleIndex]=useState(1),[split,setSplit]=useState(50),[failure,setFailure]=useState('');
 const frame=evidence.frames[frameIndex],scale=frame.scales[scaleIndex];
 const assetKey=frame.id+'-'+scale.sigma;
 const chooseFrame=(i:number)=>{setFrameIndex(i);setFailure('');};
 const chooseScale=(i:number)=>{setScaleIndex(i);setFailure('');};
 const watch=()=>{document.dispatchEvent(new CustomEvent(documentaryEvidenceEvent,{detail:frame.seconds}));document.getElementById('product-demo')?.scrollIntoView({block:'center',behavior:'instant'});};
 const fmt=(value:number,digits=3)=>value.toLocaleString(locale,{maximumFractionDigits:digits,minimumFractionDigits:digits});
 const clock=(time:number)=>`${Math.floor(time/60).toString().padStart(2,'0')}:${(time%60).toString().padStart(2,'0')}`;
 return <section id="film-scale-lab" tabIndex={-1} data-case-stop className={s.shell} aria-labelledby={id+'-heading'} data-film-scale={assetKey}>
  <header className={s.head}><div><p className={s.kicker}>{t.kicker}</p><h2 id={id+'-heading'}>{t.heading}</h2><p>{t.intro}</p></div><button type="button" className={s.watch} onClick={watch}>{t.watch} ↗</button></header>
  <div className={s.controls}>
   <fieldset><legend>{t.frame}</legend><div className={s.options}>{evidence.frames.map((item,i)=><button key={item.id} type="button" aria-pressed={i===frameIndex} onClick={()=>chooseFrame(i)}>{t.frames[i]} <small>{clock(item.seconds)}</small></button>)}</div></fieldset>
   <fieldset><legend>{t.scale}</legend><div className={s.options}>{evidence.sigmas.map((sigma,i)=><button key={sigma} type="button" aria-pressed={i===scaleIndex} onClick={()=>chooseScale(i)}>{sigma} px</button>)}</div></fieldset>
  </div>
  <div className={s.visual}>
   <figure><div className={s.picture}>
    <Image src={frame.source} alt={t.frames[frameIndex]+': '+t.source} width={evidence.width} height={evidence.height} unoptimized loading="lazy"/>
    <Image className={s.over} src={scale.base} alt={t.base} width={evidence.width} height={evidence.height} unoptimized loading="lazy" onError={()=>setFailure(assetKey)} style={{clipPath:`inset(0 0 0 ${split}%)`}}/>
    <span aria-hidden="true" className={s.line} style={{left:split+'%'}}/>
    {split>0&&<span className={s.left}>{t.source}</span>}{split<100&&<span className={s.right}>{t.base}</span>}
   </div><figcaption className={s.slider}><label htmlFor={id+'-split'}>{t.boundary}</label><input id={id+'-split'} type="range" min="0" max="100" value={split} onChange={e=>setSplit(Number(e.target.value))}/><output>{split}%</output></figcaption></figure>
   <figure><div className={s.picture}><Image src={scale.detail} alt={t.detail+' · '+t.frames[frameIndex]} width={evidence.width} height={evidence.height} unoptimized loading="lazy" onError={()=>setFailure(assetKey)}/><span className={s.left}>{t.detail}</span></div><figcaption className={s.legend}><span>−{evidence.detailRange}</span><i aria-hidden="true"/><span>+{evidence.detailRange}</span><small>{t.legend}</small></figcaption></figure>
  </div>
  <div className={s.measurement}><b>{t.formula}</b><dl aria-live="polite"><div><dt>{t.rms}</dt><dd data-scale-rms={scale.rmsLuminance}>{fmt(scale.rmsLuminance,4)}</dd></div><div><dt>{t.clip}</dt><dd>{fmt(100*scale.clippedFraction,2)}%</dd></div><div><dt>{t.recon}</dt><dd>{scale.reconstructionMax.toExponential(1)}</dd></div></dl></div>
  {failure===assetKey&&<p role="status" className={s.note}>{t.error} <a href={frame.source}>{t.source} ↗</a></p>}
  <footer className={s.note}>{t.note} <a href="https://doi.org/10.1109/TCOM.1983.1095851" target="_blank" rel="noreferrer">Burt &amp; Adelson (1983) ↗</a></footer>
  <noscript><p className={s.note}>{t.fallback}</p></noscript>
 </section>;
}
