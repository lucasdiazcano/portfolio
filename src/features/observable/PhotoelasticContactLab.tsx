'use client';
import {useEffect,useId,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {DISK,diskStress,orientationFactor,transmission,type Polariscope,type SpectralMode} from './photoelasticDisk';
import {CONTACT_ANGLES,CONTACT_RASTER,contactGeometry,contactPressure,finiteContactStress,paintContactRaster} from './photoelasticContact';
import s from './PhotoelasticContactLab.module.css';
const {size:S,centre:C,radius:R}=CONTACT_RASTER;
type Probe={x:number;y:number};
function arc(center:number,alpha:number){
 const a=center-alpha,b=center+alpha;
 return 'M'+(C+R*Math.cos(a))+' '+(C-R*Math.sin(a))+'A'+R+' '+R+' 0 0 0 '+(C+R*Math.cos(b))+' '+(C-R*Math.sin(b));
}
function DiskView({es,finite,alpha,load,mode,angle,spectral,probe,choose,visible}:{es:boolean;finite:boolean;alpha:number;load:number;mode:Polariscope;angle:number;spectral:SpectralMode;probe:Probe;choose:(x:number,y:number)=>void;visible:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),image=useRef<ImageData|null>(null),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 const p=finite?finiteContactStress(probe.x,probe.y,load,alpha):diskStress(probe.x,probe.y,load);
 const rasterAlpha=finite?alpha:0;
 useEffect(()=>{
  if(!visible||!canvas.current)return;
  const frame=requestAnimationFrame(()=>{
   const element=canvas.current,ctx=element?.getContext('2d');if(!element||!ctx){setReady(false);setFailed(true);return;}
   const start=performance.now();image.current??=ctx.createImageData(S,S);
   paintContactRaster(image.current.data,contactGeometry(rasterAlpha===0?null:rasterAlpha),load,mode,angle,spectral);ctx.putImageData(image.current,0,0);
   element.dataset.contactPaintMs=(performance.now()-start).toFixed(2);element.dataset.contactAlpha=String(rasterAlpha);element.dataset.contactLoad=String(load);
   setReady(true);setFailed(false);
  });return()=>cancelAnimationFrame(frame);
 },[visible,rasterAlpha,load,mode,angle,spectral]);
 const pointX=C+R*probe.x,pointY=C-R*probe.y;
 return <figure className={s.figure} data-contact-view={finite?'arc':'point'} data-contact-ready={ready}><figcaption><strong>{finite?(es?'Presión repartida':'Distributed pressure'):(es?'Fuerzas puntuales':'Point forces')}</strong><span>{finite?(es?'Semiángulo ':'Half-angle ')+(ready?alpha:15)+'°':(es?'Contacto ideal':'Ideal contact')}</span></figcaption>
  <div className={s.disk}>
   {!ready&&<Image unoptimized width={S} height={S} src={'/observable/photoelastic-contact/'+(finite?'arc-15':'point')+'.png'} alt={finite?(es?'Referencia fotoelástica calculada de presión de arco de 15 grados.':'Computed reference of 15-degree pressure arcs.'):(es?'Referencia fotoelástica de fuerzas puntuales.':'Computed point-force photoelastic reference.')} loading="lazy"/>}
   <canvas ref={canvas} width={S} height={S} role="img" aria-label={finite?(es?'Franjas con presión radial uniforme en dos arcos. Tocá para medir.':'Fringes with uniform radial pressure on two arcs. Tap to probe.'):(es?'Franjas con dos fuerzas diametrales puntuales. Tocá para medir.':'Fringes with two diametral point loads. Tap to probe.')} style={{visibility:ready?'visible':'hidden'}} onPointerDown={e=>{const r=e.currentTarget.getBoundingClientRect();choose(((e.clientX-r.left)/r.width*S-C)/R,(C-(e.clientY-r.top)/r.height*S)/R);}}/>
   <svg className={s.overlay} viewBox="0 0 440 440" aria-hidden="true">
    <circle cx={C} cy={C} r={R} stroke="#9bb2c1" strokeWidth="1" fill="none"/>
    {finite&&<g fill="none" stroke="#e8c48b" strokeWidth="3.2">{[Math.PI/2,-Math.PI/2].map((a,i)=><path key={i} d={arc(a,(ready?alpha:15)*Math.PI/180)}/>)}</g>}
    <g stroke="#e8c48b" strokeWidth="2" fill="none"><path d="M220 9V31M213 23L220 31L227 23"/><path d="M220 431V409M213 417L220 409L227 417"/></g><text x="233" y="16">P</text><text x="233" y="432">P</text>
    {ready&&<g stroke="#fff" fill="none"><circle cx={pointX} cy={pointY} r="8" strokeWidth="1.5" strokeDasharray={p?undefined:'3 3'}/>{p?.angle!==null&&p?.angle!==undefined&&<path d={'M'+(pointX-12*Math.cos(p.angle))+' '+(pointY+12*Math.sin(p.angle))+' L'+(pointX+12*Math.cos(p.angle))+' '+(pointY-12*Math.sin(p.angle))} strokeWidth="1.3"/>}</g>}
    <path d="M24 418H96.4M24 413V423M96.4 413V423" stroke="#c9d8e4"/><text x="24" y="435" fill="#c9d8e4">10 mm</text>
   </svg>
  </div>
  <p className={s.note}>{finite?(es?'Arcos ámbar: región de tracción prescrita. No hay una máscara de contacto finito.':'Amber arcs: prescribed traction region. No finite-contact mask.'):(es?'Rayado: los mismos entornos singulares excluidos de 3 mm que en el modelo anterior.':'Hatching: same excluded 3 mm singular neighborhoods as the preceding model.')}</p>
  {!ready&&<p className={s.note}>{failed?(es?'Lienzo no disponible; referencia estática 650 N, 15° (arcos), polariscopio circular.':'Canvas unavailable; static 650 N, 15° arc, circular reference.'):(es?'Referencia estática calculada · 650 N, luz blanca circular.':'Computed static reference · 650 N, circular white light.')}</p>}
 </figure>
}
export function PhotoelasticContactLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',id=useId(),root=useRef<HTMLElement>(null),[visible,setVisible]=useState(false);
 const [load,setLoad]=useState(650),[alpha,setAlpha]=useState<number>(15),[mode,setMode]=useState<Polariscope>('circular'),[angle,setAngle]=useState(45),[spectral,setSpectral]=useState<SpectralMode>('white'),[probe,setProbe]=useState<Probe>({x:0,y:.72});
 useEffect(()=>{
  const el=root.current;if(!el)return;
  if(typeof IntersectionObserver==='undefined'){const r=requestAnimationFrame(()=>setVisible(true));return()=>cancelAnimationFrame(r);}
  const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);io.disconnect();}},{rootMargin:'100px'});io.observe(el);return()=>io.disconnect();
 },[]);
 const choose=(x:number,y:number)=>{if(x*x+y*y<1)setProbe({x,y});};
 const point=diskStress(probe.x,probe.y,load),finite=finiteContactStress(probe.x,probe.y,load,alpha);
 const pressure=contactPressure(load,alpha),fCenter=finiteContactStress(0,0,load,alpha)!,pCenter=diskStress(0,0,load)!;
 const num=(v:number,n=2)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 const px=(y:number)=>42+(y+1)/2*320,py=(v:number)=>132-v/50*112;
 const profile=(isFinite:boolean)=>{
  let path='',connected=false;
  for(let i=0;i<=240;i++){
   const y=-.999+1.998*i/240,p=isFinite?finiteContactStress(0,y,load,alpha):diskStress(0,y,load);
   if(!p){connected=false;continue;}
   path+=(connected?'L':'M')+px(y).toFixed(3)+' '+py(p.difference/1e6).toFixed(3);connected=true;
  }
  return path;
 };
 const mono=spectral==='white'?550:spectral;
 const tr=(p:typeof point)=>p?100*transmission(p.retardanceNm,mono,orientationFactor(p.angle,angle,mode)):null;
 return <section ref={root} id="photoelastic-contact-lab" tabIndex={-1} className={s.root} aria-labelledby="photoelastic-contact-title" data-contact-load={load} data-contact-angle={alpha} data-contact-mode={mode} data-contact-spectral={spectral}>
  <header className={s.head}><p className={s.kicker}>MATTER / {es?'CARGA DISTRIBUIDA':'DISTRIBUTED CONTACT'}</p><h2 id="photoelastic-contact-title">{es?'Qué cambia cuando la carga tiene ancho.':'What changes when the load has width.'}</h2><p>{es?'Aplicá la misma fuerza resultante a cada lado del disco. Una fuerza concentrada crea una tensión singular; repartirla sobre un arco redistribuye las tensiones y revela otro patrón fotoelástico.':'Apply the same resultant force to each side of the disk. A concentrated force creates singular stress; spreading it over an arc redistributes stress and reveals a different photoelastic pattern.'}</p></header>
  <div className={s.deck}>
   <div className={s.pair}>
    <DiskView es={es} finite={false} alpha={alpha} load={load} mode={mode} angle={angle} spectral={spectral} probe={probe} choose={choose} visible={visible}/>
    <DiskView es={es} finite={true} alpha={alpha} load={load} mode={mode} angle={angle} spectral={spectral} probe={probe} choose={choose} visible={visible}/>
   </div>
   <div className={s.controls} data-contact-js>
    <div><label htmlFor={id+'load'}>{es?'Fuerza resultante por lado':'Resultant force per side'} <output>{load} N</output></label><input id={id+'load'} type="range" min={0} max={DISK.maxLoad} step={5} value={load} aria-valuetext={load+' N'} onChange={e=>setLoad(Number(e.currentTarget.value))}/></div>
    <div><p className={s.kicker}>{es?'SEMIÁNGULO DE CONTACTO':'CONTACT HALF-ANGLE'}</p><div className={s.buttons} role="group" aria-label={es?'Semiancho del contacto':'Contact half-angle'}>{CONTACT_ANGLES.map(v=><button type="button" key={v} aria-pressed={alpha===v} onClick={()=>setAlpha(v)}>{v}°</button>)}</div></div>
    <div><p className={s.kicker}>{es?'POLARISCOPIO':'POLARISCOPE'}</p><div className={s.buttons} role="group" aria-label={es?'Polariscopio comparativo':'Comparison polariscope'}>{(['circular','linear'] as const).map(v=><button type="button" key={v} aria-pressed={mode===v} onClick={()=>setMode(v)}>{v==='circular'?(es?'Circular oscuro':'Dark circular'):(es?'Lineal cruzado':'Crossed linear')}</button>)}</div></div>
    <div><p className={s.kicker}>{es?'ILUMINACIÓN':'ILLUMINATION'}</p><div className={s.buttons} role="group" aria-label={es?'Espectro comparativo':'Comparison spectrum'}>{(['white',450,550,650] as const).map(v=><button type="button" key={v} aria-pressed={spectral===v} onClick={()=>setSpectral(v)}>{v==='white'?(es?'Luz blanca':'White light'):v+' nm'}</button>)}</div></div>
    {mode==='linear'&&<div><label htmlFor={id+'angle'}>{es?'Ángulo polarizador':'Polarizer angle'} <output>{angle}°</output></label><input id={id+'angle'} type="range" min={0} max={90} step={1} value={angle} onChange={e=>setAngle(Number(e.currentTarget.value))}/></div>}
    <div className={s.probes}><p className={s.kicker}>{es?'SONDA COMÚN':'SHARED PROBE'}</p><div className={s.buttons} role="group" aria-label={es?'Sonda comparativa':'Comparison probe'}>{[[0,0,es?'Centro':'Centre'],[.45,.35,es?'Diagonal':'Diagonal'],[0,.72,es?'Eje':'Axis'],[0,.97,es?'Cerca del contacto':'Near contact']].map(([x,y,label])=><button type="button" key={String(label)} onClick={()=>choose(Number(x),Number(y))}>{label}</button>)}</div></div>
   </div>
   <div className={s.metrics}>
    <div><span>{es?'Presión radial uniforme':'Uniform radial pressure'}</span><strong data-contact-pressure={pressure}>{num(pressure/1e6,3)} MPa</strong></div>
    <div><span>{es?'Ancho proyectado del arco':'Projected arc width'}</span><strong>{num(2*DISK.radius*Math.sin(alpha*Math.PI/180)*1000,2)} mm</strong><small>{es?'Ángulo total':'Full angle'} {2*alpha}°</small></div>
    <div><span>{es?'Δσ en el centro · puntual / repartida':'Centre Δσ · point / distributed'}</span><strong>{num(pCenter.difference/1e6,2)} / {num(fCenter.difference/1e6,2)} MPa</strong></div>
   </div>
   <div className={s.analysis}>
    <figure className={s.profile}><figcaption>{es?'Diferencia de tensiones en el eje vertical':'Stress difference along vertical axis'}</figcaption><svg viewBox="0 0 390 159" role="img" aria-label={es?'Comparación de diferencias de tensiones a lo largo del eje vertical; fuerza puntual con zonas excluidas y arco finito.':'Comparison of stress differences along vertical axis; point loads with excluded neighborhoods and finite arc.'}>
     {[0,10,20,30,40,50].map(v=><g key={v}><path d={'M42 '+py(v)+'H362'} stroke="#385267" strokeDasharray="3 4"/><text x="36" y={py(v)+4} textAnchor="end">{v}</text></g>)}
     {[-1,-.5,0,.5,1].map(y=><g key={y}><path d={'M'+px(y)+' 20V132'} stroke="#294456"/><text x={px(y)} y="148" textAnchor="middle">{y}</text></g>)}
     <text x="42" y="12">MPa</text><text x="362" y="12" textAnchor="end">y/R</text>
     <path d={profile(false)} stroke="#90dcef" strokeDasharray="4 3" strokeWidth="1.8" fill="none"/><path d={profile(true)} stroke="#e8c48b" strokeWidth="2" fill="none"/>
    </svg><p className={s.note}>{es?'Cian discontinuo: fuerza puntual. Ámbar: presión repartida. Mismo eje y escala fija 0–50 MPa. El perfil recorre casi todo el interior, no los puntos exactos de borde.':'Dashed cyan: point force. Amber: distributed pressure. Same axis and fixed 0–50 MPa scale. Profile spans almost the full interior, not exact rim endpoints.'}</p></figure>
    <div className={s.probeRead} aria-live="polite"><p className={s.kicker}>{es?'SONDA · MISMA POSICIÓN':'PROBE · SAME POSITION'}</p><strong>x/R {num(probe.x)} · y/R {num(probe.y)}</strong>
     <div><span>{es?'Puntual':'Point'}</span><strong data-contact-point-delta={point?.difference??''}>{point?num(point.difference/1e6,3)+' MPa':es?'Excluida':'Excluded'}</strong><small>{point?(es?'Retardo ':'Retardation ')+num(point.retardanceNm,1)+' nm · T'+mono+' '+num(tr(point)??0,1)+'%':es?'Sonda en zona singular del modelo puntual.':'Probe inside the point singularity mask.'}</small></div>
     <div><span>{es?'Repartida':'Distributed'}</span><strong data-contact-finite-delta={finite?.difference??''}>{finite?num(finite.difference/1e6,3)+' MPa':'—'}</strong><small>{finite?(es?'Retardo ':'Retardation ')+num(finite.retardanceNm,1)+' nm · T'+mono+' '+num(tr(finite)??0,1)+'%':'—'}</small></div>
    </div>
   </div>
  </div>
  <p className={s.note}>{es?'Elasticidad lineal de tensión plana, disco de radio 25 mm y espesor 5 mm. Tracción radial uniforme prescrita sobre dos arcos opuestos; P = 2qRt sen(α) es la resultante vertical de cada arco. No es un cálculo del contacto entre mordazas elásticas, ni de fractura. Solución integrada exacta en el interior; los extremos de arco son discontinuidades de tracción. Óptica y exposición idénticas al modelo puntual: C=20×10⁻¹² Pa⁻¹ ilustrativo, respuesta CIE aproximada, luz blanca de energía igual y recorte sRGB final.':'Linear plane-stress elasticity, disk radius 25 mm, thickness 5 mm. Prescribed uniform radial traction on opposite arcs; P = 2qRt sin(α) is the vertical resultant of each arc. Not elastic-jaw contact mechanics or fracture. Exact integrated interior solution; arc endpoints are traction discontinuities. Same optics and exposure as the point model: illustrative C=20×10⁻¹² Pa⁻¹, approximate CIE response, equal-energy white light and final sRGB clipping.'}</p>
  <noscript><style>{'#photoelastic-contact-lab [data-contact-js]{display:none!important}'}</style><p className={s.note}>{es?'Referencias calculadas estáticas a 650 N; JavaScript habilita la comparación interactiva.':'Computed static 650 N references; JavaScript enables the interactive comparison.'}</p></noscript>
 </section>;
}
