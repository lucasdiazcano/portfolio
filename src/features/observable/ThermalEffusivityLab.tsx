'use client';
import {useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {contact,contactMaterials,temperature,initialSkin,initialObject,skin,type ContactMaterial} from './thermalEffusivity';
import s from './ThermalEffusivityLab.module.css';
import {finiteContact,conductanceFromLog} from './thermalContactResistance';
import {FiniteThermalCard,FiniteThermalCurves} from './FiniteThermalContact';

const names={wood:{en:'Wood',es:'Madera'},copper:{en:'Copper',es:'Cobre'}} as const;
function color(value:number){
 const t=Math.max(0,Math.min(1,(value-initialObject)/(initialSkin-initialObject)));
 // Perceptually separated cool / warm endpoints. Same mapping in both cards.
 return `rgb(${Math.round(24+213*t)},${Math.round(83+76*t)},${Math.round(171-87*t)})`;
}
function Card({id,time,locale}:{id:ContactMaterial;time:number;locale:CaseLocale}){
 const es=locale==='es',m=contactMaterials[id],q=contact(m,time),n=96,depth=.025;
 const sample=(i:number)=>temperature(Math.abs(i/n-1)*depth,time,i<=n?skin:m,i<=n?initialSkin:initialObject,q.temperature);
 const graph=(i:number)=>temperature(.002*i/n,time,skin,initialSkin,q.temperature);
 const line=Array.from({length:n+1},(_,i)=>`${24+272*i/n},${188-62*(graph(i)-22)/10}`).join(' ');
 const grad=`effusivity-${id}`;
 return <article className={s.card} data-effusivity-material={id} data-contact-c={q.temperature} data-energy-j-m2={q.energy}>
   <div className={s.cardHead}><h3>{names[id][locale]}</h3><span>22 °C</span></div>
   <svg viewBox="0 0 320 234" role="img" aria-label={es?`Sección de temperatura y perfil térmico de piel. Interfaz ${q.temperature.toFixed(2)} grados Celsius.`:`Temperature section and skin profile. Interface ${q.temperature.toFixed(2)} degrees Celsius.`}>
    <defs><linearGradient id={grad} x1="0%" x2="100%" y1="0%" y2="0%">{Array.from({length:2*n+1},(_,i)=><stop key={i} offset={i/(2*n)} stopColor={color(sample(i))}/>)}</linearGradient><linearGradient id={grad+'metal'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={id==='wood'?'#ab8566':'#f7c3a1'}/><stop offset="1" stopColor={id==='wood'?'#61422f':'#7c3b22'}/></linearGradient></defs>
    <text x="85" y="12" textAnchor="middle">{es?'Piel · 32 °C':'Skin · 32 °C'}</text><text x="235" y="12" textAnchor="middle">{es?'Objeto · 22 °C':'Object · 22 °C'}</text>
    <path d="M12 38L35 23H171L160 38Z" fill="#b98f7e" stroke="#d4aa91" strokeWidth=".5"/>
    <path d="M160 38L171 23H289L308 38Z" fill={`url(#${grad}metal)`} stroke="#c2a28c" strokeWidth=".5"/>
    <rect x="12" y="38" width="296" height="49" fill={`url(#${grad})`} stroke="#93afc7" strokeWidth=".5"/>
    <path d="M160 34V91" stroke="#f5f8fc" strokeDasharray="2 2"/>
    <text x="12" y="101">−25 mm</text><text x="160" y="101" textAnchor="middle">0</text><text x="308" y="101" textAnchor="end">+25 mm</text>
    <path d="M24 122V189H296" stroke="#506e8a" fill="none"/>
    <path d="M24 157H296" stroke="#344d66" strokeDasharray="3 4"/>
    <text x="12" y="123">32°</text><text x="12" y="188">22°</text>
    <polyline points={line} stroke="#e8c48b" fill="none" strokeWidth="2.2" vectorEffect="non-scaling-stroke"/>
    <circle cx="24" cy={188-62*(q.temperature-22)/10} r="3.2" fill="#e8c48b"/>
    <text x="24" y="202">0</text><text x="296" y="202" textAnchor="end">2 mm</text>
    <text x="160" y="219" textAnchor="middle">{es?'Perfil de temperatura en la piel · ampliado':'Skin temperature profile · enlarged'}</text>
   </svg>
   <dl><div><dt>{es?'Interfaz ideal':'Ideal interface'}</dt><dd>{q.temperature.toFixed(2)} °C</dd></div><div><dt>{es?'Flujo instantáneo':'Instantaneous flux'}</dt><dd>{(q.flux/1000).toFixed(2)} kW/m²</dd></div><div><dt>{es?'Calor transferido':'Heat transferred'}</dt><dd>{(q.energy/1000).toFixed(2)} kJ/m²</dd></div><div><dt>{es?'Efusividad':'Effusivity'}</dt><dd>{Math.round(q.effusivity)} <small>J m⁻² K⁻¹ s⁻½</small></dd></div></dl>
  </article>;
}
export function ThermalEffusivityLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',[time,setTime]=useState(1),[finite,setFinite]=useState(false),[logH,setLogH]=useState(3),wood=contact(contactMaterials.wood,time),metal=contact(contactMaterials.copper,time);
 const h=conductanceFromLog(logH),finiteWood=finite?finiteContact(contactMaterials.wood,time,h):null,finiteMetal=finite?finiteContact(contactMaterials.copper,time,h):null;
 const ratio=(finiteMetal&&finiteWood?finiteMetal.energy/finiteWood.energy:metal.energy/wood.energy);
 return <section className={s.lab} id="thermal-effusivity-lab" data-effusivity-mode={finite?'finite':'ideal'} aria-labelledby="thermal-effusivity-title" tabIndex={-1} data-case-stop>
  <header><p className={s.kicker}>ME / {es?'CONTACTO TÉRMICO':'THERMAL CONTACT'}</p><h2 id="thermal-effusivity-title">{es?'La madera y el cobre están a 22 °C.':'Wood and copper are both at 22 °C.'}</h2>
  <p>{es?'¿Por qué el cobre parece más frío? Al tocarlo, la piel pierde calor más rápido. La efusividad determina cuánto calor fluye durante el contacto inicial.':'Why does copper feel colder? Skin loses heat faster when touching it. Thermal effusivity governs heat flow during early contact.'}</p></header>
  <noscript><style>{'#thermal-effusivity-lab [data-effusivity-interactive]{display:none!important}'}</style><p>{es?'Comparación estática a un segundo.':'Static comparison at one second.'}</p></noscript>
  <div className={s.modeControls} data-effusivity-interactive role="group" aria-label={es?'Modelo de contacto':'Contact model'}><button type="button" data-contact-mode="ideal" aria-pressed={!finite} onClick={()=>setFinite(false)}>{es?'Contacto ideal':'Perfect contact'}</button><button type="button" data-contact-mode="finite" aria-pressed={finite} onClick={()=>setFinite(true)}>{es?'Resistencia de contacto':'Contact resistance'}</button></div>
  <label className={s.control} data-effusivity-interactive>{es?'Tiempo desde el contacto':'Time since contact'} <output>{time.toFixed(2)} s</output><input aria-label={es?'Tiempo desde el contacto en segundos':'Time since contact in seconds'} type="range" min=".1" max="2" step=".1" value={time} onChange={v=>setTime(Number(v.target.value))}/></label>
  {finite&&<><label className={s.control} data-effusivity-interactive>{es?'Conductancia de contacto h':'Contact conductance h'} <output>{Math.round(h).toLocaleString(locale)} W/(m² K)</output><input data-contact-conductance aria-label={es?'Conductancia de contacto':'Contact conductance'} aria-valuetext={Math.round(h)+' W/(m² K)'} type="range" min="2" max="4" step=".05" value={logH} onChange={e=>setLogH(Number(e.target.value))}/></label><p className={s.finiteNote}>{es?'El mismo valor de h en las dos comparaciones. Una conductancia menor ofrece más resistencia al paso del calor; no hay una separación física dibujada. La flecha indica dirección, no magnitud. Valores ilustrativos, no una calibración de presión o piel humana.':'The same h in both comparisons. Lower conductance means more resistance to heat flow; no physical gap is drawn. The arrow indicates direction, not magnitude. Illustrative values, not a calibration of pressure or human skin.'}</p></>}
  <div className={s.grid}>{finiteWood&&finiteMetal?<><FiniteThermalCard id="wood" q={finiteWood} locale={locale}/><FiniteThermalCard id="copper" q={finiteMetal} locale={locale}/></>:(['wood','copper'] as const).map(id=><Card key={id} id={id} time={time} locale={locale}/>)}</div>
  <div className={s.scale}><span>22 °C</span><i/><span>32 °C</span></div>
  <div className={s.outcome}><strong>{ratio.toFixed(2)}×</strong><span>{es?'más calor transferido al cobre, a igual temperatura inicial.':'more heat transferred to copper at the same initial temperature.'}</span></div>
  {finite&&<FiniteThermalCurves time={time} h={h} locale={locale}/>}
  <details className={s.method}><summary>{es?'Modelo y límites':'Model and limitations'}</summary>
  <p>{es?'Dos sólidos semiinfinitos homogéneos y propiedades constantes. El modo ideal supone interfaz perfecta; el modo finito impone una conductancia constante sin capacidad térmica en la interfaz. No representa perfusión, humedad ni receptores. Se limita a los primeros dos segundos; las secciones son falso color, no fotografías térmicas.':'Two homogeneous semi-infinite solids with constant properties. The ideal mode assumes perfect contact; the finite mode imposes a constant conductance with no interface heat capacity. Does not represent perfusion, moisture or receptors. Limited to the first two seconds; sections are false color, not thermographs.'}</p>
  <p>{es?'Contacto con resistencia:':'Contact with resistance:'} q = h ΔT erfcx(β√t), β = h(1/e₁ + 1/e₂), ΔT<sub>interfaz</sub> = q/h. {es?'Las temperaturas a cada lado se calculan por separado; las curvas comparan ambos materiales en escalas fijas. El rango de h va de 100 a 10.000 W/(m² K); el extremo superior ilustra el límite ideal, no una medición humana.':'Temperatures on each side are computed separately; curves compare both materials on fixed scales. The h range is 100 to 10,000 W/(m² K); the upper end illustrates the perfect-contact limit, not a human measurement.'} <a href="https://doi.org/10.1080/23328940.2018.1551706" target="_blank" rel="noopener noreferrer">Rykaczewski (2019) ↗</a></p>
  <p>e = √(kρcₚ) · T* = (e₁T₁ + e₂T₂)/(e₁ + e₂) · Q/A = 2 ΔT (e₁e₂/(e₁+e₂))√(t/π)</p>
  <p>{es?'Las mediciones humanas mostraron cambios de temperatura menores que los predichos por el modelo ideal.':'Human measurements showed smaller temperature changes than predicted by perfect contact.'} <a href="https://doi.org/10.3758/BF03193662" target="_blank" rel="noopener noreferrer">Ho &amp; Jones (2006) ↗</a> · <a href="https://doi.org/10.3758/APP.71.1.156" target="_blank" rel="noopener noreferrer">{es?'Propiedades de materiales':'Material properties'} ↗</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5902225/" target="_blank" rel="noopener noreferrer">{es?'Modelo de piel':'Skin model'} ↗</a></p>
  </details>
 </section>;
}
