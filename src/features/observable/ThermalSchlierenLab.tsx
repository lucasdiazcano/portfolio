'use client';
import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {SCHLIEREN,DEFAULT,schlierenRaster,witness,thermalPoint,type Knife,type Slit,type Cut,type SchlierenField} from './thermalSchlieren';
import s from './ThermalSchlierenLab.module.css';

function Field({kind,delta,slit,cut,knife,visible,es}:{kind:SchlierenField;delta:number;slit:Slit;cut:Cut;knife:Knife;visible:boolean;es:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),image=useRef<ImageData|null>(null),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{if(!visible||!canvas.current)return;const ctx=canvas.current.getContext('2d');if(!ctx){setFailed(true);return}
  const t=performance.now();image.current??=ctx.createImageData(SCHLIEREN.size,SCHLIEREN.size);
  schlierenRaster(kind,delta,slit,cut,knife,image.current.data);ctx.putImageData(image.current,0,0);
  canvas.current.dataset.paintMs=(performance.now()-t).toFixed(2);setReady(true);
 },[kind,delta,slit,cut,knife,visible]);
 const thermal=kind==='thermal',vert=knife==='y'||knife==='minus-y',px=vert?50:50+50*SCHLIEREN.sx/SCHLIEREN.half,py=vert?50-50*SCHLIEREN.sy/SCHLIEREN.half:50;
 const initialAlt=thermal?(es?'Temperatura inicial calculada: núcleo de 40 °C, ambiente de 20 °C.':'Initial computed temperature: 40°C core, 20°C ambient.'):(es?'Intensidad Schlieren inicial: núcleo caliente, ranura de 50 µm y corte del 50%.':'Initial Schlieren intensity: warm core, 50 µm slit and 50% cutoff.');
 const axis=vert?'y':'x';
 const alt=thermal
  ?(es?`Temperatura calculada del núcleo de ${20+delta} °C y ambiente de 20 °C.`:`Computed temperature: ${20+delta}°C core, 20°C ambient.`)
  :knife==='open'
   ?(es?'Intensidad uniforme del 100% con la cuchilla retirada. El desvío físico puede persistir.':'Uniform full transmission with knife removed. Physical deflection may persist.')
   :delta===0
    ?(es?`Intensidad uniforme del ${100*(1-cut)}% sin gradiente de densidad.`:`Uniform ${100*(1-cut)}% intensity with no density gradient.`)
    :(es?`Contraste Schlieren opuesto a ambos lados de la bolsa ${delta<0?'fría':'caliente'}, sensibilidad ${knife.startsWith('minus')?'−':'+'}${axis}.`:`Opposite Schlieren contrast across the ${delta<0?'cold':'warm'} pocket, ${knife.startsWith('minus')?'−':'+'}${axis} sensitivity.`);
 return <figure><figcaption>{thermal?(es?'Corte térmico · falso color':'Temperature slice · false color'):(es?'Imagen Schlieren · intensidad transmitida':'Schlieren image · transmitted intensity')}</figcaption>
  <div className={s.image} data-schlieren-field={kind}>
   <Image src={`/observable/schlieren/${kind}.png`} width={SCHLIEREN.size} height={SCHLIEREN.size} unoptimized alt={initialAlt} aria-hidden={ready}/>
   <canvas ref={canvas} width={SCHLIEREN.size} height={SCHLIEREN.size} role="img" aria-label={alt} aria-hidden={!ready} data-schlieren-ready={ready}/>
   {!thermal&&!failed&&<svg className={s.overlay} viewBox="0 0 100 100" aria-hidden="true"><circle cx={px} cy={py} r="2.2" fill="none" stroke="#e8c48b" strokeWidth=".6"/><path d={`M${px-3.5} ${py}h7M${px} ${py-3.5}v7`} stroke="#e8c48b" strokeWidth=".3"/><path d="M6 94H15.09M6 92v4M15.09 92v4" stroke="#152537" strokeWidth="1.2"/><path d="M6 94H15.09M6 92v4M15.09 92v4" stroke="#fff" strokeWidth=".5"/><text x="6" y="90" fill="#152537" stroke="#fff" strokeWidth=".45" paintOrder="stroke fill" fontWeight="700" fontSize="4">10 mm</text></svg>}
  </div>
  <div className={thermal?s.thermalbar:s.graybar}><i/><div><span>{thermal?'10°C':'0%'}</span><span>{thermal?'20°C':'50%'}</span><span>{thermal?'50°C':'100%'}</span></div></div>
  <p>{thermal?(es?'Plano central de 110 × 110 mm. Escala fija; 20 °C en el ambiente.':'Central plane, 110 × 110 mm. Fixed scale; 20°C ambient.'):(es?`Intensidad lineal del detector con transferencia sRGB fija. Punto dorado: coordenada cartesiana +${axis}, máximo módulo del gradiente de ese eje si hay contraste térmico. Invertir el filo no mueve el punto.`:`Linear detector intensity, fixed sRGB transfer. Gold point: positive Cartesian ${axis}, peak gradient magnitude along that axis when thermal contrast exists. Reversing the blade does not move the probe.`)}</p>
  {failed&&<p role="status">{es?'No hay contexto 2D. Se conserva la imagen inicial; las lecturas numéricas sí responden.':'No 2D context. The initial image remains; numerical readings still respond.'}</p>}
 </figure>
}
export function ThermalSchlierenLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',[delta,setDelta]=useState(DEFAULT.delta),[slit,setSlit]=useState<Slit>(DEFAULT.slit),[cut,setCut]=useState<Cut>(DEFAULT.cut),[knife,setKnife]=useState<Knife>(DEFAULT.knife),[visible,setVisible]=useState(false);
 const region=useRef<HTMLElement>(null);
 useEffect(()=>{const node=region.current;if(!node)return;if(typeof IntersectionObserver==='undefined'){const id=requestAnimationFrame(()=>setVisible(true));return()=>cancelAnimationFrame(id)}const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);io.disconnect()}},{rootMargin:'200px'});io.observe(node);return()=>io.disconnect()},[]);
 const w=witness(delta,slit,cut,knife),baseline=knife==='open'?1:1-cut,fmt=(x:number,n=1)=>x.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 const scale=1.35,left=220-slit*scale/2,right=left+slit*scale,blade=left+slit*scale*cut,shift=w.shift*scale;
 const labels:Record<Knife,string>={x:'→','minus-x':'←',y:'↑','minus-y':'↓',open:es?'Sin filo':'No blade'};
 return <section ref={region} className={s.panel} id="thermal-schlieren-lab" tabIndex={-1} data-case-stop aria-labelledby="thermal-schlieren-title" data-schlieren-delta={delta} data-schlieren-knife={knife}>
  <header><p className={s.kicker}>MATTER / {es?'ÓPTICA TÉRMICA':'THERMAL OPTICS'}</p><h3 id="thermal-schlieren-title">{es?'Cómo se hace visible el calor del aire':'How heat in air becomes visible'}</h3><p>{es?'Una bolsa de aire caliente es casi transparente. Sus gradientes de densidad desvían la luz. El borde de una cuchilla convierte ese pequeño desvío en contraste visible.':'A pocket of warm air is nearly transparent. Its density gradients deflect light. A knife edge converts that tiny deflection into visible contrast.'}</p></header>
  <div className={s.controls} data-schlieren-controls>
   <div><label htmlFor="schlieren-temperature">{es?'Temperatura del núcleo':'Core temperature'} <strong>{fmt(20+delta,0)} °C</strong></label><input id="schlieren-temperature" type="range" min="-10" max="30" step="1" value={delta} aria-valuetext={`${20+delta} °C`} onChange={e=>setDelta(Number(e.target.value))}/><div role="group" aria-label={es?'Temperaturas de referencia':'Reference temperatures'}>{[-10,0,20,30].map(v=><button key={v} type="button" aria-pressed={delta===v} onClick={()=>setDelta(v)}>{20+v}°</button>)}</div></div>
   <div><label htmlFor="schlieren-slit">{es?'Ancho de la ranura':'Slit width'}</label><select id="schlieren-slit" value={slit} onChange={e=>setSlit(Number(e.target.value) as Slit)}>{[50,100,200].map(v=><option key={v} value={v}>{v} µm</option>)}</select></div>
   <div><label htmlFor="schlieren-cut">{es?'Fracción interceptada':'Cutoff fraction'}</label><select id="schlieren-cut" value={cut} onChange={e=>setCut(Number(e.target.value) as Cut)} disabled={knife==='open'}>{[.25,.5,.75].map(v=><option key={v} value={v}>{v*100}%</option>)}</select></div>
   <div><span>{es?'Sensibilidad del filo':'Knife sensitivity'}</span><div role="group" aria-label={es?'Dirección sensible':'Sensitive direction'}>{(Object.keys(labels) as Knife[]).map(k=><button key={k} type="button" title={labels[k]} aria-label={k==='open'?labels[k]:`${es?'Sensibilidad':'Sensitivity'} ${labels[k]}`} aria-pressed={knife===k} onClick={()=>setKnife(k)}>{labels[k]}</button>)}</div></div>
  </div>
  <div className={s.fields}>
   <Field kind="thermal" delta={delta} slit={50} cut={.5} knife="open" visible={visible} es={es}/>
   <Field kind="optical" delta={delta} slit={slit} cut={cut} knife={knife} visible={visible} es={es}/>
  </div>
  <figure className={s.apparatus}><figcaption>{es?'Plano focal · tamaño de la ranura y desplazamiento real':'Focal plane · slit width and actual displacement'}</figcaption>
   <svg viewBox="0 0 440 202" role="img" aria-label={knife==='open'?(es?'Imagen de la ranura desplazada en el plano focal, sin cuchilla.':'Displaced slit image in the focal plane, no knife edge.'):(es?'La imagen de la ranura se desplaza respecto a una cuchilla fija en el plano focal.':'The image of the slit shifts relative to a fixed knife edge in the focal plane.')}>
    <rect x="18" y="20" width="404" height="144" rx="3" fill="#08121d" stroke="#425d72"/>
    <text x="24" y="37">{es?'Sin gradiente':'No gradient'}</text><text x="24" y="108">{es?'Punto dorado':'Gold point'}</text>
    <rect x={left} y="47" width={right-left} height="27" fill="#fcf1d3" stroke="#e8c48b"/>
    <rect x={left+shift} y="118" width={right-left} height="27" fill="#fcf1d3" stroke="#e8c48b"/>
    {knife!=='open'&&<g><rect x="18" y="41" width={blade-18} height="39" fill="#162b3d"/><rect x="18" y="112" width={blade-18} height="39" fill="#162b3d"/><path d={`M${blade} 41V80M${blade} 112V151`} stroke="#87dbff" strokeWidth="2.4"/></g>}
    <path d={`M${left} 88H${right}M${left} 84v8M${right} 84v8`} stroke="#e8c48b"/>
    <text x="220" y="100" textAnchor="middle">{slit} µm</text>
    <path d={`M220 155V166M${220+shift} 155V166M220 160H${220+shift}`} stroke="#87dbff"/>
    <text x="220" y="187" textAnchor="middle">Δ = {fmt(w.shift,2)} µm</text>
   </svg><p>{es?'Azul: borde fijo de la cuchilla. Claro: imagen de la ranura transmitida al detector. Desplazamiento Δ = fα (f = 500 mm); el diagrama amplía las micras para mostrarlas. Sin filo, el desvío físico sigue presente y se transmite toda la ranura.':'Blue: fixed knife edge. Light: slit image transmitted to the detector. Shift Δ = fα (f = 500 mm); the diagram magnifies micrometres for clarity. Without a blade the physical deflection remains and the whole slit is transmitted.'}</p>
  </figure>
  <div className={s.metrics}><div><small>{es?'Núcleo':'Core'}</small><strong>{fmt(thermalPoint(0,0,delta).temperature)} °C</strong></div><div><small>{knife==='open'?(es?'Desvío en x (sin filo)':'x deflection (no blade)'):(es?'Desvío proyectado':'Projected deflection')}</small><strong data-schlieren-alpha={w.alpha}>{fmt(w.alpha*1e6,2)} µrad</strong></div><div><small>{es?'Transmisión en punto / opuesto':'Point / opposite transmission'}</small><strong aria-live="polite" data-schlieren-plus={w.plus} data-schlieren-minus={w.minus}>{fmt(100*w.plus)}% / {fmt(100*w.minus)}%</strong></div><div><small>{es?'Fondo':'Background'}</small><strong>{fmt(100*baseline,0)}%</strong></div></div>
  <p className={s.note}>{es?'Aire seco ideal a 101325 Pa, perfil gaussiano estacionario de densidad, relación de Gladstone–Dale a 530 nm, camino de 120 mm, óptica geométrica de ángulo pequeño. Esta imagen sintetiza la respuesta de un sistema Schlieren ideal: no simula convección, turbulencia, difracción de la ranura ni una cámara real. El centro tiene gradiente cero, sea más caliente o más frío.':'Ideal dry air at 101325 Pa, stationary Gaussian density profile, Gladstone–Dale relation at 530 nm, 120 mm path, small-angle geometric optics. This synthesizes an ideal Schlieren response: it does not simulate convection, turbulence, slit diffraction or a real camera. The center has zero gradient, whether warmer or colder.'} <a href="https://doi.org/10.3390/s19010012">Gladstone–Dale</a> · <a href="https://publications.iafss.org/publications/frn/952/-1/view/frn_952.pdf">Finite knife-edge cutoff</a> · <a href="https://doi.org/10.1111/ina.12674">{es?'Aplicación: pluma térmica humana':'Application: human thermal plume'}</a>.</p>
  <noscript><style>{'[data-schlieren-controls],[data-schlieren-field] canvas{display:none!important}'}</style><p className={s.note}>{es?'Vista calculada estática: núcleo 40 °C, ranura 50 µm y corte de 50%.':'Computed static view: 40°C core, 50 µm slit and 50% cutoff.'}</p></noscript>
 </section>
}
