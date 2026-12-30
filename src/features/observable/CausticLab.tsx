'use client';
import {useEffect,useId,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import data from './generated/causticEvidence.json';
import s from './CausticLab.module.css';

const path=(name:string)=>'/observable/caustics/'+name;
export function CausticLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',uid=useId();
 const [requested,setRequested]=useState(1),[active,setActive]=useState(1);
 const [flat,setFlat]=useState(false),[shownFlat,setShownFlat]=useState(false);
 const [error,setError]=useState(false),[retry,setRetry]=useState(0);
 const want=data.samples[requested],sample=data.samples[active],desired=flat?want.flat:want.ripple,shown=shownFlat?sample.flat:sample.ripple;
 const pending=desired.file!==shown.file&&!error;
 useEffect(()=>{
  if(desired.file===shown.file)return;
  let alive=true;const img=new window.Image();
  const loaded=()=>{if(alive){setActive(requested);setShownFlat(flat);setError(false)}};
  const failed=()=>{if(alive)setError(true)};
  if(typeof img.decode==='function'){img.src=path(desired.file);void img.decode().then(loaded,failed);}
  else{img.onload=loaded;img.onerror=failed;img.src=path(desired.file)}
  return()=>{alive=false;img.onload=null;img.onerror=null};
 },[desired.file,shown.file,requested,flat,retry]);
 const num=(v:number,n=2)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 const selectDepth=(i:number)=>{setError(false);setRequested(i)};
 const selectFlat=(v:boolean)=>{setError(false);setFlat(v)};
 const rays=shownFlat?sample.flatRays:sample.rays;
 const half=data.domainM/2,width=320,height=234,scale=750,margin=(width-data.domainM*scale)/2;
 const sy=(z:number)=>25-z*scale;
 const sx=(x:number)=>margin+(x+half)*scale;
 const floor=sy(-sample.depthM);
 const profile=shownFlat?data.profile.map(p=>[p[0],0]):data.profile;
 return <section id="caustic-lab" data-case-stop tabIndex={-1} aria-labelledby="caustic-title" className={s.section}>
  <header className={s.head}><p className={s.kicker}>MATTER / 04 · {es?'TRANSPORTE DE LUZ':'LIGHT TRANSPORT'}</p><h2 id="caustic-title">{es?'Cuando el agua concentra la luz.':'When water concentrates light.'}</h2><p>{es?'Una superficie ondulada desvía rayos de una fuente distante hacia el fondo. Cambiá la profundidad para observar cómo se reúnen o se dispersan, sin cambiar la exposición.':'A rippled surface redirects rays from a distant light source toward the floor. Change the depth to see rays converge or spread out, with the same exposure.'}</p></header>
  <div className={s.stage}>
   <div className={s.visual}>
    <div className={s.visor}><span>{es?'RECEPTOR HORIZONTAL':'HORIZONTAL RECEIVER'}</span><span>{data.wavelengthNm} nm · {num(data.nWater,3)} IOR · {num(data.domainM*100,0)} × {num(data.domainM*100,0)} cm</span></div>
    <div className={s.image} data-caustic-image={shown.file} aria-busy={pending}>
     <Image unoptimized src={path(shown.file)} alt={shownFlat?(es?'Mapa de irradiancia uniforme bajo una superficie de agua plana.':'Uniform irradiance map beneath a flat water surface.'):(es?'Cáusticas calculadas con redes luminosas de concentración refractiva.':'Computed caustics with bright networks of refracted irradiance.')} width={data.width} height={data.height} sizes="(max-width:760px) 94vw, 65vw" />
     <span className={s.badge}>{shownFlat?(es?'PLANA · CONTROL':'FLAT · CONTROL'):(es?'ONDULADA':'RIPPLED')} · {num(sample.depthM,2)} m</span>
    </div>
    <div className={s.legend}><span>0</span><i style={{background:'linear-gradient(90deg,'+data.legend.map(p=>p.color+' '+p.percent+'%').join(',')+')'}}/><span>{data.displayMax}× E₀</span></div>
    <p className={s.note}>{es?'Irradiancia relativa a la luz incidente, escala cromática fija. Los valores por encima del máximo se saturan en la imagen.':'Irradiance relative to incident light, fixed colour scale. Values above the display maximum are clipped.'} {shown.clipped>0&&(es?'Píxeles saturados: ':'Clipped pixels: ')+num(shown.clipped*100,2)+'%.'}</p>
    {pending&&<p role="status" className={s.status}>{es?'Cargando el mapa…':'Loading the map…'}</p>}
    {error&&<p role="alert" className={s.status}>{es?'No se pudo cargar el mapa.':'Could not load the map.'} <button type="button" onClick={()=>{setError(false);setRetry(x=>x+1)}}>{es?'Reintentar':'Retry'}</button></p>}
   </div>
   <aside className={s.control}>
    <p className={s.kicker}>{es?'AGUA · AIRE · RECEPTOR':'WATER · AIR · RECEIVER'}</p>
    <label htmlFor={uid+'depth'}>{es?'Profundidad':'Depth'} <output>{num(want.depthM)} m</output></label>
    <input type="range" id={uid+'depth'} min={0} max={data.samples.length-1} step={1} aria-valuetext={num(want.depthM)+' m'} value={requested} onChange={e=>selectDepth(+e.target.value)}/>
    <div className={s.depths} role="group" aria-label={es?'Profundidades calculadas':'Computed depths'}>{data.samples.map((item,i)=><button key={item.depthM} aria-pressed={requested===i} type="button" onClick={()=>selectDepth(i)}>{num(item.depthM)} m</button>)}</div>
    <div className={s.modes} role="group" aria-label={es?'Superficie de agua':'Water surface'}><button type="button" aria-pressed={!flat} onClick={()=>selectFlat(false)}>{es?'Ondulada':'Rippled'}</button><button type="button" aria-pressed={flat} onClick={()=>selectFlat(true)}>{es?'Plana':'Flat'}</button></div>
    <div className={s.readouts} aria-live="polite">
     <div><span>{es?'Energía que llega':'Energy delivered'}</span><strong>{num(shown.deposited*100,1)}%</strong></div>
     <div><span>{es?'Percentil 95':'95th percentile'}</span><strong>{num(shown.p95)}× E₀</strong></div>
     <div><span>{es?'Variación espacial (CV)':'Spatial variation (CV)'}</span><strong>{num(shown.cv*100,1)}%</strong></div>
    </div>
    <div className={s.ledger} aria-label={es?'Balance de energía':'Energy balance'}>
     <div className={s.energyBar} aria-hidden="true"><i style={{width:shown.deposited*100+'%',background:'#79c9de'}}/><i style={{width:shown.reflected*100+'%',background:'#e8c48b'}}/><i style={{width:shown.absorbed*100+'%',background:'#657286'}}/></div>
     <p>{es?'Receptor':'Receiver'} {num(shown.deposited*100,1)}% · {es?'Reflejada':'Reflected'} {num(shown.reflected*100,1)}% · {es?'Absorbida':'Absorbed'} {num(shown.absorbed*100,1)}%</p>
    </div>
    <div className={s.cut}><svg viewBox={'0 0 '+width+' '+height} role="img" aria-label={es?'Corte proyectado de los rayos calculados, el agua y el receptor.':'Projected cross-section of computed rays, water and receiver.'}>
      <defs><clipPath id={uid+'clip'}><rect x="0" y="0" width={width} height={height}/></clipPath></defs>
      <path d={profile.map((p,i)=>(i?"L":"M")+sx(p[0])+","+sy(p[1])).join(" ")+" L"+(width-margin)+","+floor+" H"+margin+" Z"} fill="#123347" opacity=".6"/>
      <g clipPath={'url(#'+uid+'clip)'}>{rays.map((r,i)=><path key={i} d={'M'+sx(r.x)+',4 L'+sx(r.x)+','+sy(r.z)+' L'+sx(r.hitX)+','+floor} fill="none" stroke="#e8c48b" strokeWidth="1.15" opacity=".76"/>)}</g>
      <path d={profile.map((p,i)=>(i?'L':'M')+sx(p[0])+','+sy(p[1])).join(' ')} stroke="#a9eaff" strokeWidth="1.7" fill="none"/>
      <path d={'M'+margin+','+floor+'H'+(width-margin)} stroke="#b4d4e1" strokeWidth="2"/>
      <text x="16" y={height-4} fill="#a4c4d7" fontSize="9">{es?'Rayos centrales · proyección x-z · misma escala':'Central rays · x-z projection · equal scale'}</text>
    </svg></div>
    <p className={s.note}>{es?'Cada opción es un cálculo de rayos independiente; la referencia plana es analítica y fue verificada por muestreo. La superficie es prescrita y periódica, no fluidodinámica. Incluye refracción, reflexión Fresnel y absorción. Sin dispersión múltiple ni difracción.':'Each option is a separate ray calculation; the flat reference is analytical and was checked by sampling. The surface is prescribed and periodic, not fluid dynamics; includes refraction, Fresnel reflection and absorption. No multiple scattering or diffraction.'}</p>
    <div className={s.links}><a className={s.link} href="/observable/caustics/metrics.json">{es?'Método y mediciones':'Method and measurements'} ↗</a><a className={s.link} href="/observable/caustics/streaming-benchmark.json">{es?'Prueba de rendimiento':'Compute benchmark'} ↗</a></div>
   </aside>
  </div>
  <p className={s.scope}>{es?'Modelo óptico independiente del portfolio; no es una integración del Matter Engine ni una fotografía de una piscina. E₀ = irradiancia incidente sobre el plano horizontal. Disco luminoso de 0,53°; agua pura idealizada. El corte muestra los rayos centrales sin envolver sus trayectorias.':'Independent portfolio optics model; not a Matter Engine integration or pool photograph. E₀ = incident irradiance on the horizontal plane. 0.53° source disk; idealised pure water. The section shows unwrapped central rays.'}</p>
  <a className={s.link} href="#moving-caustic-lab">{es?'Ver las cáusticas en movimiento ↓':'See the caustics in motion ↓'}</a>
  <noscript><p className={s.note}>{es?'Vista calculada estática; habilitá JavaScript para cambiar profundidad y superficie.':'Static computed view; enable JavaScript to change depth and surface.'}</p></noscript>
 </section>
}
