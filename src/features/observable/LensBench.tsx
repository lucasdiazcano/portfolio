'use client';
import type { ReactNode } from 'react';
import {useState} from 'react';
import {Exhibit} from './Exhibit';
import {ApertureDiffractionControl} from './ApertureDiffractionControl';
import {benchMetrics,focusProfile,lensBench,lensLines,lensSurfaces,spectralBench,traceBenchRay} from './lensBench';
import type {CaseLocale} from './caseRegistry';
import s from './LensBench.module.css';

export function LensBench({locale,beforeTwoPoint}:{locale:CaseLocale;beforeTwoPoint?:ReactNode}){
  const es=locale==='es',[aperture,setAperture]=useState(12),[sensor,setSensor]=useState(48),[magnify,setMagnify]=useState(false),[spectral,setSpectral]=useState(false);
  const v=benchMetrics(aperture,sensor),sp=spectral?spectralBench(aperture,sensor):null;
  const spots=sp?.spots??v.spots.map(p=>({...p,color:'#9ce6ff'})),rms=sp?.combined.rmsAt(sensor)??v.rms,best=sp?.combined.best??v.best;
  const max=Math.max(...spots.map(p=>Math.hypot(p.y,p.z)));
  // Explicit scale: normal view covers all intersections; a user-selected magnifier clips outside its marked field.
  const range=magnify?0.25:Math.max(1,Math.ceil(max*2)/2);
  const visible=spots.filter(p=>Math.abs(p.y)<=range&&Math.abs(p.z)<=range).length;
  const fmt=(x:number,d=2)=>x.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
  const paths=(spectral?lensLines:[{index:lensBench.index,color:'#87dbff'}]).flatMap(line=>Array.from({length:9},(_,i)=>({ray:traceBenchRay(aperture*(i-4)/4,sensor,line.index),color:!spectral&&i===4?'#e8c48b':line.color})));
  const px=(x:number)=>24+(x-lensBench.source)/(lensBench.thickness+lensBench.maxSensor-lensBench.source)*300;
  const py=(y:number)=>70-y*2.35;
  const outline=Array.from({length:33},(_,i)=>{const h=-15+i*30/32;return [px(lensSurfaces(h)[0]),py(h)];}).concat(Array.from({length:33},(_,i)=>{const h=15-i*30/32;return [px(lensSurfaces(h)[1]),py(h)];})).map(p=>p.join(',')).join(' ');
  return <section className={s.bench} data-lens-bench data-lens-aperture={aperture} data-lens-sensor={sensor} data-lens-spectral={spectral} aria-labelledby="lens-bench-title" id="lens-bench" tabIndex={-1} data-case-stop>
    <header className={s.header}>
      <div><p className={s.kicker}>SAE / 03 · {es?'CORTE ÓPTICO':'OPTICAL CUTAWAY'}</p>
        <h3 id="lens-bench-title">{es?'¿Dónde se forma una imagen?':'Where does an image come into focus?'}</h3>
        <p>{es?'Mové el sensor y el diafragma. Cada trayectoria se calcula en las dos superficies esféricas de una lente convexa.':'Move the sensor and aperture. Every ray is calculated across both spherical surfaces of a convex lens.'}</p></div>
      <aside><span>{es?'MODELO INDEPENDIENTE':'INDEPENDENT MODEL'}</span><strong>45 mm · {spectral?"N-BK7":"n = 1.5168"}</strong><small>{es?'No son las dimensiones ópticas del GLB.':'Not an inference about the camera GLB.'}</small></aside>
    </header>
    <div className={s.modeBar}>
      <span>{es?'ILUMINACIÓN DE PRUEBA':'TEST ILLUMINATION'}</span>
      <div className={s.switch} role="group" aria-label={es?'Longitudes de onda':'Wavelengths'}>
        <button type="button" aria-pressed={!spectral} onClick={()=>setSpectral(false)}>{es?'Monocolor':'Single line'}</button>
        <button type="button" aria-pressed={spectral} onClick={()=>setSpectral(true)}>{es?'Tres longitudes de onda':'Three wavelengths'}</button>
      </div>
      {spectral&&<span className={s.bandLegend}>{lensLines.map(line=><span key={line.id} style={{color:line.color}}>● {line.wavelength} nm</span>)}</span>}
    </div>
    <div className={s.grid}>
      <div className={s.view}>
        <Exhibit id="spatial-optics" view="case" poster="/observable/spatial-optics.webp"/>
        <p className={s.staticHint}>{es?'Vista 3D de referencia; el perfil y detector de abajo siguen respondiendo.':'Reference 3D view; the profile and detector below remain interactive.'}</p>
        <p className={s.caption}><span>01 · {es?'BANCO 3D':'3D BENCH'}</span><span>{es?'Fuente → lente → sensor':'Source → lens → sensor'}</span></p>
        <div className={s.rayProfile}>
          <svg viewBox="0 0 350 140" role="img" aria-label={es?'Perfil geométrico actualizado de los rayos':'Live geometric ray profile'}>
            <path d={`M 12 70 H 338`} stroke="#3d5a73" strokeDasharray="4 5"/>
            <polygon points={outline} fill="#71bdd633" stroke="#96dfff"/>
            {spectral&&paths.slice(0,9).map(({ray:r},i)=><polyline key={'incoming-'+i} points={[r.start,r.entry].map(([x,y])=>`${px(x)},${py(y)}`).join(' ')} fill="none" stroke="#dceef8" strokeOpacity={.8} strokeWidth={.82}/>)}
            {paths.map(({ray:r,color},i)=><polyline key={i} points={(spectral?[r.entry,r.exit,r.end]:[r.start,r.entry,r.exit,r.end]).map(([x,y])=>`${px(x)},${py(y)}`).join(' ')} fill="none" stroke={color} strokeOpacity={.8} strokeWidth={.82}/>)}
            <path d={`M ${px(lensBench.thickness+sensor)} 30 V 110`} stroke="#e8c48b" strokeWidth="2"/>
            <text x="24" y="16" fill="#bcd0df" fontSize="9">{es?'RAYOS PARALELOS':'PARALLEL RAYS'}</text>
            <text x={px(lensBench.thickness+sensor)-6} y="130" fill="#e8c48b" fontSize="9" textAnchor="end">{es?'SENSOR':'SENSOR'} · {fmt(sensor,1)} mm</text>
          </svg>
        </div>
      </div>
      <div className={s.detector}>
        <div className={s.detectorHeader}><span>02 · {es?'PLANO DEL SENSOR':'SENSOR PLANE'}</span><button type="button" aria-pressed={magnify} onClick={()=>setMagnify(x=>!x)}>{magnify?'1×':es?'Lupa':'Magnify'}</button></div>
        <svg viewBox="0 0 230 230" role="img" aria-label={es?'Puntos de llegada al sensor, calculados':'Calculated ray intercepts on the sensor'}>
          <defs><clipPath id="lens-spot-clip"><rect x="15" y="15" width="200" height="200" rx="2"/></clipPath></defs>
          <rect x="15" y="15" width="200" height="200" fill="#07121e" stroke="#577286"/>
          {[40,65,90,115,140,165,190].map(a=><g key={a} stroke="#253f54" strokeWidth=".65"><path d={`M15 ${a}H215M${a} 15V215`}/></g>)}
          <circle cx="115" cy="115" r={100*rms/range} stroke="#e8c48b" strokeDasharray="3 3" fill="none" clipPath="url(#lens-spot-clip)"/>
          <g clipPath="url(#lens-spot-clip)">{spots.map((p,i)=><circle key={i} cx={115+100*p.z/range} cy={115-100*p.y/range} r="2.05" fill={p.color} opacity=".84"/>)}</g>
          <text x="115" y="12" fill="#bcd0df" textAnchor="middle" fontSize="9">±{fmt(range,2)} mm</text>
          <text x="115" y="227" fill="#e8c48b" textAnchor="middle" fontSize="9">{es?'CÍRCULO RMS':'RMS CIRCLE'}</text>
        </svg>
        <p className={s.spotCount}>{visible}/{spots.length} {es?'rayos dentro del visor':'rays inside the view'}</p>
        <dl><div><dt>{es?'Radio de mancha RMS':'RMS spot radius'}</dt><dd data-lens-rms={rms.toFixed(6)}>{fmt(rms*1000,0)} µm</dd></div>
        <div><dt>{es?'Mejor foco geométrico':'Best geometric focus'}</dt><dd>{fmt(best,2)} mm</dd></div>
        <div><dt>{spectral?(es?'Aberración esférica (línea d)':'Spherical aberration (d line)'):(es?'Aberración esférica axial':'Longitudinal spherical aberration')}</dt><dd>{fmt(v.paraxial-v.marginal,2)} mm</dd></div>{sp&&<div><dt>{es?"Separación de focos F–C":"F–C focus separation"}</dt><dd data-lens-spread={sp.spread.toFixed(6)}>{fmt(sp.spread,3)} mm</dd></div>}</dl>
      </div>
    </div>
    <div className={s.controls}>
      <label>{es?'Diámetro de apertura':'Aperture diameter'} <output>{fmt(2*aperture,1)} mm</output><input type="range" min="6" max="30" step="1" value={2*aperture} onChange={e=>setAperture(+e.target.value/2)} aria-label={es?'Diámetro de apertura':'Aperture diameter'}/></label>
      <label>{es?'Distancia del sensor':'Sensor distance'} <output>{fmt(sensor,1)} mm</output><input type="range" min={lensBench.minSensor} max={lensBench.maxSensor} step=".1" value={sensor} onChange={e=>setSensor(+e.target.value)} aria-label={es?'Distancia del sensor':'Sensor distance'}/></label>
      <div className={s.actions}><button type="button" onClick={()=>setSensor(Math.round(best*10)/10)}>{es?'Enfocar':'Refocus'}</button><button type="button" onClick={()=>{setAperture(12);setSensor(48);setMagnify(false);setSpectral(false)}}>{es?'Restablecer':'Reset'}</button></div>
    </div>
    {sp&&<FocusCurves locale={locale} sensor={sensor} lines={sp.lines} combined={sp.combined} onFocus={x=>setSensor(Math.round(x*10)/10)}/>}
    <ApertureDiffractionControl locale={locale} aperture={aperture} geometricRmsUm={focusProfile(v.rays).minRms*1000} bestSensorMm={v.best} beforeTwoPoint={beforeTwoPoint}/>
    <p className={s.note}>{spectral?(es?'144 rayos: 48 por línea F, d y C, con índices de vidrio N-BK7. Los colores identifican muestras espectrales. En 3D se usan distintos planos meridionales para distinguirlas; no es una imagen fotométrica de luz blanca. Óptica geométrica, sin difracción ni recubrimientos.':'144 rays: 48 per F, d and C spectral line, using N-BK7 indices. Colors identify discrete spectral samples. The 3D bundles use different meridional planes for legibility, not a photometric white-light image. Geometric optics, without diffraction or coatings.'):(es?'48 rayos muestreados en el área de la apertura. Óptica geométrica monocolor: no incluye difracción ni el diseño de un objetivo comercial. El banco 3D es ilustrativo; el perfil y los puntos usan los cálculos de Snell.':'48 rays sampled over the aperture area. Monochromatic geometric optics: diffraction and commercial lens design are not modeled. The 3D bench is illustrative; the profile and spots use Snell’s-law calculations.')}</p>
  </section>;
}

function FocusCurves({locale,sensor,lines,combined,onFocus}:{locale:CaseLocale;sensor:number;lines:ReturnType<typeof spectralBench>['lines'];combined:ReturnType<typeof focusProfile>;onFocus:(x:number)=>void}){
  const es=locale==='es',curves=lines.map(line=>({...line,profile:focusProfile(line.metrics.rays)}));
  const left=Math.max(lensBench.minSensor,Math.min(...curves.map(c=>c.profile.best))-1.5);
  const right=Math.min(lensBench.maxSensor,Math.max(...curves.map(c=>c.profile.best))+1.5);
  const peak=Math.max(...curves.flatMap(c=>[c.profile.rmsAt(left),c.profile.rmsAt(right)])) * 1.05;
  const X=(x:number)=>42+Math.max(0,Math.min(1,(x-left)/(right-left)))*412;
  const Y=(y:number)=>147-127*y/peak;
  const path=(profile:ReturnType<typeof focusProfile>)=>Array.from({length:65},(_,i)=>{const z=left+(right-left)*i/64;return `${X(z)},${Y(profile.rmsAt(z))}`;}).join(' ');
  const fmt=(x:number,d=2)=>x.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
  const outside=sensor<left||sensor>right;
  return <section className={s.focusCurves} aria-label={es?'Curvas de foco por longitud de onda':'Through-focus curves by wavelength'}>
    <div className={s.focusIntro}><div><p className={s.kicker}>03 · {es?'DISPERSIÓN / FOCO':'DISPERSION / FOCUS'}</p><h4>{es?'Un cristal, tres planos de foco':'One glass, three focal planes'}</h4><p>{es?'La luz azul se refracta más que la roja. Mové el sensor o elegí un mínimo para comparar la mancha geométrica.':'Blue light refracts more than red. Move the sensor or select a minimum to compare the geometric spot.'}</p></div><strong>{fmt(lines[2].metrics.best-lines[0].metrics.best,3)} mm<small>{es?'separación F–C':'F–C separation'}</small></strong></div>
    <div className={s.focusPlot}><svg viewBox="0 0 480 178" role="img" aria-label={es?'Radio RMS en función de la posición del sensor; tres curvas con mínimos distintos':'RMS radius against sensor position; three curves with distinct minima'}>
      {[0,.25,.5,.75,1].map(t=><g key={t}><path d={`M42 ${Y(t*peak)} H454`} stroke="#294358" strokeDasharray="3 4"/><text x="37" y={Y(t*peak)+3} fill="#9db9ca" textAnchor="end" fontSize="10">{fmt(t*peak*1000,0)}</text></g>)}
      {[0,.25,.5,.75,1].map(t=><g key={t}><path d={`M${X(left+t*(right-left))} 20 V147`} stroke="#294358" strokeDasharray="3 4"/><text x={X(left+t*(right-left))} y="163" fill="#a5bfce" textAnchor="middle" fontSize="10">{fmt(left+t*(right-left),1)}</text></g>)}
      <text className={s.axisUnit} x="42" y="12" fill="#a5bfce" fontSize="9">RMS · µm</text><text className={s.axisUnit} x="454" y="175" fill="#a5bfce" textAnchor="end" fontSize="9">mm</text>
      {curves.map(c=><g key={c.id}><polyline points={path(c.profile)} stroke={c.color} fill="none" strokeWidth="2.1"/><circle cx={X(c.profile.best)} cy={Y(c.profile.minRms)} r="4" fill={c.color} stroke="#0a1825"/></g>)}
      <polyline points={path(combined)} stroke="#e2edf4" strokeDasharray="5 4" strokeWidth="1.4" fill="none"/>
      <path d={`M${X(sensor)} 17 V147`} stroke="#e9e3d6" strokeWidth="1.3" strokeDasharray={outside?'2 4':undefined}/>
    </svg><p>{outside?(es?'El sensor está fuera del intervalo ampliado.':'Sensor is outside this magnified range.'):(es?'Línea vertical: sensor. Curva discontinua: foco de las tres líneas.':'Vertical line: sensor. Dashed curve: combined focus.')}</p></div>
    <div className={s.focusButtons}>{curves.map(c=><button key={c.id} type="button" onClick={()=>onFocus(c.profile.best)} style={{borderColor:c.color}}><span style={{color:c.color}}>{c.wavelength} nm</span><strong>{fmt(c.profile.best,2)} mm</strong><small>{es?'Enfocar':'Focus'}</small></button>)}<button type="button" onClick={()=>onFocus(combined.best)}><span>{es?'Compromiso de las tres':'Three-line compromise'}</span><strong>{fmt(combined.best,2)} mm</strong><small>{es?'Enfocar':'Focus'}</small></button></div>
    <p className={s.note}>{es?'Focos de mínimo error cuadrático, con igual peso por rayo.':'Least-squares minima, equal ray weighting.'} <a href="https://us.shop.schott.com/advanced-optics/en/Optical-Glass/SCHOTT-N-BK7/c/glass-SCHOTT%20N-BK7%C2%AE" target="_blank" rel="noopener noreferrer">SCHOTT N-BK7 ↗</a></p>
  </section>
}
