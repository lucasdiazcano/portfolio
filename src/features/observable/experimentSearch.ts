import { experimentIndex } from './experimentIndex';
import {experimentHref,localizedExperimentHref} from './experimentDestination';
import { featuredCases, type CaseId, type CaseLocale } from './caseRegistry';
export type ExperimentKind='interactive'|'watch';
export type ExperimentFilter='all'|ExperimentKind;
type SearchCopy=Record<CaseLocale,string>;
type Keywords={ [P in typeof experimentIndex[number] as P['id']]: { [A in P['entries'][number][0]]: SearchCopy } };
/** Curated aliases describe only existing experiences, not unimplemented features. */
const keywords:Keywords={
 'documentary-engine':{
  'browser-mini-lab':{es:'mini documental generar video animación ciencia navegador doble rendija interferencia difracción enfoque óptico percepción calor conducción térmica difusión térmica documental espejismo asfalto cambio de enfoque reenfoque campo de luz',en:'mini documentary create video animation science browser double slit interference diffraction optical focus perception heat thermal conduction diffusion documentary mirage hot road focus rack refocus light field'},
  'perception-context':{es:'ojo visión percepción ilusión contraste luz',en:'eye vision perception illusion contrast light'},
  'film-scale-lab':{es:'detalle espacial frecuencia gaussiano filtro suavizado residual textura multiescala',en:'spatial detail frequency Gaussian filter smoothing residual texture multiscale'},
  'film-editing':{es:'montaje editor edición clips cortes fragmentos audio subtítulos',en:'editing editor montage clips cuts footage audio captions subtitles'},
  'rolling-rotor-lab':{es:'obturador rodante rolling shutter global exposición filas lectura sensor rotor aspas movimiento desenfoque',en:'rolling shutter global exposure row readout sensor rotor blades motion blur'},
  'continuity-lab':{es:'continuidad edición cortes secuencia montaje huella temporal luminancia diferencias fotogramas',en:'continuity editing cuts sequence montage temporal trace luma frame differences'},
  'framing-lab':{es:'encuadre reencuadre composición vertical horizontal plano',en:'framing reframing composition portrait landscape shot'},
  'product-demo':{es:'película video documental percepción diez minutos',en:'film video documentary perception ten minutes'},
  'film-process':{es:'producción proceso manifiesto validación render ciencia',en:'production process manifest validation render science'},
 },
 'wiel':{
  'wiel-simulator':{es:'orden simulador mercado sintético reglas intención compra venta',en:'order simulator synthetic market rules intent buy sell'},
  'depth-counterfactual':{es:'libro niveles precio mercado límite ioc cancelación coste importe liquidez',en:'book depth levels price market limit ioc cancellation notional liquidity'},
  'queue-lab':{es:'cola colas fifo prioridad orden ejecución parcial cancelación cantidad delante profundidad',en:'queue queues fifo priority order partial fill cancellation ahead depth'},
  'causal-audit':{es:'auditoría causal simulación resultados evidencia',en:'audit causal simulation results evidence'},
  'intention-flow':{es:'intención reglas voz texto orden flujo',en:'intent rules voice text order flow'},
  'product-demo':{es:'video demo simulación producto',en:'video demo simulation product'},
 },
 'matter-engine':{
  'thin-film-lab':{es:'película delgada interferencia espesor óptica color integración detector píxel cuña nivelación capilar flujo',en:'thin film interference thickness optics colour color detector pixel integration wedge capillary leveling flow'},
  'brownian-trap-lab':{es:'movimiento browniano difusión partícula trampa óptica pinza láser estocástico Ornstein Uhlenbeck',en:'Brownian motion diffusion particle optical trap tweezers laser stochastic Ornstein Uhlenbeck'},
  'metamerism-lab':{es:'metamerismo espectro reflectancia color iluminante luz diurna tungsteno CIE D65 Bradford',en:'metamerism spectrum reflectance color colour illuminant daylight tungsten CIE D65 Bradford'},
  'capillary-wave-lab':{es:'ondas capilares gravitatorias agua tensión superficial dispersión velocidad fase grupo',en:'capillary gravity waves water surface tension dispersion phase group velocity'},
  'coherence-lab':{es:'coherencia espacial fuente extensa incoherente radio angular intensidad difracción',en:'spatial coherence extended incoherent source angular radius intensity diffraction'},
  'poisson-spot-lab':{es:'mancha de poisson arago fresnel babinet difracción disco opaco sombra luz interferencia',en:'poisson arago spot fresnel babinet diffraction opaque disk shadow light interference'},
  'caustic-lab':{es:'cáustica cáusticas agua piscina refracción luz óptica movimiento',en:'caustic caustics water pool refraction light optics moving motion'},
  'matter-live-lab':{es:'tinta transporte fluido laboratorio difusión materia',en:'ink transport fluid laboratory diffusion matter'},
  'thermal-schlieren-lab':{es:'Schlieren óptica térmica calor invisible aire gradiente densidad refracción cuchilla filo ranura sombra pluma térmica',en:'Schlieren thermal optics invisible heat air density gradient refraction knife edge slit shadow thermal plume'},
  'thermal-mirage-lab':{es:'espejismo térmico inferior aire caliente asfalto refracción rayos carretera índice gradiente calor ilusión agua',en:'thermal inferior mirage hot air asphalt refraction rays road index gradient heat illusion water'},
  'lorenz-convection-lab':{es:'convección conveccion Rayleigh Bénard Lorenz circulación calor conducción temperatura umbral placas deslizamiento libre flujo térmico rollos',en:'convection Rayleigh Bénard Lorenz circulation heat conduction temperature onset threshold stress free plate thermal flux rolls'},
  'thermal-effusivity-lab':{es:'efusividad contacto térmico resistencia conductancia madera cobre metal piel temperatura calor',en:'effusivity thermal contact resistance conductance wood copper metal skin temperature heat'},
  'brownian-coupling-lab':{es:'acoplamiento hidrodinámico browniano partículas esferas agua movilidad anticorrelación RPY Rotne Prager Yamakawa correlación',en:'hydrodynamic coupling Brownian particles beads water mobility anticorrelation RPY Rotne Prager Yamakawa correlation'},
  'brownian-exposure':{es:'exposición obturador desenfoque browniano promedio temporal microscopía fluorescencia centroide rigidez aparente',en:'exposure shutter motion blur Brownian temporal averaging microscopy fluorescence centroid apparent stiffness'},
  'snell-window-lab':{es:'ventana snell refracción reflexión interna total agua ángulo crítico cielo',en:'Snell window refraction total internal reflection underwater critical angle sky'},
  'photoelastic-disk-lab':{es:'fotoelasticidad polarizadores birrefringencia disco tensión tensiones principales retardación franjas presión contacto repartido mordaza arco',en:'photoelasticity polarizers birefringence disk stress principal stresses retardation fringes pressure distributed contact jaw arc'},
  'finite-depth-wave-lab':{es:'órbitas profundidad finita ondas elípticas partículas fondo impermeable velocidad fase grupo',en:'finite depth elliptical particle orbits waves impermeable bed phase group velocity'},
  'frustrated-tir-lab':{es:'reflexión interna total frustrada FTIR túnel óptico tunelamiento acoplamiento evanescente polarización vidrio aire',en:'frustrated total internal reflection FTIR optical tunneling evanescent coupling polarization glass air'},
  'plate-modes-lab':{es:'placa elástica modos degenerados vibración nodos Chladni Kirchhoff Love aluminio frecuencia',en:'elastic plate degenerate modes vibration nodes Chladni Kirchhoff Love aluminum frequency'},
  'doppler-acoustic-lab':{es:'efecto Doppler ondas sonido acústica frecuencia fuente móvil propagación tiempo retardado acercamiento alejamiento tono escuchar estéreo audio',en:'Doppler effect acoustic sound waves frequency moving source propagation retarded time approach recede pitch listen stereo audio'},
  'viscous-wave-lab':{es:'viscosidad amortiguamiento viscoso disipación viscosa ondas capilares energía semivida',en:'viscosity damping viscous dissipation capillary waves energy half life'},
  'rotating-water-lab':{es:'rotación agua núcleo seco parábola centrífuga equilibrio hidrostática fluido',en:'rotation rotating water dry core parabola centrifugal equilibrium hydrostatics fluid'},
  'shallow-current-lab':{es:'aguas someras colisión corrientes choque hidráulico Saint Venant Riemann Froude separación rarefacción expansión fluido',en:'shallow water opposing current collision hydraulic bore Saint Venant Riemann Froude separation rarefaction flow'},
  'heat-witness':{es:'calor temperatura difusión térmica conducción física',en:'heat temperature thermal diffusion conduction physics'},
 },
 'spatial-asset-engine':{
  'material-light':{es:'iluminación luz rugosidad material render reflejos mezcla luces lineal radiancia',en:'lighting light roughness material render reflections relighting radiance linear mixing'},
  'mesh-budget':{es:'malla geometría triángulos detalle lod presupuesto 3d',en:'mesh geometry triangles detail lod budget 3d'},
  'spatial-scanner-title':{es:'cámara objeto 3d geometría escáner modelo cebra líneas reflexión normales superficie',en:'camera object 3d geometry scanner model zebra reflection lines normals surface'},
  'spatial-sections':{es:'sección corte transversal malla geometría 3d',en:'section cross section mesh geometry 3d'},
  'lens-bench':{es:'lente enfoque óptico distancia profundidad nitidez cámara aberración difracción diafragma',en:'lens optical focus distance depth sharpness camera aberration diffraction aperture'},
  'perspective-lab':{es:'perspectiva distancia cámara focal zoom dolly acercamiento alejamiento compresión perspectiva proyección lente',en:'perspective camera distance focal length dolly zoom compression projection lens'},
  'focus-rack':{es:'foco enfoque cinematográfico lente profundidad campo cámara campo luz reenfoque computacional pupila',en:'focus rack cinematic lens depth field camera light field computational refocus pupil'},
  'surface-relief':{es:'relieve adoquín piedra geometría altura desplazamiento bump sombras superficie',en:'relief cobblestone stone geometry height displacement bump shadows surface'},
  'feature-edge-lab':{es:'aristas normales ángulo diedro geometría topología bordes abiertos malla',en:'feature edges normals dihedral angle geometry topology open boundaries mesh'},
  'two-point-diffraction':{es:'Rayleigh Sparrow Airy dos puntos fuentes resolución difracción apertura diafragma',en:'Rayleigh Sparrow Airy two point sources resolution diffraction aperture pupil'},
  'scene-linear-relight':{es:'mezcla luces lineal radiancia potencia izquierda derecha Cycles relighting',en:'scene linear light mix radiance relighting left right power Cycles'},
  'texture-filtering':{es:'textura suelo piso muestreo mipmap anisotrópico aliasing nitidez perspectiva',en:'texture floor sampling mipmap anisotropic aliasing sharpness perspective'},
 },
};
export type ExperimentSearchResult={
 projectId:CaseId;projectTitle:string;anchor:string;kind:ExperimentKind;label:string;href:string;localizedHref:string;score:number;
};
/** NFKD handles marks, full-width characters and compatibility ligatures.
 * Keep Unicode letters/numbers, treat punctuation/hyphens as spaces. */
export function normalizeExperimentText(text:string):string{
 return text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
}
type Field={phrase:string;words:ReadonlySet<string>;exact:number;prefix:number};
const field=(text:string,exact:number,prefix:number):Field=>{
 const phrase=normalizeExperimentText(text);return {phrase,words:new Set(phrase.split(' ').filter(Boolean)),exact,prefix};
};
type Indexed={item:Omit<ExperimentSearchResult,'score'>;fields:Field[];ordinal:number};
function build(locale:CaseLocale):Indexed[]{
 const out:Indexed[]=[];
 const other=locale==='es'?'en':'es';
 for(const p of experimentIndex){
  const c=featuredCases.find(x=>x.id===p.id);
  if(!c)throw new Error('Experiment project missing registered case');
  // Anchor maps are explicit and case-sensitive. No user input forms a route.
  for(const [anchor,kind,label] of p.entries){
   const aliases=(keywords[p.id] as Record<string,SearchCopy>)[anchor];
   if(!aliases)throw new Error('Missing explicit experiment keywords');
   out.push({item:{projectId:p.id,projectTitle:c.title,anchor,kind,label:label[locale],href:experimentHref(p.id,anchor),localizedHref:localizedExperimentHref(p.id,anchor,locale)},ordinal:out.length,
     fields:[field(label[locale],12,8),field(aliases[locale],10,6),field(anchor,5,3),field(c.title,4,2),field(p.title[locale],4,2),field(p.hint[locale],2,1),field(label[other],11,7),field(aliases[other],9,5),field(p.title[other],3,1),field(p.hint[other],2,1)]});
  }
 }
 return out;
}
const catalogues:Record<CaseLocale,Indexed[]>={es:build('es'),en:build('en')};
/** AND across normalized unique query tokens; exact matches beat prefixes.
 * Strong per-entry label/curated aliases rank above project context.
 * Equal scores preserve original catalogue order. */
export function searchExperiments(query:string,locale:CaseLocale,filter:ExperimentFilter='all'):ExperimentSearchResult[]{
 const tokens=[...new Set(normalizeExperimentText(query).split(' ').filter(Boolean))];
 const phrase=tokens.join(' ');
 const matches:{item:ExperimentSearchResult;ordinal:number}[]=[];
 for(const {item,fields,ordinal} of catalogues[locale]){
  if(filter!=='all'&&item.kind!==filter)continue;
  let score=0,miss=false;
  for(const token of tokens){
   let best=0;
   for(const f of fields){
    if(f.words.has(token))best=Math.max(best,f.exact);
    else if([...f.words].some(w=>w.startsWith(token)))best=Math.max(best,f.prefix);
   }
   if(!best){miss=true;break}
   score+=best;
  }
  if(miss)continue;
  if(phrase){if(fields[0].phrase===phrase)score+=18;
   else if((' '+fields[0].phrase+' ').includes(' '+phrase+' '))score+=8;
   else if(fields[0].phrase.startsWith(phrase))score+=4;
  }
  matches.push({item:{...item,score},ordinal});
 }
 matches.sort((a,b)=>b.item.score-a.item.score||a.ordinal-b.ordinal);
 return matches.map(x=>x.item);
}

