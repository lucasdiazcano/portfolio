'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {useLocale} from 'next-intl';
import {DEFAULT_DISPLAY,PHOSPHORS,MIN_BRIGHTNESS,MAX_BRIGHTNESS,type DisplaySettings,type Phosphor} from '../display/phosphor';
export default function DisplayControl({settings,onChange}:{settings:DisplaySettings;onChange:(settings:DisplaySettings)=>void}){
 const es=useLocale()==='es',id=useId(),[open,setOpen]=useState(false),root=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!open)return;
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false)};
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);button.current?.focus();}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape,true);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape,true);};
 },[open]);
 const names:Record<Phosphor,string>=es?{green:'Verde',amber:'Ámbar',ice:'Azul glaciar',white:'Blanco'}:{green:'Green',amber:'Amber',ice:'Ice blue',white:'White'};
 return <div ref={root} data-pipboy-display-control>
  <button ref={button} type="button" aria-expanded={open} aria-controls={id} aria-label={es?'Ajustes de pantalla':'Display settings'} onClick={()=>setOpen(v=>!v)} className="min-h-11 rounded border border-green-500/50 bg-black/70 px-3 py-2 font-mono text-xs text-green-200 hover:bg-green-900/70 focus-visible:outline-2 focus-visible:outline-green-300">
    CRT <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{background:PHOSPHORS[settings.phosphor]}}/>
  </button>
  {open&&<section id={id} aria-label={es?'Ajustes del fósforo CRT':'CRT phosphor settings'} className="absolute left-2 top-full z-30 w-[min(18rem,calc(100vw-1rem))] rounded border border-green-500/60 bg-[#071510] p-3 font-mono text-xs text-green-100 shadow-2xl">
   <label htmlFor={id+'-phosphor'} className="block mb-1">{es?'COLOR DEL FÓSFORO':'PHOSPHOR COLOR'}</label>
   <select id={id+'-phosphor'} value={settings.phosphor} onChange={e=>onChange({...settings,phosphor:e.target.value as Phosphor})} className="min-h-11 w-full rounded border border-green-600/60 bg-black px-2 text-green-100">
     {Object.entries(names).map(([key,name])=><option key={key} value={key}>{name}</option>)}
   </select>
   <label htmlFor={id+'-brightness'} className="mt-3 flex justify-between">{es?'BRILLO':'BRIGHTNESS'} <output>{Math.round(settings.brightness*100)}%</output></label>
   <input id={id+'-brightness'} type="range" min={MIN_BRIGHTNESS} max={MAX_BRIGHTNESS} step={.05} value={settings.brightness} onChange={e=>onChange({...settings,brightness:+e.target.value})} className="min-h-8 w-full accent-green-400"/>
   <button type="button" onClick={()=>onChange(DEFAULT_DISPLAY)} className="mt-2 min-h-11 w-full rounded border border-green-600/60 bg-black text-green-100">{es?'RESTABLECER':'RESET'}</button>
  </section>}
 </div>;
}
