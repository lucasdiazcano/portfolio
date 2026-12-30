import type {CaseLocale} from './caseRegistry';
import {contactMaterials,skin,type ContactMaterial} from './thermalEffusivity';
import {finiteContact,finiteTemperature,type FiniteContact} from './thermalContactResistance';
import s from './ThermalEffusivityLab.module.css';

const names={wood:{en:'Wood',es:'Madera'},copper:{en:'Copper',es:'Cobre'}} as const;
const n=96,depth=.025,detail=.002;
const left=12,mid=180,right=348;
const color=(v:number)=>{const t=Math.max(0,Math.min(1,(v-22)/10));return `rgb(${Math.round(24+213*t)},${Math.round(83+76*t)},${Math.round(171-87*t)})`};
const fmt=(v:number,d=2)=>v.toFixed(d);
const yTemp=(v:number)=>281-98*(v-22)/10;
export function FiniteThermalCard({id,q,locale}:{id:ContactMaterial;q:FiniteContact;locale:CaseLocale}){
 const es=locale==='es',m=contactMaterials[id],p='finite-'+id;
 const sample=(side:'skin'|'object',d:number)=>finiteTemperature(q,side==='skin'?skin:m,side,d);
 const stops=Array.from({length:n+1},(_,i)=>(i/n)**2);
 const skinLine=Array.from({length:n+1},(_,i)=>{const f=i/n;return `${30+150*f},${yTemp(sample('skin',detail*(1-f)))}`}).join(' ');
 const objectLine=Array.from({length:n+1},(_,i)=>{const f=i/n;return `${180+150*f},${yTemp(sample('object',detail*f))}`}).join(' ');
 const ys=yTemp(q.skinSurface),yo=yTemp(q.objectSurface);
 return <article className={s.card+' '+s.finiteCard} data-effusivity-material={id} data-skin-interface-c={q.skinSurface} data-object-interface-c={q.objectSurface} data-contact-jump-c={q.jump} data-flux-w-m2={q.flux} data-energy-j-m2={q.energy} data-conductance={q.h}>
  <div className={s.cardHead}><h3>{names[id][locale]}</h3><span>22 °C</span></div>
  <div className={s.surfaceReadout} aria-label={es?'Temperaturas a ambos lados del contacto':'Temperatures on both sides of contact'}>
   <div><span>{es?'Piel · superficie':'Skin · surface'}</span><strong>{fmt(q.skinSurface)} °C</strong></div>
   <div><span>{es?'Objeto · superficie':'Object · surface'}</span><strong>{fmt(q.objectSurface)} °C</strong></div>
  </div>
  <svg viewBox="0 0 360 317" role="img" aria-label={es?`Corte térmico. Piel ${fmt(q.skinSurface)} grados, objeto ${fmt(q.objectSurface)} grados. Salto de ${fmt(q.jump)} grados en el contacto. Perfil ampliado de ambos lados.`:`Thermal cutaway. Skin ${fmt(q.skinSurface)} degrees, object ${fmt(q.objectSurface)} degrees. A jump of ${fmt(q.jump)} degrees at contact. Enlarged profile on both sides.`}>
   <defs>
    <linearGradient id={p+'-skin'} x1="0%" x2="100%" y1="0%" y2="0%">{[...stops].reverse().map((f,i)=><stop key={i} offset={1-f} stopColor={color(sample('skin',depth*f))}/>)}</linearGradient>
    <linearGradient id={p+'-object'} x1="0%" x2="100%" y1="0%" y2="0%">{stops.map((f,i)=><stop key={i} offset={f} stopColor={color(sample('object',depth*f))}/>)}</linearGradient>
    <linearGradient id={p+'-skin-zoom'} x1="0%" x2="100%" y1="0%" y2="0%">{[...stops].reverse().map((f,i)=><stop key={i} offset={1-f} stopColor={color(sample('skin',detail*f))}/>)}</linearGradient>
    <linearGradient id={p+'-object-zoom'} x1="0%" x2="100%" y1="0%" y2="0%">{stops.map((f,i)=><stop key={i} offset={f} stopColor={color(sample('object',detail*f))}/>)}</linearGradient>
    <linearGradient id={p+'-skin-top'} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#e1b69b"/><stop offset="1" stopColor="#986e55"/></linearGradient>
    <linearGradient id={p+'-top'} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={id==='wood'?'#ba9a70':'#ffe0b8'}/><stop offset=".55" stopColor={id==='wood'?'#886744':'#c48a62'}/><stop offset="1" stopColor={id==='wood'?'#594029':'#8b4f37'}/></linearGradient>
    <clipPath id={p+'-clip'}><path d="M180 40L188 22H329L348 40Z"/></clipPath>
   </defs>
   <text x="86" y="12" textAnchor="middle">{es?'Piel · interior 32 °C':'Skin · bulk 32 °C'}</text><text x="270" y="12" textAnchor="middle">{es?'Objeto · interior 22 °C':'Object · bulk 22 °C'}</text>
   <path d="M12 40L31 22H188L180 40Z" fill={`url(#${p}-skin-top)`} stroke="#cba68f"/>
   <path d="M180 40L188 22H329L348 40Z" fill={`url(#${p}-top)`} stroke="#c2a28c"/>
   <g clipPath={`url(#${p}-clip)`} opacity={id==='wood'?.47:.30}>{Array.from({length:9},(_,i)=><path key={i} d={id==='wood'?`M175 ${22+i*2} Q220 ${19+i*2} 252 ${24+i*2} T355 ${22+i*2}`:`M175 ${22+i*2} L355 ${22+i*2}`} fill="none" stroke={id==='wood'?'#37271c':'#fff2db'} strokeWidth=".7"/>)}</g>
   <rect x={left} y="40" width={mid-left} height="52" fill={`url(#${p}-skin)`} stroke="#80a0b4" strokeWidth=".5" data-finite-section="skin"/>
   <rect x={mid} y="40" width={right-mid} height="52" fill={`url(#${p}-object)`} stroke="#80a0b4" strokeWidth=".5" data-finite-section="object"/>
   <path d="M180 37V96" stroke="#f5f8fc" strokeDasharray="3 2" strokeWidth="1.2"/>
   <path d="M159 10H201M194 5l7 5-7 5" fill="none" stroke="#f8e2bf" strokeWidth="1.5"/>
   <text x={left} y="107">−25 mm</text><text x={mid} y="107" textAnchor="middle">0</text><text x={right} y="107" textAnchor="end">+25 mm</text>
   <text x="180" y="130" textAnchor="middle" className={s.profileTitle}>{es?'Perfil ampliado · 2 mm por lado':'Enlarged profile · 2 mm per side'}</text>
   <rect x="30" y="139" width="150" height="26" fill={`url(#${p}-skin-zoom)`} stroke="#80a0b4" strokeWidth=".5" data-finite-zoom="skin"/>
   <rect x="180" y="139" width="150" height="26" fill={`url(#${p}-object-zoom)`} stroke="#80a0b4" strokeWidth=".5" data-finite-zoom="object"/>
   <path d="M180 137V167" stroke="#f5f8fc" strokeDasharray="3 2"/>
   <path d="M180 167V181" stroke="#7f99aa" strokeDasharray="3 4"/>
   <rect x="30" y="183" width="150" height="98" fill="#bd936412"/><rect x="180" y="183" width="150" height="98" fill="#74d9ef0b"/>
   {[22,27,32].map(v=><g key={v}><path d={`M30 ${yTemp(v)}H330`} stroke="#3b586f" strokeDasharray={v===27?'3 4':undefined}/><text x="24" y={yTemp(v)+4} textAnchor="end">{v}°</text></g>)}
   <path d="M30 183V281H330" stroke="#698498" fill="none"/>
   <path d="M180 179V285" stroke="#7f99aa" strokeDasharray="3 4"/>
   <polyline data-finite-profile="skin" points={skinLine} stroke="#f2cc93" fill="none" strokeWidth="2.4" vectorEffect="non-scaling-stroke"/>
   <polyline data-finite-profile="object" points={objectLine} stroke="#8ae7ed" fill="none" strokeWidth="2.4" vectorEffect="non-scaling-stroke"/>
   <path data-finite-jump d={`M180 ${ys}V${yo}`} stroke="#fff0cf" strokeDasharray="2 3" strokeWidth="2"/>
   <circle cx="180" cy={ys} r="3" fill="#f2cc93" stroke="#0c1724"/><circle cx="180" cy={yo} r="3" fill="#8ae7ed" stroke="#0c1724"/>
   <text x="30" y="297">−2 mm</text><text x="180" y="297" textAnchor="middle">0</text><text x="330" y="297" textAnchor="end">+2 mm</text>
   <text x="82" y="312" textAnchor="middle" fill="#f2cc93">{es?'Piel':'Skin'}</text><text x="270" y="312" textAnchor="middle" fill="#8ae7ed">{names[id][locale]}</text>
  </svg>
  <dl><div><dt>{es?'Salto en la interfaz':'Interface jump'}</dt><dd>{fmt(q.jump)} K</dd></div><div><dt>{es?'Flujo instantáneo':'Instantaneous flux'}</dt><dd>{fmt(q.flux/1000)} kW/m²</dd></div><div><dt>{es?'Calor transferido':'Heat transferred'}</dt><dd>{fmt(q.energy/1000)} kJ/m²</dd></div><div><dt>{es?'Efusividad':'Effusivity'}</dt><dd>{Math.round(q.effusivity)} <small>J m⁻² K⁻¹ s⁻½</small></dd></div></dl>
 </article>;
}
function Curve({kind,time,h,locale}:{kind:'flux'|'energy';time:number;h:number;locale:CaseLocale}){
 const es=locale==='es',max=kind==='flux'?25:20,x=(t:number)=>44+282*(t-.1)/1.9,y=(v:number)=>137-112*v/max;
 const unit=kind==='flux'?'kW/m²':'kJ/m²',title=kind==='flux'?(es?'Flujo de calor':'Heat flux'):(es?'Calor acumulado':'Cumulative heat');
 const values=(id:ContactMaterial,t:number)=>finiteContact(contactMaterials[id],t,h)[kind]/1000;
 const paths=(['wood','copper'] as const).map(id=>({id,stroke:id==='wood'?'#e8c48b':'#87dbff',points:Array.from({length:81},(_,i)=>{const t=.1+1.9*i/80;return `${x(t)},${y(values(id,t))}`}).join(' '),current:values(id,time)}));
 return <figure className={s.curve}><figcaption>{title} <small>{unit}</small></figcaption><svg viewBox="0 0 350 165" role="img" aria-label={es?`${title}, comparación madera y cobre desde 0,1 a 2 segundos, escala fija.`:`${title}, wood and copper comparison from 0.1 to 2 seconds, fixed scale.`}>
  {[0,max/2,max].map(v=><g key={v}><path d={`M44 ${y(v)}H326`} stroke="#3b566b" strokeDasharray="3 4"/><text x="37" y={y(v)+4} textAnchor="end">{v}</text></g>)}
  {[.1,1,2].map(t=><g key={t}><path d={`M${x(t)} 25V137`} stroke="#2c4458"/><text x={x(t)} y="154" textAnchor={t===.1?'start':t===2?'end':'middle'}>{t} s</text></g>)}
  {paths.map(p=><polyline key={p.id} data-contact-curve={kind+'-'+p.id} points={p.points} fill="none" stroke={p.stroke} strokeWidth="2.1" vectorEffect="non-scaling-stroke"/>)}
  <path d={`M${x(time)} 25V137`} stroke="#f4f7fa" strokeDasharray="3 3"/>
  {paths.map(p=><circle key={p.id} cx={x(time)} cy={y(p.current)} r="3.3" fill={p.stroke} stroke="#091421"/>)}
 </svg><div className={s.curveLegend}>{paths.map(p=><span key={p.id}><i style={{background:p.stroke}}/>{names[p.id][locale]} {fmt(p.current)}</span>)}</div></figure>;
}
export function FiniteThermalCurves({time,h,locale}:{time:number;h:number;locale:CaseLocale}){
 return <div className={s.curves} data-contact-curves><Curve kind="flux" time={time} h={h} locale={locale}/><Curve kind="energy" time={time} h={h} locale={locale}/></div>;
}
