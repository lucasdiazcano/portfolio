'use client';

import {useEffect,useState,type CSSProperties} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import evidence from './generated/textureFiltering.json';
import s from './TextureFilterLab.module.css';
import {TextureFootprintMicroscope} from './TextureFootprintMicroscope';
import {DEFAULT_PIXEL,displayedPixel,pickedPixel,type Pixel} from './textureFootprint';

type Method='nearest'|'bilinear'|'mip'|'anisotropic';
type Copy=Record<CaseLocale,string>;
type Metric={mae:number;farMae:number;meanTaps:number};
type View={id:string;label:Copy;pitchDeg:number;metrics:Record<Method,Metric>;maxAnisotropy:number;referenceSamples:number;maxReferenceDelta:number};
const data=evidence as {width:number;height:number;views:View[]};
const methods:readonly {id:Method;name:Copy;detail:Copy}[]=[
 {id:'nearest',name:{es:'Vecino próximo',en:'Nearest'},detail:{es:'Un texel por píxel; conserva escalones y aliasing.',en:'One texel per pixel; retains jagged detail and aliasing.'}},
 {id:'bilinear',name:{es:'Bilineal',en:'Bilinear'},detail:{es:'Cuatro texels cercanos, sin abarcar la huella grande.',en:'Four neighbouring texels, without covering a large footprint.'}},
 {id:'mip',name:{es:'Mipmaps',en:'Mipmaps'},detail:{es:'Promedia una región isotrópica para reducir aliasing.',en:'Averages an isotropic region to reduce aliasing.'}},
 {id:'anisotropic',name:{es:'Anisotrópico',en:'Anisotropic'},detail:{es:'Integra varias muestras orientadas según el eje largo de la huella.',en:'Integrates several oriented samples along the long footprint axis.'}},
];
const imgPath=(view:number,method:Method|'reference')=>'/observable/texture-filtering/'+data.views[view].id+'-'+method+'.webp';
const loadImage=(src:string)=>new Promise<void>((resolve,reject)=>{const img=new window.Image();if(typeof img.decode==='function'){img.src=src;void img.decode().then(resolve,reject);}else{img.onload=()=>resolve();img.onerror=()=>reject();img.src=src;}});
export function TextureFilterLab({locale}:{locale:CaseLocale}){
 const es=locale==='es';
 const [selectedView,setView]=useState(0),[selectedMethod,setMethod]=useState<Method>('mip');
 const [active,setActive]=useState<{view:number;method:Method}>({view:0,method:'mip'});
 const [pixel,setPixel]=useState<Pixel>(DEFAULT_PIXEL);
 const [split,setSplit]=useState(50),[zoom,setZoom]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [markerX,markerY]=displayedPixel(pixel,zoom),markerVisible=markerX>=0&&markerX<=1&&markerY>=0&&markerY<=1;
 const pending=(selectedView!==active.view||selectedMethod!==active.method)&&!error;
 const actual=data.views[active.view],metric=actual.metrics[active.method];
 const info=methods.find(m=>m.id===active.method)!;
 const reduction=(1-metric.mae/actual.metrics.mip.mae)*100;
 useEffect(()=>{
   if(selectedView===active.view&&selectedMethod===active.method)return;
   let live=true;
   void Promise.all([loadImage(imgPath(selectedView,selectedMethod)),loadImage(imgPath(selectedView,'reference'))]).then(()=>{if(live){setActive({view:selectedView,method:selectedMethod});setError(false);}},()=>{if(live)setError(true);});
   return()=>{live=false;};
 },[selectedView,selectedMethod,active,retry]);
 const number=(v:number)=>v.toLocaleString(locale,{maximumFractionDigits:1});
 const dec=(v:number)=>v.toLocaleString(locale,{minimumFractionDigits:4,maximumFractionDigits:4});
 const changeView=(i:number)=>{setError(false);setView(i);};
 const changeMethod=(m:Method)=>{setError(false);setMethod(m);};
 return <section id="texture-filtering" data-case-stop tabIndex={-1} className={s.section} aria-labelledby="texture-filtering-title">
  <header className={s.header}>
    <p className={s.tag}>SAE / 07 · {es?'MUESTREO DE TEXTURAS':'TEXTURE SAMPLING'}</p>
    <h2 id="texture-filtering-title">{es?'Un piso, miles de texels.':'One floor, thousands of texels.'}</h2>
    <p>{es?'Al inclinar la cámara, un píxel cubre una región alargada de la textura. Compará cuatro filtros con una integración de referencia y observá cómo desaparecen los patrones espurios sin perder el detalle que todavía puede verse.':'As the camera tilts, a pixel covers an elongated region of the texture. Compare four filters against a reference integration and see how unwanted patterns disappear without discarding the detail that can still be resolved.'}</p>
  </header>
  <div className={s.controls}>
    <div role="group" aria-label={es?'Perspectiva':'Perspective'} className={s.group}>{data.views.map((v,i)=><button type="button" key={v.id} aria-pressed={selectedView===i} onClick={()=>changeView(i)}>{v.label[locale]} <small>{v.pitchDeg}°</small></button>)}</div>
    <div role="group" aria-label={es?'Filtro de textura':'Texture filter'} className={s.group}>{methods.map(m=><button type="button" key={m.id} aria-pressed={selectedMethod===m.id} onClick={()=>changeMethod(m.id)}>{m.name[locale]}</button>)}</div>
  </div>
  <div className={s.stage} data-texture-view={actual.id} data-texture-method={active.method} aria-busy={pending}>
    <div className={s.frame} data-zoom={zoom?'far':'full'} onPointerUp={e=>{if(e.button!==0)return;const b=e.currentTarget.getBoundingClientRect();if(b.width>0&&b.height>0)setPixel(pickedPixel((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height,zoom))}} style={{aspectRatio:data.width+'/'+data.height,'--split':split+'%'} as CSSProperties}>
      <Image className={s.image} src={imgPath(active.view,'reference')} alt={es?'Piso en perspectiva, referencia de integración densa.':'Perspective floor, densely integrated reference.'} width={data.width} height={data.height} unoptimized sizes="(max-width: 760px) 95vw, 82vw"/>
      <div className={s.candidate}><Image className={s.image} src={imgPath(active.view,active.method)} alt={(es?'Muestreo con ':'Sampled using ')+info.name[locale]} width={data.width} height={data.height} unoptimized sizes="(max-width: 760px) 95vw, 82vw"/></div>
      {markerVisible&&<span aria-hidden="true" className={s.pixelMarker} data-footprint-marker style={{left:markerX*100+'%',top:markerY*100+'%'}}/>}<i className={s.divider} aria-hidden="true"/><span className={s.labelLeft}>{info.name[locale]}</span><span className={s.labelRight}>{es?'REFERENCIA':'REFERENCE'}</span>
    </div>
    <div className={s.wipe}><label htmlFor="texture-wipe">{es?'Deslizar comparación':'Move comparison'} <output htmlFor="texture-wipe">{split}%</output></label><input id="texture-wipe" type="range" min={0} max={100} step={1} value={split} onChange={e=>setSplit(Number(e.currentTarget.value))} aria-valuetext={es?split+'% filtro, '+(100-split)+'% referencia':split+'% filter, '+(100-split)+'% reference'}/><button type="button" aria-pressed={zoom} onClick={()=>setZoom(v=>!v)}>{zoom?(es?'Ver todo':'Full view'):(es?'Ampliar zona lejana':'Magnify far detail')}</button></div>
    <p className={s.status} role="status" aria-live="polite">{pending?(es?'Cargando la comparación…':'Loading comparison…'):(es?'Comparación sincronizada.':'Synchronized comparison.')+' '+info.detail[locale]}</p>
    {error&&<p className={s.error} role="alert">{es?'No se pudo cargar la selección. Se conserva la anterior.':'Could not load the selection. The previous view remains.'} <button type="button" onClick={()=>{setError(false);setRetry(n=>n+1)}}>{es?'Reintentar':'Retry'}</button></p>}
  </div>
  <dl className={s.metrics}>
    <div><dt>{es?'Error medio RGB lineal':'Mean linear RGB error'}</dt><dd data-metric="mae">{dec(metric.mae)}</dd><small>{active.method==='anisotropic'&&reduction>0?number(reduction)+(es?'% menos que mipmaps':'% lower than mipmaps'):(es?'respecto de la referencia':'against the reference')}</small></div>
    <div><dt>{es?'Error en zona lejana':'Far-region error'}</dt><dd data-metric="far">{dec(metric.farMae)}</dd><small>{es?'donde el muestreo es difícil':'where sampling is harder'}</small></div>
    <div><dt>{es?'Consultas medias':'Mean probes'}</dt><dd>{number(metric.meanTaps)}</dd><small>{es?'por píxel; no FPS':'per pixel; not FPS'}</small></div>
    <div><dt>{es?'Anisotropía máxima':'Maximum anisotropy'}</dt><dd>{number(actual.maxAnisotropy)}×</dd><small>{es?'ejes de la huella':'footprint axes'}</small></div>
  </dl>
  <TextureFootprintMicroscope locale={locale} pixel={pixel} onPixel={setPixel} pitch={actual.pitchDeg} method={active.method} methodLabel={info.name[locale]} candidateSrc={imgPath(active.view,active.method)} referenceSrc={imgPath(active.view,'reference')} hiddenMarker={!markerVisible}/>
  <p className={s.note}>{es?'Experimento controlado: mismo plano, proyección y textura difusa CC0. Imágenes calculadas en CPU, no un benchmark de GPU ni un render PBR. Cada consulta al filtro puede combinar varios texels. La referencia integra 256 posiciones por píxel, con verificación independiente en una muestra de píxeles. La textura CC0 original de 4 m se reescala a una repetición de 2 m en el modelo, sin mapa de relieve.':'Controlled study: same plane, projection and CC0 diffuse texture. CPU-computed images, not a GPU benchmark or PBR render. One probe is one filter lookup, not one individual texel. The reference integrates 256 positions per pixel, with an independent check on a pixel subset. The original 4 m CC0 texture is rescaled to a 2 m repeat in the model, without a relief map.'} <a href="https://polyhaven.com/a/floor_tiles_02" target="_blank" rel="noreferrer">Floor Tiles 02 · Poly Haven ↗</a></p>
 </section>;
}
