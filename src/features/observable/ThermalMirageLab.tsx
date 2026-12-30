'use client';
import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {MIRAGE,DEFAULT_MIRAGE,mirageProfile,mirageRaster,sourcePoint,inferiorImages,traceMirage} from './thermalMirage';
import s from './ThermalMirageLab.module.css';

function View({delta,distance,visible,reference,es}:{delta:number;distance:number;visible:boolean;reference:boolean;es:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),pixels=useRef<ImageData|null>(null),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!visible||!canvas.current)return;
  const context=canvas.current.getContext('2d');if(!context){setFailed(true);return}
  const start=performance.now();
  pixels.current??=context.createImageData(MIRAGE.width,MIRAGE.height);
  mirageRaster(delta,distance,pixels.current.data);
  context.putImageData(pixels.current,0,0);
  canvas.current.dataset.paintMs=(performance.now()-start).toFixed(2);setReady(true);
 },[delta,distance,visible]);
 const initial=reference?(es?'Escena de referencia calculada sin gradiente de temperatura.':'Computed reference scene without a temperature gradient.'):(es?'Escena calculada con una capa caliente de 10 cm y contraste de 50 °C.':'Computed scene with a 10 cm hot layer and 50°C temperature contrast.');
 const alt=delta===0?(es?`Rayos rectos, sin gradiente térmico, plano a ${distance} m.`:`Straight rays, no thermal gradient, source plane ${distance} m away.`):(es?`Imagen por trazado de rayos con contraste térmico de ${delta} °C y plano a ${distance} m.`:`Ray-traced image with ${delta}°C temperature contrast, source plane ${distance} m away.`);
 return <figure><figcaption>{reference?(es?'Referencia · aire uniforme':'Reference · uniform air'):delta===0?(es?'Control · sin gradiente térmico':'Control · no thermal gradient'):(es?'Atmósfera estratificada · rayos curvos':'Stratified atmosphere · curved rays')}</figcaption>
  <div className={s.picture}>
   <Image src={`/observable/mirage/${reference?'uniform':'warm'}.png`} width={MIRAGE.width} height={MIRAGE.height} unoptimized alt={initial} aria-hidden={ready}/>
   <canvas ref={canvas} width={MIRAGE.width} height={MIRAGE.height} role="img" aria-label={alt} aria-hidden={!ready} data-mirage-ready={ready} data-mirage-view={reference?'reference':'gradient'}/>
  </div>
  {failed&&<p className={s.notice} role="status">{es?'La imagen calculada inicial sigue visible; este navegador no permite dibujar el estado actualizado.':'The initial computed image remains visible; this browser cannot draw the updated state.'}</p>}
 </figure>;
}

function RayDiagram({delta,distance,angle,inferior,es}:{delta:number;distance:number;angle:number;inferior:number|null;es:boolean}){
 const p=mirageProfile(delta),x=(v:number)=>64+v/distance*520,y=(v:number)=>166-v*48;
 const directAngle=Math.atan((1.8-MIRAGE.eye)/distance)*180/Math.PI;
 const points=(a:number)=>{
  const samples=[];
  for(let i=0;i<=180;i++){
   const q=traceMirage(a*Math.PI/180,distance*i/180,p);samples.push(`${x(q.x).toFixed(3)},${y(q.y).toFixed(3)}`);
   if(q.kind==='ground')break;
  }
  return samples.join(' ');
 };
 const selected=sourcePoint(angle,distance,delta);
 return <figure className={s.diagram}><figcaption>{es?'Corte vertical de los rayos · plano central':'Cross-section of rays · central plane'}</figcaption>
 <svg viewBox="0 0 628 211" role="img" aria-label={es?'Trayectorias calculadas en una atmósfera estratificada. La altura está ampliada respecto de la distancia.':'Calculated ray paths in a stratified atmosphere, with height exaggerated relative to distance.'}>
  <defs><clipPath id="mirage-plot-clip"><rect x="63" y="16" width="522" height="151"/></clipPath></defs>
  <rect x="64" y="16" width="520" height="150" fill="#0b1c2b" stroke="#4e6478"/>
  {[0,1,2,3].map(v=><g key={v}><path d={`M64 ${y(v)}H584`} stroke="#263d52" strokeDasharray="4 5"/><text x="54" y={y(v)+4} textAnchor="end">{v} m</text></g>)}
  <rect x="64" y={y(MIRAGE.H)} width="520" height={48*MIRAGE.H} fill={delta===0?'#4b697a':'#df9454'} opacity=".4"/>
  <path d="M64 166H584" stroke="#bfac88" strokeWidth="2"/>
  <g clipPath="url(#mirage-plot-clip)">
   <polyline points={points(directAngle)} fill="none" stroke="#87dbff" strokeWidth="2"/>
   {inferior!==null&&<polyline points={points(inferior)} fill="none" stroke="#e8c48b" strokeWidth="2.4"/>}
   <polyline points={points(angle)} fill="none" stroke="#e39d91" strokeWidth="1.5" strokeDasharray="5 3"/>
   {selected.kind==='ground'&&<circle cx={x(selected.x)} cy={166} r="3.4" fill="#f5b1a1"/>}
   {selected.turnX!==null&&selected.inverted&&selected.turnX<=distance&&<circle cx={x(selected.turnX)} cy={y(selected.turnY!)} r="3" fill="#e39d91"/>}
  </g>
  <circle cx="64" cy={y(MIRAGE.eye)} r="4" fill="#e8f1f7"/>
  <path d="M584 16V166" stroke="#c8d8e6" strokeWidth="1.5"/>
  <circle cx="584" cy={y(1.8)} r="4" fill="#e8c48b"/>
  <text x="64" y="190">0 m</text><text x="584" y="190" textAnchor="end">{distance} m</text>
  <text x="314" y="207" textAnchor="middle">{es?'Altura vertical ampliada':'Vertical height exaggerated'}</text>
 </svg>
 <div className={s.legend}><span><i style={{background:'#87dbff'}}/>{es?'Directo al punto 1,8 m':'Direct to 1.8 m point'}</span>{inferior!==null&&<span><i style={{background:'#e8c48b'}}/>{es?'Inferior al mismo punto':'Inferior to same point'}</span>}<span><i style={{background:'#e39d91'}}/>{es?'Rayo de prueba':'Probe ray'}</span></div>
 <p>{es?'La capa próxima al suelo mide solo 10 cm. El eje vertical está muy ampliado: los rayos no tienen esta curvatura aparente en una vista a escala. Un rayo que alcanza el suelo termina ahí.':'The modeled near-ground layer is only 10 cm thick. The vertical axis is greatly exaggerated; the rays do not have this apparent curvature in a true-scale view. A ray reaching the ground stops there.'}</p>
 </figure>;
}

export function ThermalMirageLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',[delta,setDelta]=useState(DEFAULT_MIRAGE.delta),[distance,setDistance]=useState(DEFAULT_MIRAGE.distance),[angle,setAngle]=useState(-.45),[visible,setVisible]=useState(false);
 const region=useRef<HTMLElement>(null);
 useEffect(()=>{const node=region.current;if(!node)return;if(typeof IntersectionObserver==='undefined'){const id=requestAnimationFrame(()=>setVisible(true));return()=>cancelAnimationFrame(id)}const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);io.disconnect()}},{rootMargin:'200px'});io.observe(node);return()=>io.disconnect()},[]);
 const profile=mirageProfile(delta),probe=sourcePoint(angle,distance,delta),inversions=inferiorImages(1.8,distance,delta),inferior=inversions[0]??null;
 const direct=Math.atan((1.8-MIRAGE.eye)/distance)*180/Math.PI;
 const fmt=(v:number,n=2)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 return <section ref={region} className={s.panel} id="thermal-mirage-lab" tabIndex={-1} data-case-stop aria-labelledby="thermal-mirage-title">
 <header><p className={s.kicker}>MATTER / {es?'ÓPTICA ATMOSFÉRICA':'ATMOSPHERIC OPTICS'}</p><h3 id="thermal-mirage-title">{es?'Un espejismo sin agua ni espejo':'A mirage without water or a mirror'}</h3>
 <p>{es?'El aire más caliente cerca del suelo refracta los rayos. Un mismo cartel lejano puede llegar a los ojos por dos caminos y verse invertido debajo de su imagen directa.':'Hotter air near the ground refracts light. A single distant sign can reach the eye along two paths and appear inverted below its direct image.'}</p></header>
 <div className={s.controls} data-mirage-controls>
  <div><label htmlFor="mirage-temperature">{es?'Temperatura junto al suelo':'Temperature next to ground'} <strong>{20+delta} °C</strong></label>
   <input id="mirage-temperature" type="range" min="0" max="50" step="1" value={delta} aria-valuetext={`${20+delta} °C`} onChange={e=>setDelta(Number(e.target.value))}/>
   <div role="group" aria-label={es?'Temperaturas de referencia':'Reference temperatures'}>{[0,20,35,50].map(v=><button type="button" key={v} aria-pressed={delta===v} onClick={()=>setDelta(v)}>{20+v}°</button>)}</div>
  </div>
  <div><label htmlFor="mirage-distance">{es?'Distancia al plano de imagen':'Source plane distance'}</label>
   <select id="mirage-distance" value={distance} onChange={e=>setDistance(Number(e.target.value))}>{[200,300,400].map(d=><option key={d} value={d}>{d} m</option>)}</select>
  </div>
  <div><label htmlFor="mirage-angle">{es?'Ángulo del rayo de prueba':'Probe ray angle'} <strong>{fmt(angle,3)}°</strong></label>
   <input id="mirage-angle" type="range" min="-.65" max=".20" step=".001" value={angle} aria-valuetext={`${fmt(angle,3)}°`} onChange={e=>setAngle(Number(e.target.value))}/>
   <button type="button" disabled={inferior===null} onClick={()=>inferior!==null&&setAngle(Math.round(inferior*1000)/1000)}>{es?'Apuntar cerca del cartel invertido':'Aim near the inverted sign'}</button>
  </div>
 </div>
 <div className={s.images}>
  <View delta={0} distance={distance} visible={visible} reference es={es}/>
  <View delta={delta} distance={distance} visible={visible} reference={false} es={es}/>
 </div>
 <p className={s.note}>{es?'Misma textura original de cartel, bandera y paisaje, muestreada en el punto donde cada rayo alcanza el plano lejano. No hay una copia invertida de la imagen ni reflexión especular del asfalto.':'The same original sign, flag and landscape texture is sampled where each ray reaches the distant plane. No flipped image or specular asphalt reflection is inserted.'}</p>
 <RayDiagram delta={delta} distance={distance} angle={angle} inferior={inferior} es={es}/>
 <div className={s.metrics}>
  <div><small>{es?'Ángulo de roce con el suelo (abajo)':'Ground-grazing angle (downward)'}</small><strong data-mirage-critical={profile.critical}>{delta?fmt(profile.critical,4)+'°':'—'}</strong></div>
  <div><small>{es?'Punto de 1,8 m · directo / inferior':'1.8 m point · direct / inferior'}</small><strong data-mirage-inferior={inferior??''}>{fmt(direct,4)}° / {inferior===null?'—':fmt(inferior,4)+'°'}</strong></div>
  <div><small>{probe.kind==='ground'?(es?'Intersección del rayo con el suelo':'Probe ground intersection'):(es?'Altura del rayo en el plano lejano':'Probe height at source plane')}</small><strong data-mirage-kind={probe.kind} data-mirage-y={probe.y} data-mirage-x={probe.x}>{probe.kind==='ground'?(es?'Suelo a ':'Ground at ')+fmt(probe.x,1)+' m':fmt(probe.y,3)+' m'}</strong></div>
  <div><small>{es?'Altura mínima del rayo que retorna':'Minimum height of returning ray'}</small><strong data-mirage-turn={probe.inverted?probe.turnY??'':''}>{probe.inverted&&probe.turnY!==null?fmt(probe.turnY*1000,1)+' mm':'—'}</strong></div>
 </div>
 <p className={s.note}>{es?'Modelo geométrico idealizado: aire seco a presión constante (101325 Pa), ambiente de 20 °C y observador a 1,2 m. Índice al cuadrado lineal en los primeros 10 cm y constante encima; temperatura deducida del índice con Gladstone–Dale a 530 nm. El plano lejano y el suelo son ilustraciones propias. No es una medición de carretera, ni incluye turbulencia, relieve, curvatura terrestre o dispersión espectral.':'Idealized geometric model: dry air at constant pressure (101325 Pa), 20°C ambient and 1.2 m observer. Squared index is linear over the first 10 cm and constant above; temperature follows the index through Gladstone–Dale at 530 nm. The distant plane and ground are original illustrations. Not a road measurement; no turbulence, terrain, Earth curvature or spectral dispersion.'} <a href="https://doi.org/10.3390/s19010012">Gladstone–Dale</a> · <a href="https://rmf.smf.mx/ojs/index.php/rmf/article/view/6057">{es?'Formación de espejismos':'Mirage formation'}</a> · <a href="https://opg.optica.org/ao/abstract.cfm?uri=ao-54-4-b170">Applied Optics</a>.</p>
 <noscript><style>{'[data-mirage-controls],[data-mirage-view]{display:none!important}'}</style><p className={s.note}>{es?'Comparación estática calculada a 400 m (20 °C y 70 °C junto al suelo).':'Computed static comparison at 400 m (20°C and 70°C next to the ground).'}</p></noscript>
 </section>;
}
