'use client';
import {useEffect,useRef,useState} from 'react';
import {diskStress,orientationFactor,transmission,whiteTransmission,makePhotoelasticLut,lookupPhotoelasticLut,displayPhotoelastic,type Polariscope,type SpectralMode} from './photoelasticDisk';
import {srgbCode} from './sceneLinearLightMix';
import type {CaseLocale} from './caseRegistry';
import s from './PhotoelasticDiskLab.module.css';
const S=440,C=220,R=181;
let geometry:{delta:Float32Array;angle:Float32Array;mask:Uint8Array}|undefined,lut:Float32Array|undefined;
function diskGeometry(){
 const delta=new Float32Array(S*S),angle=new Float32Array(S*S),mask=new Uint8Array(S*S);
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){
 const x=(i+.5-C)/R,y=(C-j-.5)/R,k=j*S+i;
 if(x*x+y*y>1)continue;
 const sample=diskStress(x,y,1);if(!sample){mask[k]=2;continue}
 mask[k]=1;delta[k]=sample.retardanceNm;angle[k]=sample.angle??0;
 }
 return {delta,angle,mask}
}
function paint(canvas:HTMLCanvasElement,load:number,mode:Polariscope,polarizer:number,spectrum:SpectralMode){
 const c=canvas.getContext('2d');if(!c)return false;
 const g=geometry??=diskGeometry(),img=c.createImageData(S,S),tmp:[number,number,number]=[0,0,0];
 if(spectrum==='white')lut??=makePhotoelasticLut();
 for(let k=0;k<S*S;k++){
  const i=k*4;
  if(g.mask[k]===0){img.data[i]=7;img.data[i+1]=16;img.data[i+2]=26;}
  else if(g.mask[k]===2){const hatch=(Math.floor(k/S)+k%S)%9<3;img.data[i]=hatch?83:38;img.data[i+1]=hatch?77:39;img.data[i+2]=hatch?63:40;}
  else if(load!==0) {
   const d=load*g.delta[k],factor=orientationFactor(g.angle[k],polarizer,mode);
   if(spectrum==='white'){lookupPhotoelasticLut(lut!,d,tmp);img.data[i]=srgbCode(tmp[0]*factor);img.data[i+1]=srgbCode(tmp[1]*factor);img.data[i+2]=srgbCode(tmp[2]*factor)}else{const v=srgbCode(transmission(d,spectrum)*factor);img.data[i]=img.data[i+1]=img.data[i+2]=v}
  }
  img.data[i+3]=255;
 }
 c.putImageData(img,0,0);return true
}
const X=(x:number)=>48+(x+1)*170,Y=(stressMPa:number)=>166-stressMPa*12;
export function PhotoelasticDiskLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',[load,setLoad]=useState(650),[mode,setMode]=useState<Polariscope>('circular'),[polarizer,setPolarizer]=useState(45),[spectral,setSpectral]=useState<SpectralMode>('white'),[probe,setProbe]=useState({x:0,y:0}),[visible,setVisible]=useState(false),[ready,setReady]=useState(false),[excluded,setExcluded]=useState(false);
 const section=useRef<HTMLElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const point=diskStress(probe.x,probe.y,load),fmt=(v:number,d=2)=>v.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const factor=orientationFactor(point?.angle??null,polarizer,mode),mono=spectral==='white'?550:spectral,probeT=point?transmission(point.retardanceNm,mono,factor):0;
 const rgb=point?displayPhotoelastic(spectral==='white'?whiteTransmission(point.retardanceNm):[transmission(point.retardanceNm,spectral),transmission(point.retardanceNm,spectral),transmission(point.retardanceNm,spectral)],factor):[0,0,0];
 const curve=Array.from({length:121},(_,i)=>{const x=-1+2*i/120,p=diskStress(x,0,load)!;return `${X(x)},${Y(p.difference/1e6)}`}).join(' ');
 useEffect(()=>{const el=section.current;if(!el)return;const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);io.disconnect()}},{rootMargin:'200px'});io.observe(el);return()=>io.disconnect()},[]);
 useEffect(()=>{if(!visible||!canvas.current)return;const frame=requestAnimationFrame(()=>{if(canvas.current){const start=performance.now();setReady(paint(canvas.current,load,mode,polarizer,spectral));canvas.current.dataset.photoelasticPaintMs=(performance.now()-start).toFixed(2)}});return()=>cancelAnimationFrame(frame)},[visible,load,mode,polarizer,spectral]);
 const sample=(x:number,y:number)=>{if(x*x+y*y>1)return;if(!diskStress(x,y,load)){setExcluded(true);return}setExcluded(false);setProbe({x,y})};
 return <section ref={section} className={s.panel} id="photoelastic-disk-lab" tabIndex={-1} data-case-stop data-photoelastic-load={load} data-photoelastic-mode={mode} data-photoelastic-spectral={spectral} data-photoelastic-angle={polarizer} data-photoelastic-ready={ready} aria-labelledby="photoelastic-title">
 <header><p className={s.kicker}>MATTER / {es?'ÓPTICA DE TENSIONES':'STRESS OPTICS'}</p><h3 id="photoelastic-title">{es?'¿Cómo revela la luz las tensiones?':'How does light reveal stress?'}</h3><p>{es?'Comprimí un disco transparente entre dos fuerzas iguales. La diferencia de tensiones principales crea birrefringencia y cambia qué luz atraviesa dos polarizadores cruzados.':'Compress a transparent disk between two equal forces. The principal stress difference creates birefringence and changes the light transmitted through crossed polarizers.'}</p></header>
 <div className={s.grid}><div><figure className={s.figure}><figcaption>{es?'Disco en polariscopio · transmisión normalizada':'Disk in polariscope · normalized transmission'}</figcaption><div className={s.stage}>
 <canvas role="img" ref={canvas} width={S} height={S} aria-label={es?'Franjas fotoelásticas calculadas. Tocá el disco para medir una posición.':'Computed photoelastic fringes. Tap the disk to sample a point.'} onPointerDown={e=>{const b=e.currentTarget.getBoundingClientRect();sample(((e.clientX-b.left)/b.width*S-C)/R,(C-(e.clientY-b.top)/b.height*S)/R)}}/>
 <svg viewBox={`0 0 ${S} ${S}`} className={s.overlay} aria-hidden="true"><circle cx={C} cy={C} r={R} fill="none" stroke="#71859a" strokeWidth="1"/>
 <g stroke="#e8c48b" strokeWidth="2.6" fill="none"><path d="M220 9V31M213 23L220 31L227 23"/><path d="M220 431V409M213 417L220 409L227 417"/></g><text x="233" y="16" fill="#e8c48b" fontSize="12">P</text><text x="233" y="432" fill="#e8c48b" fontSize="12">P</text>
 <circle cx={C+R*probe.x} cy={C-R*probe.y} r="8" fill="none" stroke="white" strokeWidth="1.3"/>{point?.angle!==null&&point?.angle!==undefined&&<line x1={C+R*probe.x-12*Math.cos(point.angle)} y1={C-R*probe.y+12*Math.sin(point.angle)} x2={C+R*probe.x+12*Math.cos(point.angle)} y2={C-R*probe.y-12*Math.sin(point.angle)} stroke="#fff" strokeWidth="1.2"/>}
 <path d="M24 418H96.4M24 413V423M96.4 413V423" stroke="#c9d8e4"/><text x="24" y="435" fill="#c9d8e4" fontSize="12">10 mm</text>
 </svg>{!ready&&<div className={s.placeholder}>{es?'Visualización calculada al acercarse. Perfil numérico disponible.':'Computed visualization on approach. Numerical profile available.'}</div>}
 </div><p className={s.note}>{es?'Contactos rayados: zonas excluidas del modelo puntual. Marca blanca: punto y eje de la tensión principal máxima.':'Hatched contacts: excluded point-load neighborhoods. White mark: probe and maximum principal stress axis.'}</p>{excluded&&<p className={s.warning} role="status">{es?'Contacto singular excluido. Se conserva la última muestra válida.':'Singular contact excluded. The last valid probe is retained.'}</p>}</figure>
 <div className={s.controls} data-photoelastic-controls><div><label htmlFor="photo-load">{es?'Fuerza por contacto':'Force per contact'} <strong>{load} N</strong></label><input id="photo-load" type="range" min="0" max="1000" step="5" value={load} onChange={e=>setLoad(Number(e.target.value))} aria-valuetext={`${load} N`}/></div>
 <div role="group" aria-label={es?'Tipo de polariscopio':'Polariscope type'}>{(['linear','circular'] as const).map(m=><button type="button" key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m==='linear'?(es?'Lineal cruzado':'Crossed linear'):(es?'Circular oscuro':'Dark-field circular')}</button>)}</div>
 {mode==='linear'&&<div><label htmlFor="photo-angle">{es?'Ángulo del polarizador':'Polarizer angle'} <strong>{polarizer}°</strong></label><input id="photo-angle" type="range" min="0" max="90" step="1" value={polarizer} onChange={e=>setPolarizer(Number(e.target.value))} aria-valuetext={`${polarizer}°`}/></div>}
 <div role="group" aria-label={es?'Iluminación espectral':'Spectral illumination'}>{(['white',450,550,650] as const).map(m=><button key={m} type="button" aria-pressed={spectral===m} onClick={()=>setSpectral(m)}>{m==='white'?(es?'Luz blanca':'White light'):`${m} nm`}</button>)}</div>
 <div role="group" aria-label={es?'Punto de medida':'Probe position'}><button type="button" onClick={()=>sample(0,0)}>{es?'Centro':'Centre'}</button><button type="button" onClick={()=>sample(.45,.35)}>{es?'Diagonal':'Diagonal'}</button><button type="button" onClick={()=>sample(0,.72)}>{es?'Eje vertical':'Vertical axis'}</button><button type="button" onClick={()=>sample(.82,0)}>{es?'Borde cercano':'Near rim'}</button></div></div></div>
 <aside className={s.aside}><figure className={s.figure}><figcaption>{es?'Diferencia de tensiones · diámetro horizontal y = 0':'Stress difference · horizontal diameter y = 0'}</figcaption><svg viewBox="0 0 420 207" className={s.chart} role="img" aria-label={es?'Diferencia de tensiones en megapascales a través del diámetro horizontal.':'Stress difference in megapascals across the horizontal diameter.'}>
 {[0,3,6,9,12].map(v=><g key={v}><path d={`M48 ${Y(v)}H388`} stroke="#354c61"/><text x="39" y={Y(v)+4} textAnchor="end">{v}</text></g>)}{[-1,-.5,0,.5,1].map(v=><g key={v}><path d={`M${X(v)} 22V166`} stroke="#2b4257"/><text x={X(v)} y="184" textAnchor="middle">{v}</text></g>)}<text x="48" y="14">MPa</text><text x="388" y="200" textAnchor="end">x/R</text><polyline fill="none" stroke="#87dbff" strokeWidth="2.5" points={curve}/></svg></figure>
 <div className={s.readout} aria-live="polite"><div><small>{es?'Posición normalizada x/R, y/R':'Normalized position x/R, y/R'}</small><strong>{fmt(probe.x)}, {fmt(probe.y)}</strong></div><div><small>{es?'Diferencia de tensiones principales':'Principal stress difference'} · Δσ</small><strong data-photoelastic-stress={point?.difference??0}>{fmt((point?.difference??0)/1e6,3)} MPa</strong></div><div><small>{es?'Dirección principal máxima desde +x':'Maximum principal direction from +x'} </small><strong>{point?.angle===null||point?.angle===undefined?'—':`${fmt(point.angle*180/Math.PI,1)}°`}</strong></div><div><small>{es?'Retardo óptico':'Optical retardation'} · Γ</small><strong data-photoelastic-retardance={point?.retardanceNm??0}>{fmt(point?.retardanceNm??0,1)} nm</strong></div><div><small>{es?'Transmisión monocromática':'Monochromatic transmission'} · {mono} nm</small><strong data-photoelastic-transmission={probeT}>{fmt(100*probeT,1)}%</strong><small>{spectral==='white'?(es?'Color de luz blanca mostrado':'Displayed white-light color'):(es?'Intensidad gris mostrada':'Displayed grayscale intensity')}</small><span className={s.swatch} style={{background:`rgb(${rgb.join(',')})`}}/></div></div>
 <p className={s.note}>{mode==='linear'?(es?'El ángulo del polarizador selecciona orientaciones oscuras (isoclinas), además de las franjas de retardo.':'Polarizer angle selects dark orientations (isoclinics), in addition to retardation fringes.'):(es?'El sistema circular ideal (láminas de cuarto de onda acromáticas) elimina el factor de orientación: quedan las franjas de diferencia de tensiones (isocromas).':'The ideal circular setup (achromatic quarter-wave plates) removes the orientation factor, leaving stress-difference fringes (isochromatics).')}</p></aside></div>
 <p className={s.note}>{es?'Modelo elástico lineal 2D de tensión plana, disco de radio 25 mm y espesor 5 mm, cargas diametrales puntuales; se excluye un radio de 3 mm alrededor de cada contacto singular. Coeficiente fotoelástico ilustrativo C = 20 × 10⁻¹² Pa⁻¹, sin calibración de material. Luz blanca de energía uniforme, respuesta CIE aproximada y sRGB fijo con recorte de gama; los modos monocromáticos muestran intensidad en grises. I es relativo a la luz después del primer polarizador. No hay plasticidad, fractura ni contacto de ancho finito.':'Linear elastic 2D plane-stress disk, radius 25 mm and thickness 5 mm, diametral point loads; a 3 mm neighborhood around each singular contact is excluded. Illustrative stress-optic coefficient C = 20 × 10⁻¹² Pa⁻¹, not material calibration. Equal-energy white light, approximate CIE response and fixed sRGB with gamut clipping; monochromatic modes show grayscale intensity. I is relative to light after the first polarizer. No plasticity, fracture or finite-width contact.'} <a href="https://iopscience.iop.org/book/mono/978-0-7503-2472-4/chapter/bk978-0-7503-2472-4ch1">Ramesh · Photoelasticity, Eq. 1.19</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10457776/">{es?'Ley fotoelástica':'Stress-optic law'}</a> · <a href="https://jcgt.org/published/0002/02/01/">Wyman et al. (2013)</a>.</p>
 <noscript><style>{'[data-photoelastic-controls]{display:none!important}'}</style><p className={s.note}>{es?'Vista estática: perfil calculado para 650 N. Activá JavaScript para ver las franjas y variar las cargas.':'Static view: computed profile for 650 N. Enable JavaScript to see the fringes and vary the loads.'}</p></noscript>
 </section>
}
