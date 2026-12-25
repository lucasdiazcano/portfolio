'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {integratedRGB,integratedFootprintRGB,linearToSrgb,reflectance,footprintReflectance} from './thinFilm';
import type {CaseLocale} from './caseRegistry';
import s from './FilmFootprintLab.module.css';

type Buffer={fine:Uint8ClampedArray;point:Uint8ClampedArray;average:Uint8ClampedArray;cols:number;rows:number;delta:number};
const gx=4600,gy=1450,base=250;
const tone=(x:number)=>Math.round(255*linearToSrgb(1-Math.exp(-2.7*Math.max(0,x))));
function paint(cols:number,angle:number,shift:number,lut:readonly number[][],mono:boolean):Buffer{
 const rows=Math.round(cols*.62),mu=Math.cos(angle*Math.PI/180),point=new Uint8ClampedArray(cols*rows*4),average=new Uint8ClampedArray(point.length);
 const fineW=256,fineH=160,fine=new Uint8ClampedArray(fineW*fineH*4);
 const tx=gx/cols,ty=gy/rows,offset=shift*tx;
 const at=(h:number)=>{
  const i=Math.max(0,Math.min(lut.length-1,h/7000*(lut.length-1))),j=Math.floor(i),u=i-j;
  return lut[j].map((c,k)=>c+(lut[Math.min(j+1,lut.length-1)][k]-c)*u);
 };
 for(let y=0;y<fineH;y++)for(let x=0;x<fineW;x++){
  const h=base+gx*(x+.5)/fineW+gy*(y+.5)/fineH+offset;
  const a=at(h),i=(y*fineW+x)*4;for(let k=0;k<3;k++)fine[i+k]=tone(a[k]);fine[i+3]=255;
 }
 let delta=0;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const h=base+gx*(x+.5)/cols+gy*(y+.5)/rows+offset,i=(y*cols+x)*4;
  const R=mono?reflectance(550,h,mu).mean:0,F=mono?footprintReflectance(550,h,mu,tx,ty).mean:0;
  const a=mono?[R,R,R]:integratedRGB(h,mu),b=mono?[F,F,F]:integratedFootprintRGB(h,mu,tx,ty);
  for(let k=0;k<3;k++){point[i+k]=tone(a[k]);average[i+k]=tone(b[k]);delta+=Math.abs(a[k]-b[k]);}
  point[i+3]=average[i+3]=255;
 }
 return {fine,point,average,cols,rows,delta:delta/(cols*rows*3)};
}

export function FilmFootprintLab({locale}:{locale:CaseLocale}){
 const es=locale==='es', [open,setOpen]=useState(false);
 return <div className={s.shell}><button type="button" className={s.toggle} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?(es?'Ocultar detector óptico':'Hide optical detector'):(es?'Abrir detector óptico: el detalle que pierde una cámara':'Open optical detector: detail a camera misses')}</button>{open&&<Detector es={es}/>}</div>;
}

function Detector({es}:{es:boolean}){
 const [cols,setCols]=useState(16),[angle,setAngle]=useState(72),[shift,setShift]=useState(0),[mono,setMono]=useState(false);
 const fine=useRef<HTMLCanvasElement>(null),point=useRef<HTMLCanvasElement>(null),average=useRef<HTMLCanvasElement>(null);
 const lut=useMemo(()=>{const mu=Math.cos(angle*Math.PI/180);return Array.from({length:1401},(_,i)=>{if(!mono)return integratedRGB(i*5,mu);const r=reflectance(550,i*5,mu).mean;return [r,r,r]});},[angle,mono]);
 const data=useMemo(()=>paint(cols,angle,shift,lut,mono),[cols,angle,shift,lut,mono]);
 useEffect(()=>{
  const canvases=[[fine.current,256,160,data.fine],[point.current,data.cols,data.rows,data.point],[average.current,data.cols,data.rows,data.average]] as const;
  for(const [canvas,w,h,bytes] of canvases){if(!canvas)continue;canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(c){const img=c.createImageData(w,h);img.data.set(bytes);c.putImageData(img,0,0);}}
 },[data]);
 return <div className={s.lab} data-film-footprint>
  <div className={s.head}><span>MATTER / OPTICAL SAMPLING</span><h3>{es?'Un píxel no es un punto.':'A pixel is not a point.'}</h3><p>{es?'Una película en cuña produce franjas de interferencia. Si el espesor cambia dentro de un píxel, medir solo su centro puede inventar colores. Integrar el área del detector elimina ese error físico local.':'A film wedge produces interference fringes. When thickness varies inside a pixel, sampling only its centre can create false colours. Integrating the detector area removes that local physical error.'}</p></div>
  <div className={s.mode} role="group" aria-label={es?"Tipo de iluminación":"Illumination type"}><button type="button" aria-pressed={!mono} onClick={()=>setMono(false)}>{es?"Luz blanca":"White light"}</button><button type="button" aria-pressed={mono} onClick={()=>setMono(true)}>{es?"550 nm · intensidad gris":"550 nm · grayscale intensity"}</button></div>
  <div className={s.images}>
   <figure><canvas ref={fine} aria-label={es?'Muestra de alta densidad':'High-density sample'}/><figcaption><b>01</b>{es?'Patrón fino':'Fine pattern'}<span>256 × 160</span></figcaption></figure>
   <figure><canvas ref={point} className={s.coarse} aria-label={es?'Color en el centro de cada píxel':'Colour at each pixel centre'}/><figcaption><b>02</b>{es?'Muestra puntual':'Point sample'}<span>{data.cols} × {data.rows}</span></figcaption></figure>
   <figure><canvas ref={average} className={s.coarse} aria-label={es?'Reflectancia promediada sobre cada píxel':'Reflectance averaged over each pixel'}/><figcaption><b>03</b>{es?'Integración física':'Physical integration'}<span>{data.cols} × {data.rows}</span></figcaption></figure>
  </div>
  <div className={s.controls}>
   <label>{es?'Píxeles horizontales':'Horizontal pixels'} <output>{cols}</output><input type="range" min="8" max="40" step="2" value={cols} onChange={e=>setCols(Number(e.target.value))}/></label>
   <label>{es?'Incidencia':'Incidence'} <output>{angle}°</output><input type="range" min="35" max="78" step="1" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label>
   <label>{es?'Desplazamiento del sensor':'Sensor shift'} <output>{shift.toFixed(2)} px</output><input type="range" min="0" max="1" step=".05" value={shift} onChange={e=>setShift(Number(e.target.value))}/></label>
  </div>
  <div className={s.readout}><div><small>{es?'Variación de espesor / píxel':'Thickness range / pixel'}</small><strong>{(gx/data.cols+gy/data.rows).toFixed(0)} nm</strong></div><div><small>{es?'Diferencia media RGB lineal':'Mean linear RGB difference'}</small><strong data-footprint-delta>{data.delta.toFixed(4)}</strong></div><div><small>{es?'Método':'Method'}</small><strong>{es?'Serie de Airy':'Airy series'}</strong></div></div>
  <p className={s.note}>{es?'Cuña sintética de aire–agua–aire, espesor lineal dentro de cada píxel, incidencia local constante y exposición fija. No es un metraje de película de jabón ni una simulación de su flujo; el patrón fino también es una muestra, no una fotografía.':'Synthetic air–water–air wedge, linear thickness within each pixel, constant local incidence and fixed exposure. Not soap-film footage or a flow simulation; the fine pattern is also sampled, not a photograph.'}</p>
 </div>;
}
