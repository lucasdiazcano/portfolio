'use client';
import {useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {TEXTURE_CAMERA,CROP_SIZE,cropBounds,pixelFootprint,filterProbes,referenceProbes,type Pixel,type TextureMethod} from './textureFootprint';
import s from './TextureFootprintMicroscope.module.css';

function Crop({pixel,src,caption,es}:{pixel:Pixel;src:string;caption:string;es:boolean}){
 const c=cropBounds(pixel);
 return <figure className={s.crop}><figcaption>{caption}</figcaption>
  <svg className={s.cropImage} viewBox={`${c.x} ${c.y} ${CROP_SIZE} ${CROP_SIZE}`} role="img" aria-label={es?`Recorte ampliado de ${CROP_SIZE} por ${CROP_SIZE} píxeles del archivo original, píxel ${pixel[0]}, ${pixel[1]} marcado.`:`Magnified ${CROP_SIZE} by ${CROP_SIZE} native-pixel crop, pixel ${pixel[0]}, ${pixel[1]} marked.`} data-footprint-crop={`${c.x},${c.y},${c.size}`} data-footprint-source={src}>
   {/* The same local lossless render already displayed by the wipe. */}
   <image href={src} width={TEXTURE_CAMERA.width} height={TEXTURE_CAMERA.height} imageRendering="pixelated"/>
   <rect x={pixel[0]} y={pixel[1]} width="1" height="1" fill="none" stroke="#0a1723" strokeWidth="3" vectorEffect="non-scaling-stroke"/>
   <rect x={pixel[0]} y={pixel[1]} width="1" height="1" fill="none" stroke="#fff0c5" strokeWidth="1.5" vectorEffect="non-scaling-stroke" data-footprint-pixel/>
  </svg>
 </figure>;
}
function Plot({pixel,pitch,method,reference,es}:{pixel:Pixel;pitch:number;method:TextureMethod;reference:boolean;es:boolean}){
 const f=pixelFootprint(pixel,pitch),p=filterProbes(f,method),nominal=2**p.lod,showScale=method==='mip'||method==='anisotropic';
 // Equal U/V scale. Include the exact polygon, the nominal LOD guide and
 // level-zero reconstruction texels; keep a readable minimum zoom.
 const extent=[...f.corners,...p.probes,...p.texelCenters];
 if(showScale)extent.push([-nominal/2,-nominal/2],[nominal/2,nominal/2]);
 const hx=Math.max(2,...extent.map(x=>Math.abs(x[0]))),hy=Math.max(2,...extent.map(x=>Math.abs(x[1])));
 const scale=Math.min(135/(hx*1.15),87/(hy*1.15)),cx=160,cy=105,X=(u:number)=>cx+u*scale,Y=(v:number)=>cy-v*scale;
 const maxSpan=Math.max(2*hx,2*hy),base=10**Math.floor(Math.log10(maxSpan/10)),step=Math.max(1,([1,2,5,10].find(v=>v*base>=maxSpan/10)??10)*base);
 // Base texel grid is tied to its true absolute phase, never centered on the
 // sample artificially. Display only every chosen integer grid spacing.
 const horizontal: number[]=[],vertical:number[]=[];
 for(let n=Math.ceil((f.center[0]-138/scale)/step),i=0;n*step-f.center[0]<=138/scale&&i<100;n++,i++)vertical.push(n*step-f.center[0]);
 for(let n=Math.ceil((f.center[1]-90/scale)/step),i=0;n*step-f.center[1]<=90/scale&&i<100;n++,i++)horizontal.push(n*step-f.center[1]);
 const dense=reference?referenceProbes(pixel,pitch,f):[];
 const fmt=(v:number)=>v.toLocaleString(es?'es':'en',{maximumFractionDigits:2});
 return <figure className={s.plot}><figcaption>{es?'Huella en texels de la textura original':'Footprint in base-level texture texels'}</figcaption>
  <svg viewBox="0 0 320 232" role="img" aria-label={es?`Cuadrilátero proyectado de área ${fmt(f.area)} texels cuadrados, elipse diferencial, ${p.probes.length} consultas de filtro.`:`Projected quadrilateral area ${fmt(f.area)} square texels, differential ellipse, ${p.probes.length} filter probes.`} data-footprint-plot>
   <rect x="22" y="15" width="276" height="180" fill="#0a1927" stroke="#455e71"/>
   {vertical.map(v=><path key={v} d={`M${X(v)} 15V195`} stroke="#263d52" strokeWidth=".7"/>)}
   {horizontal.map(v=><path key={v} d={`M22 ${Y(v)}H298`} stroke="#263d52" strokeWidth=".7"/>)}
   {showScale&&<rect x={X(-nominal/2)} y={Y(nominal/2)} width={nominal*scale} height={nominal*scale} fill="#8ea8b5" fillOpacity=".07" stroke="#9bb1c1" strokeDasharray="3 3" strokeWidth="1" data-footprint-lod-guide/>}
   <polygon points={f.corners.map(q=>`${X(q[0])},${Y(q[1])}`).join(' ')} fill="#87dbff" fillOpacity=".10" stroke="#87dbff" strokeWidth="1.65" data-footprint-quad/>
   <ellipse cx={cx} cy={cy} rx={f.major*scale/2} ry={f.minor*scale/2} transform={`rotate(${-f.angle*180/Math.PI} ${cx} ${cy})`} fill="none" stroke="#e8c48b" strokeWidth="1.3" strokeDasharray="4 3" data-footprint-ellipse/>
   <path d={`M${X(-f.major/2*Math.cos(f.angle))} ${Y(-f.major/2*Math.sin(f.angle))}L${X(f.major/2*Math.cos(f.angle))} ${Y(f.major/2*Math.sin(f.angle))}`} stroke="#e8c48b" strokeOpacity=".8" strokeWidth=".9"/>
   {dense.map((q,i)=><circle key={i} cx={X(q[0])} cy={Y(q[1])} r="1.05" fill="#a4c9d5" opacity=".65" data-reference-probe/>)}
   {p.texelCenters.map((q,i)=><rect key={i} x={X(q[0]) -2.2} y={Y(q[1])-2.2} width="4.4" height="4.4" fill="none" stroke="#e5a39b" strokeWidth="1.25" data-texel-center/>)}
   {p.probes.map((q,i)=><circle key={i} cx={X(q[0])} cy={Y(q[1])} r="2.65" fill="#fff0c5" stroke="#0a1927" strokeWidth=".8" data-filter-probe data-u={q[0]} data-v={q[1]}/>)}
   <path d={`M28 204H${28+step*scale}M28 201V207M${28+step*scale} 201V207`} stroke="#e8c48b" strokeWidth="1.4"/>
   <text x="28" y="220">{fmt(step)} texel{step===1?'':'s'}</text>
   <text x="294" y="207" textAnchor="end">+U →</text><text x="294" y="220" textAnchor="end">+V ↑</text>
  </svg>
  <div className={s.legend}>
   <span><i className={s.quad}/>{es?'Cuadrilátero exacto':'Exact quadrilateral'}</span>
   <span><i className={s.ellipse}/>{es?'Elipse diferencial':'Differential ellipse'}</span>
   <span><i className={s.dot}/>{es?'Consultas reales':'Actual filter probes'}</span>
   {showScale&&<span><i className={s.guide}/>{es?'Escala nominal LOD':'Nominal LOD scale'}</span>}
   {p.texelCenters.length>0&&<span><i className={s.texel}/>{es?'Centros de texels base':'Base texel centers'}</span>}
   {reference&&<span><i className={s.reference}/>{es?'256 puntos de referencia':'256 reference points'}</span>}
  </div>
  <p>{es?'Escala adaptable, mismos ejes U/V sin deformación. La elipse es la aproximación local de un círculo de diámetro un píxel; no es el cuadrilátero exacto ni un soporte EWA. La guía LOD, si aparece, indica el ancho nominal 2^LOD, no el núcleo de filtrado.':'Adaptive magnification, equal U/V scale. The ellipse is the local image of a one-pixel-diameter circle; it is not the exact quadrilateral or EWA support. The LOD guide, when shown, indicates the nominal 2^LOD width, not the filter kernel.'}</p>
 </figure>;
}
type Props={locale:CaseLocale;pixel:Pixel;onPixel:(p:Pixel)=>void;pitch:number;method:TextureMethod;methodLabel:string;candidateSrc:string;referenceSrc:string;hiddenMarker:boolean};
export function TextureFootprintMicroscope({locale,pixel,onPixel,pitch,method,methodLabel,candidateSrc,referenceSrc,hiddenMarker}:Props){
 const es=locale==='es',[reference,setReference]=useState(false),f=pixelFootprint(pixel,pitch),p=filterProbes(f,method);
 const fmt=(v:number,n=2)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 const change=(axis:0|1,value:number)=>{if(!Number.isFinite(value))return;const max=axis===0?TEXTURE_CAMERA.width-1:TEXTURE_CAMERA.height-1,v=Math.max(0,Math.min(max,Math.round(value)));onPixel(axis===0?[v,pixel[1]]:[pixel[0],v])};
 const lo=Math.floor(p.lod),hi=Math.min(10,lo+1),weight=p.lod-lo;
 return <section className={s.panel} aria-labelledby="texture-footprint-title" id="texture-footprint-microscope" data-footprint-view={pitch} data-footprint-method={method}>
  <header><p className={s.tag}>{es?'MICROSCOPIO DE MUESTREO':'SAMPLING MICROSCOPE'}</p><h3 id="texture-footprint-title">{es?'¿Qué cubre un solo píxel?':'What does one pixel cover?'}</h3>
   <p>{es?'Elegí un píxel del piso y seguí sus cuatro esquinas hasta la textura. El filtro anisotrópico distribuye consultas a lo largo del eje mayor; el mip isotrópico usa la misma escala en ambas direcciones.':'Pick a floor pixel and follow its four corners into texture space. The anisotropic filter distributes probes along the major axis; the isotropic mip uses the same scale in both directions.'}</p></header>
  <div className={s.controls} data-footprint-controls>
   <div role="group" aria-label={es?'Profundidades del píxel':'Pixel depths'}>{[[20,es?'Lejos':'Far'],[200,es?'Medio':'Middle'],[350,es?'Cerca':'Near']].map(([y,label])=><button key={y} type="button" aria-pressed={pixel[0]===320&&pixel[1]===y} onClick={()=>onPixel([320,Number(y)])}>{label}</button>)}</div>
   <label>{es?'Píxel X':'Pixel X'}<input type="number" min="0" max="639" step="1" value={pixel[0]} onChange={e=>change(0,Number(e.currentTarget.value))} data-footprint-coordinate="x"/></label>
   <label>{es?'Píxel Y':'Pixel Y'}<input type="number" min="0" max="399" step="1" value={pixel[1]} onChange={e=>change(1,Number(e.currentTarget.value))} data-footprint-coordinate="y"/></label>
   <button type="button" aria-pressed={reference} onClick={()=>setReference(v=>!v)}>{es?'256 puntos de referencia':'256 reference points'}</button>
  </div>
  <p className={s.tip}>{es?'Tocá la imagen superior o usá las coordenadas (origen arriba a la izquierda). El marcador sigue el píxel nativo, incluso al ampliar.':'Tap the comparison above or enter coordinates (origin at top left). The marker follows the native pixel, including in the magnified view.'} {hiddenMarker&&(es?'El píxel está fuera de la ampliación actual.':'The selected pixel is outside the current magnified view.')}</p>
  <div className={s.evidence}>
   <div className={s.crops}>
    <Crop pixel={pixel} src={candidateSrc} caption={methodLabel} es={es}/>
    <Crop pixel={pixel} src={referenceSrc} caption={es?'Referencia · 256':'Reference · 256'} es={es}/>
    <p>{es?'Mismo recorte de 25 × 25 píxeles nativos, sin interpolar ni realzar el error. El marco claro señala el mismo píxel en los dos archivos originales.':'Same 25 × 25 native-pixel crop, without interpolation or error enhancement. The light outline marks the same pixel in both original files.'}</p>
   </div>
   <Plot pixel={pixel} pitch={pitch} method={method} reference={reference} es={es}/>
  </div>
  <dl className={s.metrics}>
   <div><dt>{es?'Ejes de la huella local':'Local footprint axes'}</dt><dd data-footprint-major={f.major} data-footprint-minor={f.minor}>{fmt(f.major)} × {fmt(f.minor)}</dd><small>texels</small></div>
   <div><dt>{es?'Anisotropía local':'Local anisotropy'}</dt><dd data-footprint-ratio={f.ratio}>{fmt(f.ratio)}×</dd><small>{es?'mayor / menor':'major / minor'}</small></div>
   <div><dt>{es?'Área proyectada exacta':'Exact projected area'}</dt><dd data-footprint-area={f.area}>{fmt(f.area)}</dd><small>texel²</small></div>
   <div><dt>{es?'Consultas del filtro / LOD':'Filter probes / LOD'}</dt><dd data-footprint-count={p.probes.length} data-footprint-lod={p.lod}>{p.probes.length} / {fmt(p.lod,3)}</dd><small>{method==='mip'||method==='anisotropic'?(es?`Nivel ${lo}${weight>0?` / ${hi} · ${fmt(100*weight,1)}% en ${hi}`:''}`:`Level ${lo}${weight>0?` / ${hi} · ${fmt(100*weight,1)}% at ${hi}`:''}`):(es?'Nivel base':'Base level')}</small></div>
  </dl>
  <p className={s.note}>{es?'El cuadro muestra la huella geométrica y las posiciones del algoritmo CPU original. Cada consulta trilineal puede combinar texels de dos niveles mip. No es una simulación del sampler de la GPU ni un filtro EWA; tampoco es una medición de textura de una cámara real.':'This shows the geometric footprint and lookup positions of the original CPU algorithm. Each trilinear probe can combine texels from two mip levels. It is not a GPU sampler simulation or EWA filter, nor a texture measurement from a real camera.'}</p>
  <noscript><style>{'[data-footprint-controls]{display:none!important}'}</style><p className={s.note}>{es?'Vista estática del píxel 320, 20 con el filtro mip.':'Static view of pixel 320, 20 with mip filtering.'}</p></noscript>
 </section>;
}
