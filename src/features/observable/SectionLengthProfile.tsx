'use client';
import type {CaseLocale} from './caseRegistry';
import {adjacentPresentPlane,nearestMaximumPlane,nearestSectionPlane,sectionTrace,type SectionProfile} from './sectionProfile';
import s from './SectionLengthProfile.module.css';

const YMAX=2200,LEFT=49,RIGHT=333,TOP=15,BOTTOM=141,WIDTH=350,HEIGHT=172;
const X=(f:number)=>LEFT+(RIGHT-LEFT)*f;
const Y=(n:number,max:number)=>BOTTOM-(BOTTOM-TOP)*n/max;
const copy={en:{title:'Intersection length across the mesh',tag:'SECTION PROFILE / 25 SAMPLED PLANES',intro:'Follow how the summed length of triangle–plane intersections changes through the camera. Select an assembly to isolate its trace.',total:'All assemblies',selected:'Selected assembly',current:'Current plane',maximum:'Maximum sampled length',previous:'Previous nonzero',next:'Next nonzero',nohit:'No intersection at this plane',load:'Activate scan to explore the 25 measured positions.',note:'Lengths are sums of raw triangle–plane segments before SVG rounding and duplicate removal. They are not the outer perimeter, volume, area or amount of material. Lines only connect sampled positions; there is no interpolated section. Select a point or use the plane slider.',table:'Show all sampled lengths',plane:'Plane (mm)',length:'Length (mm)',graph:'Intersection length profile; use the plane slider and buttons for keyboard selection.'},es:{title:'Longitud de intersección a través de la malla',tag:'PERFIL DE CORTE / 25 PLANOS MUESTREADOS',intro:'Seguí cómo cambia la longitud sumada de las intersecciones triángulo–plano a través de la cámara. Elegí un conjunto para aislar su curva.',total:'Todos los conjuntos',selected:'Conjunto seleccionado',current:'Plano actual',maximum:'Longitud máxima muestreada',previous:'Anterior no nulo',next:'Siguiente no nulo',nohit:'Sin intersección en este plano',load:'Activá el escaneo para explorar las 25 posiciones medidas.',note:'Las longitudes suman los segmentos de intersección triángulo–plano antes del redondeo y eliminación de duplicados del SVG. No representan perímetro exterior, volumen, área ni cantidad de material. Las líneas solo unen posiciones muestreadas; no hay cortes interpolados. Elegí un punto o usá el deslizador.',table:'Ver todas las longitudes muestreadas',plane:'Plano (mm)',length:'Longitud (mm)',graph:'Perfil de longitud de intersecciones; usá el deslizador del plano y los botones para seleccionar con teclado.'}} as const;
export function SectionLengthProfile({profile,index,selected,locale,names,palette,onSelect,onSelectComponent,defaultTotal}:{profile:SectionProfile|undefined;index:number;selected:number|null;locale:CaseLocale;names:readonly string[];palette:readonly string[];onSelect:(i:number)=>void;onSelectComponent:(i:number|null)=>void;defaultTotal:number}){
 const t=copy[locale],fmt=(n:number,d=2)=>n.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const values=profile?sectionTrace(profile,selected):null;
 const max=profile?Math.max(YMAX,Math.ceil(profile.maxTotalMm/100)*100):YMAX;
 const peak=values?nearestMaximumPlane(values,index):null;
 const previous=values?adjacentPresentPlane(values,index,-1):null,next=values?adjacentPresentPlane(values,index,1):null;
 const selectedColor=selected===null?'#e8c48b':palette[selected];
 const line=(data:readonly number[])=>data.map((v,i)=>`${i?'L':'M'}${X(profile!.positions01[i]).toFixed(2)} ${Y(v,max).toFixed(2)}`).join(' ');
 const length=values?.[index]??defaultTotal;
 return <section className={s.profile} aria-label={t.title} data-section-profile-ready={Boolean(profile)} data-section-profile-selected={selected===null?'all':selected}>
  <header className={s.header}><p>{t.tag}</p><h3>{t.title}</h3><p>{t.intro}</p></header>
  <div className={s.readout}><div><small>{t.current} · {selected===null?t.total:names[selected]}</small><strong data-section-length={length}>{fmt(length)} mm</strong></div>{profile&&peak!==null&&<div><small>{t.maximum}</small><strong>{fmt(values![peak])} mm</strong><span>{fmt(profile.positionsMm[peak])} mm</span></div>}</div>
  {profile&&values?<>
   <label className={s.select}>{t.selected}<select value={selected===null?'all':String(selected)} onChange={e=>onSelectComponent(e.currentTarget.value==='all'?null:Number(e.currentTarget.value))}><option value="all">{t.total}</option>{names.map((name,i)=><option key={name} value={i} disabled={!profile.componentMm[i].some(v=>v>0)}>{name}</option>)}</select></label>
   <div className={s.chart}>
    <p className={s.axisLabel}>{t.length}</p>
    <svg className={s.svg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={t.graph} data-section-profile-chart tabIndex={-1} onClick={e=>{const rect=e.currentTarget.getBoundingClientRect();if(rect.width<=0)return;const x=Math.max(0,Math.min(1,((e.clientX-rect.left)/rect.width*WIDTH-LEFT)/(RIGHT-LEFT)));onSelect(nearestSectionPlane(profile,profile.positionsMm[0]+x*(profile.positionsMm.at(-1)!-profile.positionsMm[0])));}}>
     <rect x={LEFT} y={TOP} width={RIGHT-LEFT} height={BOTTOM-TOP} fill="#09131e" stroke="#355064" strokeWidth=".8"/>
     {[0,.25,.5,.75,1].map(f=><g key={f}><path d={`M${LEFT} ${Y(f*max,max)}H${RIGHT}`} stroke="#385365" strokeWidth=".55"/><text x={LEFT-4} y={Y(f*max,max)+3} textAnchor="end">{fmt(f*max,0)}</text></g>)}
     <path d={line(profile.totalMm)} fill="none" stroke="#9cc4db" strokeWidth={selected===null?1.8:1.1} strokeDasharray={selected===null?undefined:'4 3'} opacity={selected===null?1:.55}/>
     {selected!==null&&<path d={line(values)} fill="none" stroke={selectedColor} strokeWidth="2"/>}
     {values.map((v,i)=><circle key={i} cx={X(profile.positions01[i])} cy={Y(v,max)} r={i===index?2.8:1.35} fill={selected===null?'#a9d4ed':selectedColor} stroke={i===index?'#f9ecd1':'none'} strokeWidth=".8"/>)}
     <path d={`M${X(profile.positions01[index])} ${TOP}V${BOTTOM}`} stroke="#e8c48b" strokeWidth="1.2" strokeDasharray="3 2"/>
     {[0,Math.floor(profile.rows.length/2),profile.rows.length-1].map(i=><text key={i} x={X(profile.positions01[i])} y={BOTTOM+15} textAnchor={i===0?'start':i===profile.rows.length-1?'end':'middle'}>{fmt(profile.positionsMm[i],1)}</text>)}
     <text x={RIGHT} y={HEIGHT-2} textAnchor="end">mm</text>
    </svg>
   </div>
   <div className={s.legend}><span><i style={{background:'#9cc4db'}}/>{t.total}</span>{selected!==null&&<span><i style={{background:selectedColor}}/>{names[selected]}</span>}</div>
   {selected!==null&&length===0&&<p className={s.zero}>{t.nohit}</p>}
   <div className={s.controls}><button type="button" disabled={previous===null} onClick={()=>previous!==null&&onSelect(previous)}>{t.previous}</button><button type="button" disabled={peak===null} onClick={()=>peak!==null&&onSelect(peak)}>{t.maximum} ↑</button><button type="button" disabled={next===null} onClick={()=>next!==null&&onSelect(next)}>{t.next}</button></div>
   <details className={s.table}><summary>{t.table}</summary><table><thead><tr><th scope="col">{t.plane}</th><th scope="col">{t.total} (mm)</th>{selected!==null&&<th scope="col">{names[selected]} (mm)</th>}</tr></thead><tbody>{profile.rows.map((row,i)=><tr key={i} data-current={i===index}><th scope="row">{fmt(row.positionMm)}</th><td>{fmt(profile.totalMm[i])}</td>{selected!==null&&<td>{fmt(values[i])}</td>}</tr>)}</tbody></table></details>
  </>:<p className={s.placeholder}>{t.load}</p>}
  <p className={s.note}>{t.note}</p>
 </section>;
}
