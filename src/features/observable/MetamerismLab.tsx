'use client';
import {useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {cssRGB,metamerReading,reflectances,wavelengthsNm,type Illuminant} from './metamerism';
import s from './MetamerismLab.module.css';

const colours=['#79cbb7','#ef9dbf'] as const;
const minW=380,maxW=780;
const px=(nm:number)=>45+(nm-minW)/(maxW-minW)*405;
const py=(r:number)=>152-r*120;
const curves=reflectances.map(r=>r.flatMap((v,i)=>wavelengthsNm[i]>=minW&&wavelengthsNm[i]<=maxW?[px(wavelengthsNm[i]).toFixed(2)+','+py(v).toFixed(2)]:[]).join(' '));

function MaterialPreview({light,locale}:{light:Illuminant;locale:CaseLocale}){
 const [failed,setFailed]=useState(false);const es=locale==='es',match=light==='D65';
 if(failed)return <div className={s.previewFallback} role="status">{es?'El render no está disponible. Los colores y las curvas calculados siguen visibles.':'Render unavailable. The calculated colors and curves remain visible.'}</div>;
 return (
  /* eslint-disable-next-line @next/next/no-img-element -- local precomputed lazy render */
  <img src={'/observable/metamerism/'+(match?'daylight':'tungsten')+'.webp'} width={900} height={540} loading="lazy" decoding="async" onError={()=>setFailed(true)} alt={match?(es?'Dos placas de referencia A y B con aspecto gris similar bajo el modelo D65.':'Two reference plaques A and B with similar gray appearance under D65.'):(es?'Las mismas placas ahora tienen apariencias verdosa y rosada.':'The same plaques now look greenish and pinkish.')}/>
 );
}
export function MetamerismLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',[light,setLight]=useState<Illuminant>('D65');
 const d=metamerReading(light),match=light==='D65';
 const fmt=(n:number)=>n.toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2});
 return <section id="metamerism-lab" tabIndex={-1} data-case-stop data-metamer-illuminant={light} className={s.lab} aria-labelledby="metamerism-title">
  <header className={s.head}><p className={s.kicker}>ME / {es?'LUZ Y COLOR':'LIGHT AND COLOR'}</p>
   <h2 id="metamerism-title">{es?'Dos superficies, un color. Hasta que cambia la luz.':'Two surfaces, one color. Until the light changes.'}</h2>
   <p>{es?'Las dos muestras tienen reflectancias distintas: devuelven distintas proporciones de luz según la longitud de onda. Bajo luz diurna producen el mismo estímulo para el observador estándar. Cambiá la iluminación.':'The samples have different reflectances: they return different amounts of light at each wavelength. In daylight they produce the same response for the standard observer. Change the illuminant.'}</p>
  </header>
  <div role="group" aria-label={es?'Iluminante':'Illuminant'} data-metamer-switch className={s.switch}>
   <button type="button" aria-pressed={match} onClick={()=>setLight('D65')}>{es?'D65 · luz diurna':'D65 · daylight'}</button>
   <button type="button" aria-pressed={!match} onClick={()=>setLight('A')}>{es?'A · tungsteno':'A · tungsten'}</button>
  </div>
  <div className={s.grid}>
   <figure className={s.figure}>
    <MaterialPreview key={light} light={light} locale={locale}/>
    <figcaption>{es?'Render RGB de los colores calculados · iluminación neutral en el render; no se simulan espectralmente los materiales.':'RGB render of computed colors · neutral rendering illumination; materials are not spectrally ray-traced.'}</figcaption>
   </figure>
   <div className={s.readout} aria-live="polite" aria-atomic="true">
    <div><small>{es?'Diferencia CIELAB':'CIELAB difference'}</small><strong data-metamer-delta={d.deltaE.toFixed(8)}>ΔE76 {fmt(d.deltaE)}</strong><p>{match?(es?'Coincidencia en el modelo D65.':'Match in the D65 model.'):(es?'El mismo par se distingue bajo A.':'The same pair separates under A.')}</p></div>
    <div className={s.swatches}>{d.rgb.map((rgb,i)=><div key={i}><span style={{backgroundColor:cssRGB(rgb)}} aria-hidden="true"/><b>{es?'Muestra':'Sample'} {i===0?'A':'B'}</b><small>{cssRGB(rgb)}</small></div>)}</div>
    <small>{es?'Adaptación Bradford al blanco D65 de pantalla. ΔE76 usa el blanco del iluminante activo.':'Bradford adaptation to display D65. ΔE76 uses the active illuminant white.'}</small>
   </div>
  </div>
  <figure className={s.chart}>
   <figcaption><strong>{es?'Reflectancia espectral · ambas muestras':'Spectral reflectance · both samples'}</strong><span>{es?'Las curvas no cambian con la lámpara.':'The curves do not change with the lamp.'}</span></figcaption>
   <svg role="img" aria-label={es?'Dos curvas diferentes de reflectancia de 380 a 780 nanómetros, entre cero y uno.':'Two different reflectance curves between zero and one, from 380 to 780 nanometers.'} viewBox="0 0 480 190">
    {[0,.25,.5,.75,1].map(y=><g key={y}><path d={'M45 '+py(y)+'H450'} stroke="#40556c" strokeWidth=".6"/><text x="39" y={py(y)+3} textAnchor="end">{y}</text></g>)}
    {[400,500,600,700,780].map(w=><g key={w}><path d={'M'+px(w)+' 32V152'} stroke="#40556c" strokeWidth=".6"/><text x={px(w)} y="168" textAnchor="middle">{w}</text></g>)}
    <text x="450" y="183" textAnchor="end">λ (nm)</text>
    {curves.map((points,i)=><polyline key={i} points={points} stroke={colours[i]} strokeWidth="2.2" fill="none" strokeDasharray={i===1?'5 3':undefined}/>)}
   </svg>
   <div className={s.legend}>{colours.map((c,i)=><span key={c}><i style={{background:c}}/>{es?'Muestra':'Sample'} {i===0?'A':'B'} {i===1?(es?'(discontinua)':'(dashed)'):''}</span>)}</div>
  </figure>
  <p className={s.note}>{es?'Es metamerismo: una coincidencia bajo una condición de observación no implica espectros iguales. Muestras sintéticas no fluorescentes, reflectancia acotada 0,05–0,87; integración CIE 1931 2° de 360 a 830 nm, cada 1 nm. A se obtiene con su fórmula estándar. No son pinturas medidas ni una predicción de una cámara específica.':'This is metamerism: a match in one viewing condition does not imply identical spectra. Synthetic nonfluorescent samples, reflectance bounded 0.05–0.87; 360–830 nm integration at 1 nm using the CIE 1931 2° observer. Illuminant A uses its standard formula. These are not measured paints or a specific camera prediction.'}</p>
  <p className={s.note}>{es?'Datos CIE (CC BY-SA 4.0):':'CIE data (CC BY-SA 4.0):'} <a href="https://doi.org/10.25039/CIE.DS.xvudnb9b">1931 2°</a> · <a href="https://doi.org/10.25039/CIE.DS.hjfjmt59">D65</a> · <a href="https://doi.org/10.25039/CIE.DS.8jsxjrsn">A</a>.</p>
  <noscript><style>{'#metamerism-lab [data-metamer-switch]{display:none!important}'}</style><figure className={s.figure}>{/* eslint-disable-next-line @next/next/no-img-element -- native no-JS proof */}
  <img src="/observable/metamerism/tungsten.webp" width={900} height={540} loading="lazy" alt={es?'Placas bajo iluminante A, aproximación RGB.':'Plaques under illuminant A, RGB approximation.'}/><figcaption>{es?'Iluminante A · ΔE76 37,60. Modelo matemático, no pinturas medidas.':'Illuminant A · ΔE76 37.60. Mathematical model, not measured paints.'}</figcaption></figure></noscript>
 </section>;
}
