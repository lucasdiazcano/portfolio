'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {FIELD_UM,SPARROW_RATIO,pairIntensity,pairMetrics,radialTable,tableIntensity} from './twoPointDiffraction';
import s from './TwoPointDiffraction.module.css';
const px=321;
const sx=(x:number)=>42+(x+FIELD_UM)*390/(2*FIELD_UM);
const sy=(v:number)=>188-v*78;
const srgb=(v:number)=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
export function TwoPointDiffraction({locale,firstZero,relativePeak}:{locale:CaseLocale;firstZero:number;relativePeak:number}){
 const es=locale==='es';
 const [separation,setSeparation]=useState<number|null>(null);
 const [fixedExposure,setFixedExposure]=useState(false);
 const exposure=fixedExposure?relativePeak:1;
 const [ready,setReady]=useState(false),canvas=useRef<HTMLCanvasElement>(null);
 const d=separation??firstZero,m=pairMetrics(d,firstZero);
 const cached=useRef<{firstZero:number;table:Float64Array}|null>(null);
 const points=useMemo(()=>Array.from({length:481},(_,i)=>{const x=-FIELD_UM+i*2*FIELD_UM/480;return `${sx(x)},${sy(exposure*pairIntensity(x,0,d,firstZero))}`}).join(' '),[d,firstZero,exposure]);
 useEffect(()=>{const c=canvas.current?.getContext('2d');if(!c)return;if(cached.current?.firstZero!==firstZero)cached.current={firstZero,table:radialTable(firstZero)};const table=cached.current.table;const img=c.createImageData(px,px);
 for(let j=0;j<px;j++)for(let i=0;i<px;i++){const x=(i/(px-1)*2-1)*FIELD_UM,y=(j/(px-1)*2-1)*FIELD_UM;
 const value=.5*exposure*(tableIntensity(table,Math.hypot(x-d/2,y))+tableIntensity(table,Math.hypot(x+d/2,y)));
 const p=(j*px+i)*4;img.data[p]=255*srgb(.73*value);img.data[p+1]=255*srgb(.9*value);img.data[p+2]=255*srgb(value);img.data[p+3]=255}
 c.putImageData(img,0,0);setReady(true)},[firstZero,d,exposure]);
 const n=(x:number,digits=2)=>x.toLocaleString(locale,{maximumFractionDigits:digits,minimumFractionDigits:digits});
 return <section id="two-point-diffraction" tabIndex={-1} data-case-stop className={s.panel} data-separation={d} data-rayleigh={firstZero} data-ready={ready} data-exposure={fixedExposure?'fixed':'normalized'} aria-labelledby="two-point-title">
 <header><p className={s.kicker}>05 · {es?'RESOLUCIÓN ÓPTICA':'OPTICAL RESOLUTION'}</p><h4 id="two-point-title">{es?'¿Cuándo se distinguen dos puntos?':'When can two points be distinguished?'}</h4><p>{es?'Dos emisores de igual brillo e incoherentes: sus intensidades se suman, no sus amplitudes. Separalos y cambiá el diafragma del banco para observar el límite de Rayleigh.':'Two equal-brightness incoherent emitters: their intensities add, not their amplitudes. Separate them and change the bench aperture to examine the Rayleigh criterion.'}</p></header>
 <div className={s.controls} data-two-point-controls><label htmlFor="two-point-separation">{es?'Separación':'Separation'} <strong>{n(d)} µm</strong></label><input id="two-point-separation" type="range" min="0" max="12" step=".01" value={d} aria-valuetext={`${n(d)} µm`} onChange={e=>setSeparation(Number(e.target.value))}/><div className={s.presets}>{[[0,es?'Coincidentes':'Coincident'],[firstZero*SPARROW_RATIO,'Sparrow'],[null,'Rayleigh'],[Math.min(12,2*firstZero),es?'Doble radio':'Double radius']].map(([value,label])=><button key={String(label)} type="button" aria-pressed={value===null?separation===null:d===value} onClick={()=>setSeparation(value as number|null)}>{label}</button>)}</div><p className={s.note}>{separation===null?(es?'Rayleigh está vinculado al diafragma. Ajustá la separación para fijarla en micrómetros.':'Rayleigh is linked to the aperture. Adjust separation to lock it in micrometers.'):(es?'Separación fija al cambiar el diafragma.':'Separation stays fixed as the aperture changes.')}</p><div className={s.presets}><button type="button" aria-pressed={!fixedExposure} onClick={()=>setFixedExposure(false)}>{es?'Forma normalizada':'Normalize shape'}</button><button type="button" aria-pressed={fixedExposure} onClick={()=>setFixedExposure(true)}>{es?'Igual iluminación de pupila':'Same pupil illumination'}</button></div></div>
 <div className={s.grid}>
 <figure><figcaption>{es?'Plano focal ideal · campo fijo ±12 µm':'Ideal focal plane · fixed ±12 µm field'}</figcaption><div className={s.image}><canvas ref={canvas} width={px} height={px} role="img" aria-label={es?`Intensidad de dos puntos separados ${n(d)} micrómetros`:`Intensity of two points ${n(d)} micrometers apart`} hidden={!ready}/>{!ready&&<p>{es?'El perfil analítico permanece visible.':'The analytic profile remains visible.'}</p>}<span className={s.scale}><i/>5 µm</span></div><div className={s.legend}><span>0</span><i/><span>{fixedExposure?'2 I/I₃₀':'2 I/I₀'}</span></div></figure>
 <figure><figcaption>{es?'Corte horizontal · escala de intensidad fija':'Horizontal section · fixed intensity scale'}</figcaption><svg viewBox="0 0 460 223" role="img" aria-label={es?'Perfil de intensidad sumada, eje de separación horizontal':'Summed intensity profile, horizontal separation axis'}>
 {[0,1,2].map(v=><g key={v}><path d={`M42 ${sy(v)}H432`} stroke="#385165"/><text x="34" y={sy(v)+4} textAnchor="end">{v}</text></g>)}
 {[-12,-6,0,6,12].map(v=><g key={v}><path d={`M${sx(v)} 32V188`} stroke="#294356"/><text x={sx(v)} y="204" textAnchor="middle">{v}</text></g>)}
 <text x="42" y="18">{fixedExposure?'I/I₃₀':'I/I₀'}</text><text x="432" y="218" textAnchor="end">µm</text>
 {[-d/2,d/2].map((v,i)=><path key={i} d={`M${sx(v)} 32V188`} stroke="#e8c48b" strokeDasharray="4 4"/>)}
 <polyline points={points} fill="none" stroke="#87dbff" strokeWidth="2.5"/><circle cx={sx(0)} cy={sy(exposure*m.middle)} r="4" fill="#fff"/>
 </svg><p className={s.note}>{es?'Líneas doradas: centros de fuentes. Punto blanco: intensidad en el centro entre ellas.':'Gold lines: source centers. White dot: intensity at the midpoint.'}</p></figure>
 </div>
 <div className={s.metrics} aria-live="polite"><div><small>{es?'Separación / radio de Airy':'Separation / Airy radius'}</small><strong>{n(m.ratio)}×</strong></div><div><small>{es?'Intensidad del punto medio':'Midpoint intensity'}</small><strong>{n(m.middle,3)} I/I₀</strong></div><div><small>{es?'Depresión del centro respecto al pico':'Midpoint dip relative to peak'}</small><strong>{m.belowSparrow?(es?'Sin valle central':'No central valley'):`${n(100*m.contrast,1)}%`}</strong></div></div>
 <p className={s.note}>{es?`Pico de una fuente a iluminación igual frente al diafragma de 30 mm: ${n(relativePeak*100,2)}%. Forma normalizada compara la PSF; igual iluminación mantiene exposición fija respecto del pico a 30 mm. Las métricas conservan la normalización por apertura. En Sparrow (≈0,777 radios), la curvatura del centro cambia de signo; los anillos de Airy pueden complicar el perfil a separaciones grandes.`:`Single-source peak at equal illumination relative to the 30 mm aperture: ${n(relativePeak*100,2)}%. Normalize shape compares PSFs; same pupil illumination fixes exposure relative to the 30 mm single-source peak. Metrics retain per-aperture normalization. At Sparrow (≈0.777 radii), midpoint curvature changes sign; Airy rings can complicate the profile at larger separations.`}</p>
 <p className={s.note}>{es?'En Rayleigh, el máximo de una PSF coincide con el primer cero de la otra. No es un umbral universal: ruido, contraste y aberraciones cambian la resolución. La intensidad mostrada es relativa; no es una exposición absoluta ni una imagen de la lente real.':'At Rayleigh separation, one PSF maximum coincides with the first zero of the other. This is not a universal threshold: noise, contrast and aberrations change resolution. Displayed intensity is relative; not absolute exposure or an image of the real lens.'}</p>
 <noscript><style>{'[data-two-point-controls]{display:none!important}'}</style><p className={s.note}>{es?'Vista inicial: separación de Rayleigh; el perfil y las métricas se calculan en el servidor.':'Initial Rayleigh separation; profile and metrics are server-rendered.'}</p></noscript>
 </section>
}
