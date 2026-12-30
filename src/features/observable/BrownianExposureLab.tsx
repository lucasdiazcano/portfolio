'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {RADIUS_UM,type Point,type TrapParameters} from './brownianTrap';
import {EXPOSURE_COUNTS,exposureWitness,type ExposureSampleCount} from './brownianExposure';
import s from './BrownianExposureLab.module.css';

const N=300,FIELD_UM=3.2,PPU=N/FIELD_UM,SEED=4720;
const opticalSigma=.514*.53/.65/2.355;
// Approximate uniformly fluorescent projected sphere by its second moment
// per axis (R^2/5), convolved with an approximate in-focus Gaussian PSF.
const sigmaUm=Math.sqrt(RADIUS_UM**2/5+opticalSigma**2);
const srgb=(v:number)=>Math.round(255*(v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055));
const point=(p:Point)=>[N/2+p[0]*PPU,N/2-p[1]*PPU] as const;

/** Pure fixed-gain exposure average. Every sampled position contributes one
 * equally weighted Gaussian in linear intensity. No alpha-over blending,
 * autoexposure, noise, or interpolation of the Brownian path. */
export function exposureRaster(positions:readonly Point[]){
 if(positions.length<1||positions.length>30)throw new RangeError('Invalid shutter sample count');
 const signal=new Float64Array(N*N),gx=new Float64Array(N),gy=new Float64Array(N);
 const waveSigma=sigmaUm*PPU,w=1/positions.length;
 for(const p of positions){
  const [cx,cy]=point(p);
  for(let k=0;k<N;k++){
   gx[k]=Math.exp(-.5*((k+.5-cx)/waveSigma)**2);
   gy[k]=Math.exp(-.5*((k+.5-cy)/waveSigma)**2);
  }
  for(let y=0;y<N;y++){const a=w*gy[y],row=y*N;for(let x=0;x<N;x++)signal[row+x]+=a*gx[x];}
 }
 const image=new Uint8ClampedArray(N*N*4);
 let peak=0,total=0;
 for(let k=0;k<signal.length;k++){
  const v=signal[k];peak=Math.max(peak,v);total+=v;
  // One fixed false-color fluorescence display curve for all shutter lengths.
  image[4*k]=srgb(.004+.15*v);
  image[4*k+1]=srgb(.008+.86*v);
  image[4*k+2]=srgb(.014+.64*v);
  image[4*k+3]=255;
 }
 return {image,peak,total,signal};
}
function frame(canvas:HTMLCanvasElement|null,positions:readonly Point[],center:Point,path=false){
 const ctx=canvas?.getContext('2d');if(!ctx)return;
 const im=ctx.createImageData(N,N);im.data.set(exposureRaster(positions).image);ctx.putImageData(im,0,0);
 ctx.save();
 if(path){
  // Overlays are distinct from the optical image: actual sampled positions only.
  ctx.strokeStyle='#f4d38d';ctx.lineWidth=1;ctx.globalAlpha=.8;
  ctx.beginPath();positions.forEach((p,i)=>{const [x,y]=point(p);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.stroke();
  ctx.fillStyle='#f4d38d';for(const p of positions){const [x,y]=point(p);ctx.beginPath();ctx.arc(x,y,1.9,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1;
 }
 const [x,y]=point(center);
 ctx.strokeStyle='#f4d38d';ctx.lineWidth=1.15;
 ctx.beginPath();ctx.moveTo(x-8,y);ctx.lineTo(x-3,y);ctx.moveTo(x+3,y);ctx.lineTo(x+8,y);ctx.moveTo(x,y-8);ctx.lineTo(x,y-3);ctx.moveTo(x,y+3);ctx.lineTo(x,y+8);ctx.stroke();
 ctx.fillStyle='#edf4fa';ctx.fillRect(13,N-17,.5*PPU,2);ctx.font='11px system-ui,sans-serif';ctx.fillText('0.5 µm',13,N-23);
 ctx.restore();
}

export function BrownianExposureLab({locale,parameters}:{locale:CaseLocale;parameters:TrapParameters}){
 const es=locale==='es';
 const [samples,setSamples]=useState<ExposureSampleCount>(30),[seed,setSeed]=useState(SEED),[showPath,setShowPath]=useState(false);
 const {temperatureC,stiffnessPnPerUm}=parameters;
 const witness=useMemo(()=>exposureWitness({temperatureC,stiffnessPnPerUm},seed),[temperatureC,stiffnessPnPerUm,seed]);
 const current=witness.cases.find(c=>c.samples===samples)!;
 const instant=witness.path[0];
 const instCanvas=useRef<HTMLCanvasElement>(null),expCanvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const selected=witness.cases.find(c=>c.samples===samples)!;frame(instCanvas.current,[witness.path[0]],witness.path[0]);frame(expCanvas.current,selected.positions,selected.centroid,showPath)},[witness,samples,showPath]);
 const fmt=(v:number,d=3)=>v.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const stiffnessBias=1/(current.expectedRelativeRms**2);
 const sampleMs=1000*witness.dtSeconds,exposureMs=1000*current.durationSeconds;
 return <section className={s.panel} id="brownian-exposure" tabIndex={-1} data-case-stop data-brownian-exposure data-exposure-samples={samples} data-exposure-seed={seed} aria-labelledby="brownian-exposure-title">
  <header className={s.head}><p className={s.kicker}>ME / {es?'MICROSCOPÍA · EXPOSICIÓN':'MICROSCOPY · EXPOSURE'}</p>
   <h3 id="brownian-exposure-title">{es?'Una cámara no congela todo el movimiento.':'A camera does not freeze all motion.'}</h3>
   <p>{es?'Durante la exposición, el sensor acumula luz de una partícula que sigue moviéndose en la trampa. La mancha se ensancha, pero su centro medido parece moverse menos. Eso puede hacer que la trampa parezca más rígida de lo que es.':'During exposure, the sensor accumulates light from a bead that keeps moving in the trap. The spot broadens, but its measured center appears to move less. This can make the trap seem stiffer than it is.'}</p>
   <p className={s.linked}>{es?'Mismos parámetros de la trampa anterior':'Same parameters as the trap above'}: {temperatureC} °C · {fmt(stiffnessPnPerUm,2)} pN/µm · D {fmt(witness.D)} µm²/s</p>
   <p className={s.seed}>{es?'Semilla del ejemplo':'Example seed'}: {seed}{seed===SEED&&(es?' · elegida para mostrar el desplazamiento':' · selected to show displacement')}</p>
  </header>
  <div className={s.interactive} data-exposure-interactive>
   <div role="group" aria-label={es?'Duración nominal de exposición':'Nominal exposure duration'} className={s.selector}>
    {EXPOSURE_COUNTS.map(m=><button type="button" key={m} aria-pressed={samples===m} onClick={()=>setSamples(m)}>
     {fmt(m*sampleMs,m===1||m===4?1:0)} ms<small>{m} {es?(m===1?'muestra':'muestras'):(m===1?'sample':'samples')}</small>
    </button>)}
   </div>
   <div className={s.images}>
    <figure className={s.image}><figcaption><strong>{es?'01 · Referencia instantánea':'01 · Instantaneous reference'}</strong><span>{es?'Primera posición de la misma trayectoria':'First position of the same trajectory'}</span></figcaption>
     <canvas width={N} height={N} ref={instCanvas} role="img" aria-label={es?'Mancha de fluorescencia sintética de una esfera en su primera posición. Escala de 3,2 micrómetros.':'Synthetic fluorescence spot of a bead at its first position. Scale of 3.2 micrometers.'}/>
     <p>{es?'Centro':'Center'}: ({fmt(instant[0],2)}, {fmt(instant[1],2)}) µm</p>
    </figure>
    <figure className={s.image}><figcaption><strong>{es?'02 · Exposición discreta':'02 · Discrete exposure'}</strong><span>{fmt(exposureMs,1)} ms · {samples} {es?(samples===1?'posición del modelo':'posiciones del modelo'):(samples===1?'model position':'actual model positions')}</span></figcaption>
     <canvas width={N} height={N} ref={expCanvas} role="img" aria-label={es?`Fluorescencia sintética promediada de ${samples} posiciones de una misma trayectoria; cruz dorada, centroide calculado.`:`Synthetic fluorescence averaged over ${samples} positions on the same trajectory; gold cross, computed centroid.`}/>
     <p>{es?'Centroide':'Centroid'}: (<span data-exposure-centroid-x={current.centroid[0]}>{fmt(current.centroid[0],2)}</span>, <span data-exposure-centroid-y={current.centroid[1]}>{fmt(current.centroid[1],2)}</span>) µm</p>
    </figure>
   </div>
   <div className={s.actions}>
    <button type="button" aria-pressed={showPath} onClick={()=>setShowPath(v=>!v)}>{showPath?(es?'Ocultar posiciones':'Hide positions'):(es?'Mostrar posiciones muestreadas':'Show sampled positions')}</button>
    <button type="button" onClick={()=>setSeed(v=>(v+1)>>>0)}>{es?'Nueva trayectoria':'New trajectory'}</button>
    <button type="button" onClick={()=>setSeed(SEED)}>{es?'Semilla inicial':'Reset seed'}</button>
   </div>
   <p className={s.imageNote}>{es?'Mismo campo de 3,2 µm y ganancia fija. Se promedian intensidades lineales de posiciones discretas; no se renormaliza el pico de cada imagen. La cruz marca el centro o centroide.':'Same 3.2 µm field and fixed gain. Linear intensities from discrete positions are averaged; each image is not independently peak-normalized. The cross marks the center or centroid.'}</p>
   <div className={s.readout} aria-live="polite" aria-atomic="true">
    <div><small>{es?'RMS radial instantáneo · conjunto':'Instantaneous radial RMS · ensemble'}</small><strong data-exposure-instant-rms={witness.observedInstantRmsUm}>{fmt(witness.observedInstantRmsUm)} µm</strong><span>{es?'Esperado':'Expected'}: {fmt(witness.stationaryRmsUm)} µm</span></div>
    <div><small>{es?'RMS de centroides · conjunto':'Centroid RMS · ensemble'}</small><strong data-exposure-observed-rms={current.observedCentroidRmsUm}>{fmt(current.observedCentroidRmsUm)} µm</strong><span>{es?'Esperado discreto':'Discrete expectation'}: <b data-exposure-expected-rms={current.expectedCentroidRmsUm}>{fmt(current.expectedCentroidRmsUm)} µm</b></span></div>
    <div><small>{es?'Dispersión radial dentro del obturador':'Within-shutter radial spread'}</small><strong data-exposure-blur-rms={current.observedBlurRmsUm}>{fmt(current.observedBlurRmsUm)} µm</strong><span>{es?'Esperada':'Expected'}: {fmt(current.expectedBlurRmsUm)} µm</span></div>
    <div><small>{es?'Rigidez aparente si se ignora la exposición':'Apparent stiffness if exposure is ignored'}</small><strong data-exposure-bias={stiffnessBias}>{fmt(stiffnessBias,2)}×</strong><span>{es?'Predicción discreta, no una medición.':'Discrete prediction, not a measurement.'}</span></div>
   </div>
   <div className={s.variance} aria-label={es?'Cuánta varianza de la trampa conserva el centroide':'How much trap variance the centroid retains'}>
    <div><span>{es?'Varianza de la posición instantánea':'Instantaneous-position variance'}</span><b>100%</b></div><div className={s.bar}><span style={{width:'100%'}}/></div>
    <div><span>{es?'Varianza esperada del centroide':'Expected centroid variance'}</span><b data-exposure-variance={current.expectedRelativeRms**2}>{fmt(100*current.expectedRelativeRms**2,1)}%</b></div><div className={s.bar}><span style={{width:`${100*current.expectedRelativeRms**2}%`}}/></div>
   </div>
  </div>
  <p className={s.note}>{es?`Modelo estacionario de Ornstein–Uhlenbeck, ${witness.ensembleSize} trayectorias independientes, muestras separadas por ${fmt(sampleMs,3)} ms, obturador discreto de pesos iguales. El control de una muestra es una posición congelada, no una exposición continua. Para la esfera fluorescente se aproxima la proyección y la PSF por una gaussiana equivalente de σ≈${fmt(sigmaUm,3)} µm por eje. Sin ruido de fotones, ruido de lectura ni calibración de cámara. El RMS de dispersión describe los centros de la esfera dentro de la exposición; no es el diámetro óptico de la mancha.`:`Stationary Ornstein–Uhlenbeck model, ${witness.ensembleSize} independent trajectories, samples separated by ${fmt(sampleMs,3)} ms, equal-weight discrete shutter. The one-sample control is a frozen position, not a continuous exposure. Fluorescent sphere projection and PSF are approximated by a moment-equivalent Gaussian, σ≈${fmt(sigmaUm,3)} µm per axis. No photon noise, read noise or camera calibration. Spread RMS describes bead centers within the exposure; it is not the optical spot diameter.`}</p>
  <p className={s.note}>{es?'Referencias sobre el efecto de la exposición finita:':'References on finite exposure effects:'} <a href="https://arxiv.org/pdf/physics/0607156">Wong &amp; Halvorsen (2006)</a> · <a href="https://doi.org/10.1103/PhysRevE.82.011917">Berglund (2010)</a>.</p>
  <noscript><style>{'#brownian-exposure [data-exposure-interactive]{display:none!important}'}</style><p className={s.note}>{es?'Activá JavaScript para calcular las imágenes de exposición.':'Enable JavaScript to compute the exposure images.'}</p></noscript>
 </section>;
}

