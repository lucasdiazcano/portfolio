'use client';
import type { ReactNode } from 'react';

import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {FILM_INDEX,integratedRGB,linearToSrgb,lookupFilmInto,makeFilmLut,reflectedPeak,spectrum,surfaceSample,type FilmPolarization} from './thinFilm';
import type {CaseLocale} from './caseRegistry';
import s from './ThinFilmLab.module.css';
import {FilmFootprintLab} from './FilmFootprintLab';
import {PhotoelasticDiskLab} from './PhotoelasticDiskLab';
const W=640,H=470,CX=320,CY=230,R=204;
const cachedLuts:Partial<Record<FilmPolarization,Float32Array>>={};
const rgbCss=(rgb:number[],exposure=1)=>'rgb('+rgb.map(c=>Math.round(255*linearToSrgb(c*exposure))).join(',')+')';
type Geometry={base:Uint8ClampedArray;backlitBase:Uint8ClampedArray;pixels:Uint32Array;values:Float32Array};
let geometry:Geometry|undefined;
const softbox=(dx:number,dy:number,dz:number,ax:number,ay:number,az:number,halfW:number,halfH:number)=>{
 // A rectangular light reflected in the sphere's normal direction.
 const len=Math.hypot(ax,ay,az),ux=ax/len,uy=ay/len,uz=az/len;
 const rightLen=Math.hypot(ux,uz),rx=uz/rightLen,rz=-ux/rightLen;
 const vx=uy*rz,vy=uz*rx-ux*rz,vz=-uy*rx;
 const front=dx*ux+dy*uy+dz*uz;if(front<=0)return 0;
 const q=Math.max(Math.abs((dx*rx+dz*rz)/front)/halfW,Math.abs((dx*vx+dy*vy+dz*vz)/front)/halfH);
 const taper=Math.max(0,Math.min(1,(1.12-q)/.23));return taper*taper*(3-2*taper);
};
function buildGeometry():Geometry{
 const base=new Uint8ClampedArray(W*H*4),backlitBase=new Uint8ClampedArray(W*H*4),pixels:number[]=[],values:number[]=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const sx=(x+.5-CX)/R,sy=(CY-y-.5)/R,r=Math.hypot(sx,sy),i=(y*W+x)*4;
  const vignette=Math.max(0,1-Math.hypot((x-W*.5)/(W*.7),(y-H*.42)/(H*.9)));
  let cr=.0025+.002*vignette,cg=.0045+.004*vignette,cb=.009+.008*vignette;
  // Calibrated achromatic target has deliberately varying radiance. The local
  // parallel interfaces transmit along the incident direction (no rear wall).
  const gx=Math.abs(((x+18)%54)-27),gy=Math.abs(y-CY);
  const target=.025+.15*Math.exp(-.5*(gx/3.5)**2)+.10*Math.exp(-.5*(gy/2)**2)+.005*vignette;
  const bg=255*linearToSrgb(1-Math.exp(-target*2));
  backlitBase[i]=backlitBase[i+1]=backlitBase[i+2]=Math.round(bg);backlitBase[i+3]=255;
  if(r<1.005){
   const {z,thickness:d}=surfaceSample(sx,sy,400,100);
   const dx=2*sx*z,dy=2*sy*z,dz=2*z*z-1;
   const light=.73+1.55*softbox(dx,dy,dz,-.63,.63,.454,.27,.58)+.82*softbox(dx,dy,dz,.76,.37,.535,.13,.42)+.32*softbox(dx,dy,dz,.05,-.9,.433,.48,.13);
   const blend=Math.max(0,Math.min(1,(1-r)*R+.5));
   if(blend>0){
    cr*=1-blend;cg*=1-blend;cb*=1-blend;
    pixels.push(i);values.push(z,(d-400)/100,blend*2*light,cr,cg,cb,target*2,blend);
   }
  }
  base[i]=Math.round(255*linearToSrgb(cr));base[i+1]=Math.round(255*linearToSrgb(cg));base[i+2]=Math.round(255*linearToSrgb(cb));base[i+3]=255;
 }
 return {base,backlitBase,pixels:Uint32Array.from(pixels),values:Float32Array.from(values)};
}
function paint(canvas:HTMLCanvasElement,lut:Float32Array,thickness:number,gradient:number,backlit:boolean){
 const ctx=canvas.getContext('2d');if(!ctx)return;
 geometry??=buildGeometry();
 const img=ctx.createImageData(W,H),pix=img.data,{base,backlitBase,pixels,values}=geometry;
 pix.set(backlit?backlitBase:base);
 const rgb:[number,number,number]=[0,0,0];
 for(let k=0;k<pixels.length;k++){
  const i=pixels[k],j=k*8;
  const d=Math.max(0,Math.min(1200,thickness+gradient*values[j+1]));
  lookupFilmInto(lut,d,values[j],rgb);
  for(let c=0;c<3;c++){
   const reflected=rgb[c]*values[j+2];
   // R + T = 1 in this nonabsorbing planar film, integrated against the
   // same incident white spectrum. Clamp only display RGB after mixing.
   const transmitted=backlit?values[j+6]*(1-rgb[c]*values[j+7]):0;
   pix[i+c]=Math.round(255*linearToSrgb((backlit?0:values[j+3+c])+1-Math.exp(-Math.max(0,reflected+transmitted))));
  }
 }
 ctx.putImageData(img,0,0);
}
export function ThinFilmLab({locale,afterFilm}:{locale:CaseLocale;afterFilm?:ReactNode}){
 const es=locale==='es',id=useId(),canvas=useRef<HTMLCanvasElement>(null),region=useRef<HTMLElement>(null);
 const [thickness,setThickness]=useState(355),[gradient,setGradient]=useState(245),[probe,setProbe]=useState({x:-.31,y:.28}),[visible,setVisible]=useState(false),[backlit,setBacklit]=useState(false),[polarization,setPolarization]=useState<FilmPolarization>('mean');
 const sample=surfaceSample(probe.x,probe.y,thickness,gradient);
 const data=useMemo(()=>spectrum(sample.thickness,sample.cosI),[sample.thickness,sample.cosI]);
 const mean=data.reduce((a,b)=>a+b[polarization],0)/data.length;
 const peak=reflectedPeak(data.map(entry=>({...entry,mean:entry[polarization]})));
 const scale=Math.min(1,Math.max(.1,Math.ceil(10*Math.max(...data.flatMap(x=>[x.s,x.p])))/10));
 const rgb=integratedRGB(sample.thickness,sample.cosI,polarization);
 useEffect(()=>{
  const el=region.current;if(!el)return;
  if(typeof IntersectionObserver==='undefined'){const f=requestAnimationFrame(()=>setVisible(true));return()=>cancelAnimationFrame(f);}
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect();}},{rootMargin:'240px'});
  observer.observe(el);return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!visible||!canvas.current)return;
  const frame=requestAnimationFrame(()=>{
   const start=performance.now();
   const lut=cachedLuts[polarization]??=makeFilmLut(polarization);
   if(!canvas.current)return;
   paint(canvas.current,lut,thickness,gradient,backlit);
   canvas.current.dataset.renderMs=(performance.now()-start).toFixed(2);
   canvas.current.dataset.filmReady='true';
   canvas.current.dataset.filmPolarization=polarization;
  });
  return()=>cancelAnimationFrame(frame);
 },[visible,thickness,gradient,backlit,polarization]);
 function point(x:number,y:number){
  const r=Math.hypot(x,y);if(r>.985){x*=.985/r;y*=.985/r;}setProbe({x,y});
 }
 const curve=(key:'mean'|'s'|'p')=>data.map((v,i)=>`${i===0?'M':'L'}${(45+i*4.03).toFixed(2)},${(160-136*v[key]/scale).toFixed(2)}`).join(' ');
 return <><section ref={region} id="thin-film-lab" tabIndex={-1} data-case-stop className={s.lab} aria-labelledby={id+'title'} data-thin-film data-thickness={thickness} data-gradient={gradient} data-film-backlit={backlit} data-polarization={polarization}>
  <header className={s.header}><div><p className={s.kicker}>MATTER / 03 · {es?'INTERFERENCIA ÓPTICA':'OPTICAL INTERFERENCE'}</p><h2 id={id+'title'}>{es?'El color nace en una película.':'Colour born inside a film.'}</h2><p>{es?'Dos reflejos de una película de agua interfieren. Cambiá su espesor, tocá la esfera y medí qué longitudes de onda sobreviven.':'Two reflections in a water film interfere. Change the thickness, touch the sphere and measure which wavelengths survive.'}</p></div><div className={s.badge}><span>380–780 nm</span><strong>{es?'Óptica ondulatoria':'Wave optics'}</strong><small>n = {FILM_INDEX.toFixed(3)} · 81 {es?'muestras espectrales':'spectral samples'}</small></div></header>
  <div className={s.grid}>
   <div className={s.stage}><div className={s.label}><span>01 / {es?'MEMBRANA CURVA':'CURVED MEMBRANE'}</span><span>{backlit?(es?'TRANSMISIÓN + REFLEXIÓN':'TRANSMISSION + REFLECTION'):(es?'REFLEXIÓN DE LUZ BLANCA':'WHITE-LIGHT REFLECTION')}</span></div>
    <div className={s.specimen}>
     <canvas ref={canvas} width={W} height={H} aria-label={es?'Película curva calculada por interferencia espectral; tocá para seleccionar un punto.':'Curved film calculated using spectral interference; tap to select a sample.'} onPointerDown={e=>{const b=e.currentTarget.getBoundingClientRect();point(((e.clientX-b.left)/b.width*W-CX)/R,(CY-(e.clientY-b.top)/b.height*H)/R);}}/>
     <svg className={s.probe} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><circle cx={CX+probe.x*R} cy={CY-probe.y*R} r="9" fill="none" stroke="#fff" strokeWidth="1.5"/><circle cx={CX+probe.x*R} cy={CY-probe.y*R} r="2.5" fill="#fff"/></svg>
    </div>
    <noscript><p className={s.note}>{es?'Vista de referencia a 355 nm; activá JavaScript para medir otros espesores.':'Reference view at 355 nm; enable JavaScript to measure other thicknesses.'}</p></noscript>
    <div className={s.presets} aria-label={es?'Puntos de muestreo':'Sample positions'}><button type="button" onClick={()=>point(0,.78)}>{es?'Arriba':'Top'}</button><button type="button" onClick={()=>point(0,0)}>{es?'Centro':'Centre'}</button><button type="button" onClick={()=>point(.94,0)}>{es?'Borde':'Rim'}</button><button type="button" onClick={()=>point(0,-.78)}>{es?'Abajo':'Bottom'}</button><button type="button" onClick={()=>point(FILM_INDEX/Math.sqrt(1+FILM_INDEX**2),0)}>{es?'Brewster':'Brewster'}</button><button type="button" aria-pressed={backlit} onClick={()=>setBacklit(x=>!x)}>{es?'Contraluz':'Backlight'} {backlit?'✓':'↗'}</button></div>
  <div className={s.polarization} role="group" aria-label={es?'Polarización incidente':'Incident polarization'}>
    <span>{es?'POLARIZACIÓN LOCAL':'LOCAL POLARIZATION'}</span>
    {(['mean','s','p'] as const).map(mode=><button key={mode} type="button" aria-pressed={polarization===mode} onClick={()=>setPolarization(mode)}>{mode==='mean'?(es?'Sin polarizar':'Unpolarized'):mode.toUpperCase()}</button>)}
    <p>{es?'S y P se definen respecto del plano de incidencia local. Tocá Brewster para comprobar cómo se anula la reflexión P (53,1°). No representa un polarizador plano único.':'S and P refer to the local plane of incidence. Select Brewster to see P reflection vanish (53.1°). This is not one fixed linear polarizer.'}</p>
   </div><div className={s.controls}>
    <label htmlFor={id+'t'}>{es?'Espesor base':'Base thickness'} <output>{thickness} nm</output><input id={id+'t'} aria-label={es?'Espesor base':'Base thickness'} type="range" min="0" max="840" step="5" value={thickness} onChange={e=>setThickness(+e.target.value)}/></label>
    <label htmlFor={id+'g'}>{es?'Variación vertical':'Vertical variation'} <output>±{gradient} nm</output><input id={id+'g'} aria-label={es?'Variación vertical':'Vertical variation'} type="range" min="0" max="360" step="5" value={gradient} onChange={e=>setGradient(+e.target.value)}/></label>
    <div className={s.actions}><button type="button" onClick={()=>{setThickness(0);setGradient(0);point(0,0)}}>{es?'Película de 0 nm':'Zero-thickness film'}</button><button type="button" onClick={()=>{setThickness(355);setGradient(245);setBacklit(false);setPolarization('mean');point(-.31,.28)}}>{es?'Restaurar':'Reset'}</button></div>
  </div>
   </div>
   <aside className={s.spectrum}><div className={s.label}><span>02 / {es?'ESPECTRO REFLEJADO':'REFLECTED SPECTRUM'}</span><span className={s.swatch} style={{background:rgbCss(rgb.map(c=>1-Math.exp(-Math.max(0,c)*2.0)),1)}} aria-hidden="true"/></div>
    <svg viewBox="0 0 390 198" role="img" aria-label={es?'Reflectancia física en función de la longitud de onda':'Physical reflectance versus wavelength'}>
     <defs><linearGradient id={id+'spectral'}><stop offset="0%" stopColor="#7357db"/><stop offset="20%" stopColor="#417af6"/><stop offset="40%" stopColor="#4bcba7"/><stop offset="60%" stopColor="#e2d65c"/><stop offset="80%" stopColor="#e28752"/><stop offset="100%" stopColor="#db5058"/></linearGradient></defs>
     {[0,.25,.5,.75,1].map(y=><g key={y}><path d={`M45,${160-y*136}H367.4`} stroke="#304657" strokeDasharray="3 5"/><text x="37" y={164-y*136} textAnchor="end">{Math.round(y*scale*100)}%</text></g>)}
     <path d={curve('s')} stroke="#80cce6" opacity={polarization==='s'?1:.55} fill="none" strokeWidth="1.2" strokeDasharray="3 4"/><path d={curve('p')} stroke="#e6a86f" opacity={polarization==='p'?1:.75} fill="none" strokeWidth="1.2" strokeDasharray="5 3"/>
     <path d={curve(polarization)} stroke="#f1f7fe" fill="none" strokeWidth="2.6"/>{peak&&<circle cx={45+(peak.nm-380)/5*4.03} cy={160-136*peak.mean/scale} r="3.4" fill="#e8c48b"/>}
     <rect x="45" y="165" width="322.4" height="7" fill={`url(#${id+'spectral'})`} rx="2"/>
     {[380,480,580,680,780].map(n=><text key={n} x={45+(n-380)/5*4.03} y="190" textAnchor="middle">{n}{n===780?'nm':''}</text>)}
    </svg>
    <div className={s.legend}><span><i/>{polarization==='mean'?(es?'Promedio':'Mean'):(es?'Seleccionada: ':'Selected: ')+polarization.toUpperCase()}</span><span><i/>{es?'Polarización S':'S polarization'}</span><span><i/>{es?'Polarización P':'P polarization'}</span></div>
    <dl className={s.readout} aria-live="polite"><div><dt>{es?'Espesor local':'Local thickness'}</dt><dd data-film-local>{sample.thickness.toFixed(1)} nm</dd></div><div><dt>{es?'Ángulo de incidencia':'Incidence angle'}</dt><dd>{sample.angle.toFixed(1)}°</dd></div><div><dt>{es?'Reflectancia media espectral':'Mean spectral reflectance'} ({polarization==='mean'?'(S+P)/2':polarization.toUpperCase()})</dt><dd>{(100*mean).toFixed(2)}%</dd></div><div><dt>{es?'Pico de reflexión':'Reflection peak'}</dt><dd data-film-peak>{peak?peak.nm+" nm":"—"}</dd></div><div><dt>{es?'Transmisión media':'Mean transmittance'}</dt><dd>{(100*(1-mean)).toFixed(2)}%</dd></div></dl>
    <div className={s.cross} aria-label={es?'La luz se refleja en las dos interfaces':'Light reflects at the two interfaces'}><svg viewBox="0 0 320 104" role="img" aria-hidden="true"><defs><linearGradient id={id+'film'}><stop stopColor="#123044"/><stop offset=".5" stopColor="#6bacce"/><stop offset="1" stopColor="#123044"/></linearGradient></defs><rect x="8" y="42" width="304" height="24" fill={`url(#${id+'film'})`} opacity=".5"/><path d="M8 42H312M8 66H312" stroke="#87dbff"/><path d="M55 5L120 42L185 5" fill="none" stroke="#e8c48b" strokeWidth="2"/><path d="M120 42L154 66L188 42L253 5" fill="none" stroke="#b7dfff" strokeWidth="2"/><path d="M72 42V66M68 42H76M68 66H76" stroke="#f1f7fe"/><text x="16" y="60">d</text><text x="8" y="93">{es?'Aire / película / aire':'Air / film / air'}</text></svg><p>{es?'Los dos caminos acumulan una fase distinta antes de recombinarse.':'The two paths accumulate a different phase before recombining.'}</p></div>
   </aside>
  </div>
  <FilmFootprintLab locale={locale}/>
  <p className={s.note}>{es?'Modelo de una película sin absorción, con aire a ambos lados. Reflexión de Airy para ambas polarizaciones; espesor prescrito, no simulado. Reflexión frontal y transmisión de lámina localmente plana sobre una diana opcional, con exposición de estudio y conversión RGB aproximada; no se modela la pared posterior ni refracción del fondo.':'Lossless film with air on both sides. Airy reflection for both polarizations; prescribed, not simulated thickness. Front reflection and locally parallel-film transmission over an optional target, using studio exposure and approximate RGB conversion; no rear wall or background refraction.'} <a href="https://openstax.org/books/university-physics-volume-3/pages/3-4-interference-in-thin-films" target="_blank" rel="noreferrer">{es?'Fundamento físico':'Physical basis'} ↗</a></p>
 <a className={s.note} href="#film-leveling-lab">{es?'Ver interferencia durante la nivelación de una película líquida ↓':'See interference during liquid-film leveling ↓'}</a>
 </section>{afterFilm}<PhotoelasticDiskLab locale={locale}/></>
}
