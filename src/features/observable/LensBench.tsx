'use client';
import {useState} from 'react';
import {Exhibit} from './Exhibit';
import {benchMetrics,lensBench,lensSurfaces,traceBenchRay} from './lensBench';
import type {CaseLocale} from './caseRegistry';
import s from './LensBench.module.css';

export function LensBench({locale}:{locale:CaseLocale}){
  const es=locale==='es',[aperture,setAperture]=useState(12),[sensor,setSensor]=useState(48),[magnify,setMagnify]=useState(false);
  const v=benchMetrics(aperture,sensor),max=Math.max(...v.spots.map(p=>Math.hypot(p.y,p.z)));
  // Explicit scale: normal view covers all intersections; a user-selected magnifier clips outside its marked field.
  const range=magnify?0.25:Math.max(1,Math.ceil(max*2)/2);
  const visible=v.spots.filter(p=>Math.abs(p.y)<=range&&Math.abs(p.z)<=range).length;
  const fmt=(x:number,d=2)=>x.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
  const paths=Array.from({length:9},(_,i)=>traceBenchRay(aperture*(i-4)/4,sensor));
  const px=(x:number)=>24+(x-lensBench.source)/(lensBench.thickness+lensBench.maxSensor-lensBench.source)*300;
  const py=(y:number)=>70-y*2.35;
  const outline=Array.from({length:33},(_,i)=>{const h=-15+i*30/32;return [px(lensSurfaces(h)[0]),py(h)];}).concat(Array.from({length:33},(_,i)=>{const h=15-i*30/32;return [px(lensSurfaces(h)[1]),py(h)];})).map(p=>p.join(',')).join(' ');
  return <section className={s.bench} data-lens-bench data-lens-aperture={aperture} data-lens-sensor={sensor} aria-labelledby="lens-bench-title" id="lens-bench" tabIndex={-1} data-case-stop>
    <header className={s.header}>
      <div><p className={s.kicker}>SAE / 03 · {es?'CORTE ÓPTICO':'OPTICAL CUTAWAY'}</p>
        <h3 id="lens-bench-title">{es?'¿Dónde se forma una imagen?':'Where does an image come into focus?'}</h3>
        <p>{es?'Mové el sensor y el diafragma. Cada trayectoria se calcula en las dos superficies esféricas de una lente convexa.':'Move the sensor and aperture. Every ray is calculated across both spherical surfaces of a convex lens.'}</p></div>
      <aside><span>{es?'MODELO INDEPENDIENTE':'INDEPENDENT MODEL'}</span><strong>45 mm · n = 1.5168</strong><small>{es?'No son las dimensiones ópticas del GLB.':'Not an inference about the camera GLB.'}</small></aside>
    </header>
    <div className={s.grid}>
      <div className={s.view}>
        <Exhibit id="spatial-optics" view="case" poster="/observable/spatial-optics.webp"/>
        <p className={s.staticHint}>{es?'Vista 3D de referencia; el perfil y detector de abajo siguen respondiendo.':'Reference 3D view; the profile and detector below remain interactive.'}</p>
        <p className={s.caption}><span>01 · {es?'BANCO 3D':'3D BENCH'}</span><span>{es?'Fuente → lente → sensor':'Source → lens → sensor'}</span></p>
        <div className={s.rayProfile}>
          <svg viewBox="0 0 350 140" role="img" aria-label={es?'Perfil geométrico actualizado de los rayos':'Live geometric ray profile'}>
            <path d={`M 12 70 H 338`} stroke="#3d5a73" strokeDasharray="4 5"/>
            <polygon points={outline} fill="#71bdd633" stroke="#96dfff"/>
            {paths.map((r,i)=><polyline key={i} points={[r.start,r.entry,r.exit,r.end].map(([x,y])=>`${px(x)},${py(y)}`).join(' ')} fill="none" stroke={i===4?'#e8c48b':'#87dbff'} strokeOpacity={i===4?1:.75} strokeWidth={.82}/>)}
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
          <circle cx="115" cy="115" r={100*v.rms/range} stroke="#e8c48b" strokeDasharray="3 3" fill="none" clipPath="url(#lens-spot-clip)"/>
          <g clipPath="url(#lens-spot-clip)">{v.spots.map((p,i)=><circle key={i} cx={115+100*p.z/range} cy={115-100*p.y/range} r="2.05" fill="#9ce6ff" opacity=".84"/>)}</g>
          <text x="115" y="12" fill="#bcd0df" textAnchor="middle" fontSize="9">±{fmt(range,2)} mm</text>
          <text x="115" y="227" fill="#e8c48b" textAnchor="middle" fontSize="9">{es?'CÍRCULO RMS':'RMS CIRCLE'}</text>
        </svg>
        <p className={s.spotCount}>{visible}/48 {es?'rayos dentro del visor':'rays inside the view'}</p>
        <dl><div><dt>{es?'Radio de mancha RMS':'RMS spot radius'}</dt><dd data-lens-rms={v.rms.toFixed(6)}>{fmt(v.rms*1000,0)} µm</dd></div>
        <div><dt>{es?'Mejor foco geométrico':'Best geometric focus'}</dt><dd>{fmt(v.best,2)} mm</dd></div>
        <div><dt>{es?'Aberración esférica axial':'Longitudinal spherical aberration'}</dt><dd>{fmt(v.paraxial-v.marginal,2)} mm</dd></div></dl>
      </div>
    </div>
    <div className={s.controls}>
      <label>{es?'Diámetro de apertura':'Aperture diameter'} <output>{fmt(2*aperture,1)} mm</output><input type="range" min="6" max="30" step="1" value={2*aperture} onChange={e=>setAperture(+e.target.value/2)} aria-label={es?'Diámetro de apertura':'Aperture diameter'}/></label>
      <label>{es?'Distancia del sensor':'Sensor distance'} <output>{fmt(sensor,1)} mm</output><input type="range" min={lensBench.minSensor} max={lensBench.maxSensor} step=".1" value={sensor} onChange={e=>setSensor(+e.target.value)} aria-label={es?'Distancia del sensor':'Sensor distance'}/></label>
      <div className={s.actions}><button type="button" onClick={()=>setSensor(Math.round(v.best*10)/10)}>{es?'Enfocar':'Refocus'}</button><button type="button" onClick={()=>{setAperture(12);setSensor(48);setMagnify(false)}}>{es?'Restablecer':'Reset'}</button></div>
    </div>
    <p className={s.note}>{es?'48 rayos muestreados en el área de la apertura. Óptica geométrica monocolor: no incluye difracción ni el diseño de un objetivo comercial. El banco 3D es ilustrativo; el perfil y los puntos usan los cálculos de Snell.':'48 rays sampled over the aperture area. Monochromatic geometric optics: diffraction and commercial lens design are not modeled. The 3D bench is illustrative; the profile and spots use Snell’s-law calculations.'}</p>
  </section>;
}
