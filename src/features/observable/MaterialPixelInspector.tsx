'use client';
import {useEffect,useRef,useState,type MouseEvent as ReactMouseEvent} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import s from './MaterialPixelInspector.module.css';
type Direction='left'|'center'|'right';
type RGB=readonly [number,number,number];
type Decoded={width:number;height:number;data:Uint8ClampedArray};
type Pair={direction:Direction;original:Decoded;matte:Decoded;mask:Decoded};
const ROOT='/observable/material-light/',W=720,H=540,RAD=5,N=11,START={x:420,y:120};
const rgb=(a:Decoded,x:number,y:number):RGB=>{const i=(y*a.width+x)*4;return [a.data[i],a.data[i+1],a.data[i+2]]};
const weighted=(a:RGB)=>.2126*a[0]+.7152*a[1]+.0722*a[2];
const diff=(a:RGB,b:RGB)=>weighted(b)-weighted(a);
const str=(a:RGB)=>a.join(', ');
const paint=(a:RGB)=>'rgb('+str(a)+')';
const maskAt=(a:Decoded,x:number,y:number)=>rgb(a,x,y)[0]>=128;
const inside=(x:number,y:number)=>x>=0&&x<W&&y>=0&&y<H;
const signed=(v:number)=>v>=0?'+'+v.toFixed(2):v.toFixed(2);
const color=(v:number)=>{const t=Math.min(1,Math.abs(v)/64);const a=[40,57,70],b=v<0?[57,183,248]:[255,162,68];return 'rgb('+a.map((c,i)=>Math.round(c+(b[i]-c)*t)).join(',')+')'};
function decode(url:string):Promise<Decoded>{return new Promise((resolve,reject)=>{const im=new window.Image();im.onload=()=>{try{if(im.naturalWidth!==W||im.naturalHeight!==H)throw Error('Unexpected dimensions');const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');ctx.drawImage(im,0,0);const data=ctx.getImageData(0,0,W,H).data;c.width=0;c.height=0;resolve({width:W,height:H,data})}catch(e){reject(e)}};im.onerror=()=>reject(Error('Image unavailable'));im.src=url})}
export function MaterialPixelInspector({direction,locale}:{direction:Direction;locale:CaseLocale}){
 const es=locale==='es';const [open,setOpen]=useState(false),[pair,setPair]=useState<Pair|null>(null),[failed,setFailed]=useState<Direction|null>(null),[retry,setRetry]=useState(0),[pos,setPos]=useState(START);
 const cache=useRef(new Map<string,Promise<Decoded>>());
 useEffect(()=>{if(!open)return;let active=true;
  const urls=['original-'+direction,'matte-'+direction,'shell-mask'].map(k=>ROOT+k+'.webp');
  const get=(url:string)=>{let p=cache.current.get(url);if(!p){p=decode(url);cache.current.set(url,p);p.catch(()=>{if(cache.current.get(url)===p)cache.current.delete(url)})}return p};
  const promises=urls.map(get);
  for(const key of cache.current.keys())if(!urls.includes(key))cache.current.delete(key);
  Promise.all(promises).then(([original,matte,mask])=>{if(active){setFailed(null);setPair({direction,original,matte,mask})}},()=>{if(active)setFailed(direction)});return()=>{active=false};
 },[open,direction,retry]);
 const active=open&&pair?.direction===direction?pair:null;
 const error=failed===direction;
 const pick=(x:number,y:number)=>{const nx=Math.max(0,Math.min(W-1,Math.round(x))),ny=Math.max(0,Math.min(H-1,Math.round(y)));setPos(old=>old.x===nx&&old.y===ny?old:{x:nx,y:ny})};
 const {x,y}=pos;
 const a=active?rgb(active.original,x,y):null,b=active?rgb(active.matte,x,y):null;
 const included=active?maskAt(active.mask,x,y):false;let roiCount=0,roiSum=0,roiTotal=0;
 if(active)for(let dy=-RAD;dy<=RAD;dy++)for(let dx=-RAD;dx<=RAD;dx++)if(inside(x+dx,y+dy)){roiTotal++;if(maskAt(active.mask,x+dx,y+dy)){roiCount++;roiSum+=diff(rgb(active.original,x+dx,y+dy),rgb(active.matte,x+dx,y+dy))}}
 function locate(e:ReactMouseEvent<HTMLButtonElement>){const im=e.currentTarget.querySelector('img');if(!im)return;const q=im.getBoundingClientRect();if(q.width>0&&q.height>0)pick(Math.floor((e.clientX-q.left)*W/q.width),Math.floor((e.clientY-q.top)*H/q.height))}
 function loupe(mode:'original'|'matte'|'delta',title:string){if(!active)return null;
  return <figure key={mode} className={s.loupe}><figcaption>{title}</figcaption>
   <svg role="img" aria-label={title+' · '+(es?'vecindad de píxeles':'pixel neighborhood')} viewBox="0 0 110 110" shapeRendering="crispEdges">
    {Array.from({length:N*N},(_,i)=>{const col=i%N,row=Math.floor(i/N),px=x+col-RAD,py=y+row-RAD;let fill='#152432';if(inside(px,py)){if(mode==='delta')fill=maskAt(active.mask,px,py)?color(diff(rgb(active.original,px,py),rgb(active.matte,px,py))):'#172737';else fill=paint(rgb(active[mode],px,py))}return <rect key={i} x={col*10} y={row*10} width={10} height={10} fill={fill}/>})}
    <rect x="50.5" y="50.5" width="9" height="9" fill="none" stroke="#ffffff" strokeWidth="1"/><rect x="49.5" y="49.5" width="11" height="11" fill="none" stroke="#111827" strokeWidth="1"/>
   </svg></figure>;
 }
 function contextCrop(mode:'original'|'matte',title:string){return <figure className={s.context} key={mode}><figcaption>{title}</figcaption><svg viewBox={`${x-20} ${y-20} 41 41`} role="img" aria-label={title+' · '+(es?'detalle de 41 píxeles':'41-pixel detail')}><rect x={x-20} y={y-20} width={41} height={41} fill="#152432"/><image href={ROOT+mode+'-'+direction+'.webp'} x={0} y={0} width={W} height={H}/><rect x={x-5} y={y-5} width={11} height={11} fill="none" stroke="#e8c48b" strokeWidth=".45"/></svg></figure>}
 return <div className={s.shell} data-material-inspector>
  <button type="button" aria-expanded={open} onClick={()=>{if(open){cache.current.clear();setPair(null);setFailed(null)}setOpen(v=>!v)}} className={s.control}>{open?(es?'Cerrar inspector de píxeles':'Close pixel inspector'):(es?'Abrir lupa de píxeles':'Open pixel loupe')}</button>
  {open&&<div className={s.body} data-pixel-open>
   <p>{es?'Elegí un punto de la imagen. Ambas superficies y la diferencia usan la misma coordenada. Flechas: 1 píxel; Mayús + flechas: 10; Inicio: restablecer.':'Choose a point in the image. Both surfaces and the difference use the same coordinate. Arrows: 1 pixel; Shift + arrows: 10; Home: reset.'}</p>
   {error&&<div role="alert"><p>{es?'No se pudo leer la imagen.':'Image could not be decoded.'}</p><button type="button" onClick={()=>{setFailed(null);setRetry(v=>v+1)}} className={s.control}>{es?'Reintentar':'Retry'}</button></div>}
   {!active&&!error&&<p role="status">{es?'Leyendo los renders publicados…':'Reading the published renders…'}</p>}
   {active&&a&&b&&<div data-pixel-loaded={direction} data-pixel-x={x} data-pixel-y={y} data-pixel-original={str(a)} data-pixel-matte={str(b)} data-pixel-mask={included} data-pixel-delta={included?diff(a,b).toFixed(2):undefined} data-pixel-roi-count={roiCount} data-pixel-roi-total={roiTotal} data-pixel-roi-delta={roiCount?(roiSum/roiCount).toFixed(4):undefined} className={s.deck}>
    <div><button type="button" aria-label={(es?'Seleccionar píxel':'Select pixel')+' X '+x+', Y '+y} className={s.preview}
      onPointerDown={e=>{if(e.pointerType==='mouse'&&e.button===0){e.currentTarget.setPointerCapture(e.pointerId);locate(e)}}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)&&e.buttons===1)locate(e)}}
      onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}
      onClick={e=>{if(e.detail!==0)locate(e)}}
      onKeyDown={e=>{const d=e.shiftKey?10:1;const p=e.key==='ArrowLeft'?[x-d,y]:e.key==='ArrowRight'?[x+d,y]:e.key==='ArrowUp'?[x,y-d]:e.key==='ArrowDown'?[x,y+d]:e.key==='Home'?[START.x,START.y]:null;if(p){e.preventDefault();pick(p[0],p[1])}}}>
     <Image alt="" src={ROOT+'original-'+direction+'.webp'} width={W} height={H} unoptimized draggable={false}/>
     <span aria-hidden="true" className={s.reticle} style={{left:100*(x+.5)/W+'%',top:100*(y+.5)/H+'%'}}/>
    </button><div className={s.coords}><label><span>{es?'Píxel X':'Pixel X'}</span><input type="number" min={0} max={W-1} step={1} value={x} onChange={e=>{if(e.currentTarget.value!=='')pick(Number(e.currentTarget.value),y)}}/></label><label><span>{es?'Píxel Y':'Pixel Y'}</span><input type="number" min={0} max={H-1} step={1} value={y} onChange={e=>{if(e.currentTarget.value!=='')pick(x,Number(e.currentTarget.value))}}/></label><button type="button" className={s.control} onClick={()=>pick(START.x,START.y)}>{es?'Restablecer':'Reset'}</button></div><p className={s.note}>{es?'Origen arriba a la izquierda · 720 × 540':'Top-left origin · 720 × 540'}</p>
    <div className={s.contexts}>{contextCrop('original','Original')}{contextCrop('matte',es?'Mate':'Matte')}</div><p className={s.note}>{es?'Detalle de 41 × 41 px. Recuadro: medición de 11 × 11.':'41 × 41 px context. Outline: 11 × 11 measurement.'}</p></div>
    <div><div className={s.loupes}>{loupe('original','Original')}{loupe('matte',es?'Mate':'Matte')}{loupe('delta',es?'Diferencia':'Difference')}</div>
     <div aria-live="polite" aria-atomic="true" className={s.readout}><strong>X {x} · Y {y}</strong><br/><span>{es?'Máscara de titanio':'Titanium mask'}: <b>{included?(es?'dentro':'inside'):(es?'fuera':'outside')}</b></span><br/>Original RGB: <b>{str(a)}</b><br/>{es?'Mate':'Matte'} RGB: <b>{str(b)}</b><br/>Δ RGB: <b>{b.map((v,i)=>(v-a[i]>=0?'+':'')+(v-a[i])).join(', ')}</b><br/>{es?'Δ código ponderado':'Δ weighted code'}: <b>{included?signed(diff(a,b)):'—'}</b><br/>{es?'Vecindad dentro de máscara':'Neighborhood inside mask'}: <b>{roiCount}/{roiTotal}</b><br/>{es?'Δ medio en vecindad válida':'Mean Δ in valid neighborhood'}: <b>{roiCount?signed(roiSum/roiCount):'—'}</b></div>
     <div className={s.legend}><span>−64</span><i/><span>+64</span></div><p className={s.note}>{es?'Códigos RGB WebP decodificados por el navegador, no luminancia física. La diferencia ponderada Rec.709 se informa solo dentro de la máscara; los bordes oscuros fuera de la imagen no se cuentan.':'Browser-decoded WebP RGB codes, not physical luminance. Rec.709 weighted difference is reported only within the mask; dark image-edge padding is not counted.'}</p></div>
   </div>}
  </div>}
 </div>;
}
