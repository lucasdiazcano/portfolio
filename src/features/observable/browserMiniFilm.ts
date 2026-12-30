// Public, reviewed visual recipes built from the portfolio's public models.
// This is a local visual preview, not an open-domain language model.
import { benchMetrics, traceBenchRay, lensSurfaces, lensBench } from './lensBench';
import { paintDiffraction } from './browserDiffractionVisual';
import { paintBrownian } from './browserBrownianVisual';
import { paintThermal } from './browserThermalVisual';
import { paintMirage } from './browserMirageVisual';
import { paintRackFilm, type RackFrames } from './browserRackVisual';
export type Topic='perception'|'focus'|'diffraction'|'brownian'|'thermal'|'mirage'|'rack';
export type Layout='wide'|'vertical';
export type MiniPlan={topic:Topic;layout:Layout;variation:number;title:string;beats:readonly (readonly [string,string])[];source:string;sources?:readonly {title:string;url:string}[]};
const recipes={
 perception:{title:'Why context changes what you see',source:'https://web.mit.edu/9.35/www/archives/2020/vision/papers/lightness_review.pdf',beats:[
 ['Two identical samples','Look at the two gray patches. Which seems brighter?'],
 ['A shadow changes context','The surrounding checkerboard suggests different illumination.'],
 ['Isolate the samples','Remove the surrounding image while preserving both sampled colors.'],
 ['Connect them','A bridge with the same gray reveals their equality.'],
 ['Compare the numbers','Both samples are RGB 95, 95, 95 in the decoded film.'],
 ['Restore the scene','Perceived lightness depends on context as well as the local image.']]},
 focus:{title:'How a lens brings light to focus',source:'https://openstax.org/books/university-physics-volume-3/pages/2-4-thin-lenses',beats:[
 ['Parallel light enters glass','A distant source sends nearly parallel rays into the lens.'],
 ['Bending at two surfaces','At each air–glass boundary, refraction changes the ray direction.'],
 ['Move the sensor','Away from focus, the converging rays hit different positions.'],
 ['Find the smallest spot','Moving the sensor toward the minimum RMS spot brings the image into focus.'],
 ['Change the aperture','A smaller opening excludes marginal rays and reduces geometric blur.'],
 ['A real optical tradeoff','The best sensor position depends on aperture; diffraction is outside this model.']]},
 diffraction:{title:'Why light makes bright and dark bands',source:'https://openstax.org/books/university-physics-volume-3/pages/4-3-double-slit-diffraction',beats:[
 ['A narrow opening','Coherent light spreads after passing through a narrow slit, producing a broad diffraction lobe.'],
 ['Width controls diffraction','Narrow the opening and the central lobe widens. The first dark direction satisfies a sin θ = λ.'],
 ['Open a second slit','Both openings transmit the same coherent wave. The fields add before intensity is measured.'],
 ['Bright and dark fringes','Increase the slit separation: adjacent fringes crowd closer together under the same broad envelope.'],
 ['Wavelength changes the pattern','Longer wavelengths spread the fringes and the diffraction envelope.'],
 ['One pattern, two scales','Slit width sets the broad envelope; slit separation sets fringe spacing. This is the far-field angular model.']]},
 brownian:{title:'The physics of Brownian motion',source:'https://doi.org/10.1002/andp.19053220806',sources:[{title:'Brown (1828)',url:'https://doi.org/10.1080/14786442808674769'},{title:'Perrin (1909)',url:'https://doi.org/10.1051/radium:01909006012035300'},{title:'Optical tweezers (1986)',url:'https://doi.org/10.1364/OL.11.000288'},{title:'Trap calibration (2004)',url:'https://doi.org/10.1063/1.1645654'}],beats:[
 ['A bead that never stands still','In 1827 Robert Brown observed tiny particles in water moving irregularly. Watch the simulated bead.'],
 ['Random pushes','Thermal fluctuations in the liquid move the bead. A single trajectory wanders unpredictably.'],
 ['A statistical law','Einstein predicted that mean squared displacement grows with time: in two dimensions, MSD = 4Dt.'],
 ['Testing the molecular picture','Perrin tested predictions of Brownian motion, strengthening the evidence for molecules.'],
 ['A restoring force','An ideal harmonic trap limits the spread of the bead without stopping its thermal fluctuations.'],
 ['Temperature changes diffusion','Warmer water gives faster diffusion here. Many trajectories turn random motion into measurable physics.']]},
 thermal:{title:'Why heat spreads',source:'https://doi.org/10.1017/CBO9780511693205.004',sources:[{title:'Fourier (1822)',url:'https://digitalcollections.hkust.edu.hk/Detail/objects/b458351'},{title:'Insulated heat equation',url:'https://ramanujan.math.trinity.edu/rdaileda/teach/s12/m3357/lectures/lecture_2_28_short.pdf'}],beats:[
 ['Heat stored in a plate','A thin solid starts with an uneven temperature. Its edges are insulated and there is no further heating.'],
 ['Heat follows the gradient','Energy conducts from warmer regions toward cooler ones. The arrows show actual modeled heat flux, not moving material.'],
 ['The insulated boundary','No heat crosses the edges. The spatial mean stays at 30°C while the temperature field redistributes.'],
 ['Fine structure fades first','Shorter-wavelength temperature modes decay faster. Broad gradients survive much longer.'],
 ['The rate is measurable','The root-mean-square temperature contrast decreases as diffusion smooths the entire field.'],
 ['Approaching equilibrium','Temperature approaches the conserved mean. The physical timeline is compressed into one minute.']]},
 mirage:{title:'Why hot roads look wet',source:'https://rmf.smf.mx/ojs/index.php/rmf/article/view/6057',sources:[{title:'Mirage ray optics',url:'https://opg.optica.org/ao/abstract.cfm?uri=ao-54-4-b170'}],beats:[
 ['A road with no mirror','In a uniform atmosphere, rays travel straight. The distant sign has one upright image.'],
 ['The hot boundary layer','Heating a thin layer near the ground lowers its refractive index. Light bends through the gradient.'],
 ['A returning ray','Some rays turn above the surface. Rays striking the ground terminate; the road is not a mirror.'],
 ['Two paths, one landmark','A direct and a returning path can reach the same sign. The lower image is inverted by the ray mapping.'],
 ['Cooling removes the illusion','As the refractive-index gradient weakens, the returning path can no longer reach the landmark.'],
 ['Compare the two atmospheres','Same source and camera. Only the prescribed temperature profile changes the image.']]},
 rack:{title:'Changing focus after capture',source:'https://graphics.stanford.edu/papers/lfcamera/',sources:[{title:'Light field rendering (1996)',url:'https://graphics.stanford.edu/papers/light/'}],beats:[
 ['A foreground detail in focus','The lens is sharpest near the selected focus plane. The rear dial is farther away.'],
 ['Sample the circular pupil','Thirty-two native pinhole views sample the same scene through different pupil positions.'],
 ['Move the focus plane','Align the views for a new distance, then sum their radiance. A two-second rack brings the rear detail forward in focus.'],
 ['The rear detail','The sharp region shifts toward the back of the camera. The scene and exposure remain fixed.'],
 ['Rack back to the lens','Reverse the same computed frames. Nothing moves except the plane of focus.'],
 ['One capture, different focus','Near and far views come from the same sampled pupil. Finite sampling can soften details.']]}
} as const;
export function miniPlan(prompt:string,layout:Layout,variation:number):MiniPlan{
 if(typeof prompt!=='string'||prompt.length>180||!prompt.trim()||/https?:|[<>\\;{}]/.test(prompt))throw new Error('unsupported');
 if(layout!=='wide'&&layout!=='vertical'||!Number.isFinite(variation)||variation<0||variation>1)throw new Error('invalid settings');
 const q=prompt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/^¿/,'').replace(/[?]$/,'').replace(/\s+/g,' ');
 const vision=['why do two gray patches look different','why do two grey patches look different','why do identical gray squares look different','how does context change perceived lightness','por que los dos grises parecen distintos','por que dos grises iguales se ven distintos','como cambia el contexto la percepcion'].includes(q);
 const focus=['how does a lens focus light','how does a camera focus','why does a camera need to focus','how does focus work','como enfoca una lente','como enfoca una camara','por que una lente enfoca la luz'].includes(q);
 const diffraction=['why does light make fringes','how does double slit interference work','why does light form bright and dark bands','por que la luz forma franjas','como funciona la interferencia de doble rendija','por que la luz forma bandas claras y oscuras'].includes(q);
 const brownian=['what is brownian motion','why do particles move randomly in water','how does brownian motion work','que es el movimiento browniano','como funciona el movimiento browniano','por que se mueven las particulas en el agua'].includes(q);
 const thermal=['why does heat spread','how does heat conduction work','how does heat diffuse','por que se propaga el calor','como funciona la conduccion termica','como se difunde el calor'].includes(q);
 const mirage=['why do hot roads look wet','how does a thermal mirage work','why do mirages happen','por que parece mojado el asfalto caliente','como funciona un espejismo termico','por que se producen los espejismos'].includes(q);
 const rack=['how does a light field refocus a photograph','how can we refocus after capture','how does a focus rack work','como reenfoca un campo de luz','como reenfocar despues de capturar','como funciona el cambio de enfoque'].includes(q);
 if(Number(vision)+Number(focus)+Number(diffraction)+Number(brownian)+Number(thermal)+Number(mirage)+Number(rack)!==1)throw new Error('unsupported');
 const topic=vision?'perception':focus?'focus':diffraction?'diffraction':brownian?'brownian':thermal?'thermal':mirage?'mirage':'rack';return {topic,layout,variation,...recipes[topic]};
}
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
type Rect={x:number;y:number;w:number;h:number};
const C={bg:'#08131f',ink:'#e7f3fd',sub:'#aac3d4',accent:'#e8c48b',teal:'#78dce5',panel:'#102333'};
function round(ctx:CanvasRenderingContext2D,r:Rect,fill:string){ctx.fillStyle=fill;ctx.strokeStyle='#2b485c';ctx.lineWidth=1.2;ctx.beginPath();ctx.roundRect(r.x,r.y,r.w,r.h,10);ctx.fill();ctx.stroke();}
function text(ctx:CanvasRenderingContext2D,v:string,x:number,y:number,n:number,color:string=C.ink,weight=500,align:CanvasTextAlign='left'){ctx.fillStyle=color;ctx.font=weight+' '+n+'px system-ui, sans-serif';ctx.textAlign=align;ctx.textBaseline='top';ctx.fillText(v,x,y);}
function wrapped(ctx:CanvasRenderingContext2D,v:string,x:number,y:number,max:number,n:number,color:string=C.ink){let line='';ctx.font='600 '+n+'px system-ui,sans-serif';for(const w of v.split(' ')){const test=line?line+' '+w:w;if(ctx.measureText(test).width>max&&line){text(ctx,line,x,y,n,color,600);y+=n*1.25;line=w}else line=test;}if(line)text(ctx,line,x,y,n,color,600);}
function stroke(ctx:CanvasRenderingContext2D,pts:readonly [number,number][],color:string,width=1.5){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function perception(ctx:CanvasRenderingContext2D,r:Rect,d:Rect,img:HTMLImageElement,beat:number,u:number,variation:number){
 round(ctx,r,C.panel);round(ctx,d,C.panel);
 const scale=Math.min((r.w-20)/900,(r.h-39)/391);const w=900*scale,h=391*scale,x=r.x+(r.w-w)/2,y=r.y+26+(r.h-36-h)/2;
 const A:[number,number]=[x+250*scale,y+299*scale],B:[number,number]=[x+540*scale,y+241*scale];
 ctx.drawImage(img,x,y,w,h);const maxContext=.7+.3*variation;
 const fade=beat===0?0:beat===1?(1-maxContext)*smooth(u):beat===2?smooth(u):beat===3||beat===4?1:1-smooth(u);
 if(fade>0){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);for(const p of [A,B])ctx.rect(p[0]-30*scale,p[1]-18*scale,60*scale,36*scale);ctx.clip('evenodd');ctx.globalAlpha=fade;ctx.fillStyle='#808080';ctx.fillRect(x,y,w,h);ctx.restore();}
 if(beat===3){const z=smooth(u);stroke(ctx,[A,[A[0]+(B[0]-A[0])*z,A[1]+(B[1]-A[1])*z]],'#5f5f5f',28*scale);}
 for(const [i,p] of [A,B].entries()){ctx.strokeStyle=C.accent;ctx.setLineDash([]);ctx.lineWidth=1.1;ctx.strokeRect(p[0]-30*scale,p[1]-18*scale,60*scale,36*scale);if(fade>.4)text(ctx,i?'B':'A',p[0],p[1]+21*scale,Math.max(12,15*scale),C.accent,700,'center');}
 text(ctx,'ACTUAL FILM FRAME · 02:12',r.x+13,r.y+8,12,C.teal,700);
 text(ctx,beat<=1?'SAMPLE COMPARISON':beat<=3?'CONTEXT REMOVAL':'SAMPLED VALUES',d.x+15,d.y+13,13,C.teal,700);
 const sw=Math.min(d.w*.30,d.h*.32,75), yy=d.y+d.h*.27;
 for(const [i,letter] of ['A','B'].entries()){
 const xx=d.x+d.w*(i?0.66:0.19);
 ctx.fillStyle=beat<2?(i?'#333333':'#b9b9b9'):'#808080';ctx.fillRect(xx-sw*.30,yy-sw*.27,sw*1.6,sw*1.54);ctx.fillStyle='#5f5f5f';ctx.fillRect(xx,yy,sw,sw);
 text(ctx,letter,xx+sw/2,yy+sw*1.38,18,C.ink,700,'center');
 }
 text(ctx,beat>=4?'95 · 95 · 95  =  95 · 95 · 95':'Same two sampled grays',d.x+d.w/2,d.y+d.h*.80,Math.min(17,d.w/19),C.accent,600,'center');
}
function optics(ctx:CanvasRenderingContext2D,r:Rect,d:Rect,beat:number,u:number,variation:number){
 round(ctx,r,C.panel);round(ctx,d,C.panel);const a0=6+9*variation;
 const a=beat===4?a0+(3-a0)*smooth(u):beat===5?3+(a0-3)*smooth(u):a0;
 const best=benchMetrics(a,48).best;
 const sensor=beat<=1?58:beat===2?58+(30-58)*smooth(u):beat===3?30+(best-30)*smooth(u):best;
 const m=benchMetrics(a,sensor);text(ctx,'GEOMETRIC RAY TRACE · MM',r.x+13,r.y+9,12,C.teal,700);
 const x0=r.x+25,y0=r.y+r.h*.55,sx=(r.w-45)/104,sy=(r.h-65)/36;
 const p=(x:number,y:number):[number,number]=>[x0+(x+27)*sx,y0-y*sy];
 stroke(ctx,[p(-27,0),p(77,0)],'#476478',1);
 const outline:[number,number][]=[];for(let i=0;i<=50;i++){const h=-15+30*i/50;outline.push(p(lensSurfaces(h)[0],h));}for(let i=50;i>=0;i--){const h=-15+30*i/50;outline.push(p(lensSurfaces(h)[1],h));}
 ctx.beginPath();outline.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();const gr=ctx.createLinearGradient(...p(0,0),...p(10,0));gr.addColorStop(0,'#1a4762');gr.addColorStop(.5,'#afedff88');gr.addColorStop(1,'#163d56');ctx.fillStyle=gr;ctx.fill();ctx.strokeStyle='#a0dbee';ctx.stroke();
 const colors=['#63d8ec','#9eeff0','#e8c48b'];for(let i=0;i<13;i++){const h=a*(i-6)/6,ray=traceBenchRay(h,sensor),pts=[ray.start,ray.entry,ray.exit,ray.end].map(q=>p(...q));const col=colors[i%3];stroke(ctx,pts,col,1.35);const lengths=pts.slice(1).map((q,k)=>Math.hypot(q[0]-pts[k][0],q[1]-pts[k][1]));let pos=(u*1.7+i*.03)%1*lengths.reduce((a,b)=>a+b,0);for(let k=0;k<lengths.length;k++){if(pos<=lengths[k]){const v=pos/lengths[k];ctx.beginPath();ctx.arc(pts[k][0]+v*(pts[k+1][0]-pts[k][0]),pts[k][1]+v*(pts[k+1][1]-pts[k][1]),2.4,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();break;}pos-=lengths[k];}}
 const sxp=lensBench.thickness+sensor;stroke(ctx,[p(sxp,-16),p(sxp,16)],C.accent,2.5);text(ctx,'Sensor',p(sxp,16)[0],r.y+28,12,C.accent,600,'center');text(ctx,'Lens',p(5,-16)[0],r.y+r.h-25,12,C.sub,500,'center');
 text(ctx,'SENSOR SPOT · MAGNIFIED',d.x+14,d.y+13,13,C.teal,700);const cx=d.x+d.w/2,cy=d.y+d.h*.45,R=Math.min(d.w,d.h)*.27;
 ctx.strokeStyle='#35546a';ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.stroke();stroke(ctx,[[cx-R,cy],[cx+R,cy]],'#35546a',1);stroke(ctx,[[cx,cy-R],[cx,cy+R]],'#35546a',1);
 const mag=R/8;for(const hit of m.spots){ctx.fillStyle='#8be8ff';ctx.beginPath();ctx.arc(cx+hit.y*mag,cy+hit.z*mag,1.8,0,Math.PI*2);ctx.fill();}
 text(ctx,'RMS '+m.rms.toFixed(3)+' mm',cx,d.y+d.h*.76,16,C.accent,700,'center');text(ctx,'Aperture '+a.toFixed(1)+' mm · sensor '+sensor.toFixed(1)+' mm',cx,d.y+d.h*.87,Math.min(13,d.w/24),C.sub,500,'center');
}
export function paintMiniFrame(canvas:HTMLCanvasElement,plan:MiniPlan,image:HTMLImageElement|null,frame:number,rack?:RackFrames|null){
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas 2D unavailable');const W=canvas.width,H=canvas.height,portrait=H>W;
 const s=W/(portrait?540:960);ctx.setTransform(s,0,0,s,0,0);const w=W/s,h=H/s;
 const i=Math.min(1439,Math.max(0,Math.floor(frame))),beat=Math.floor(i/240),u=(i%240)/239;
 const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#132638');bg.addColorStop(1,C.bg);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 text(ctx,'DOCUMENTARY LAB / LOCAL VISUAL PREVIEW',24,18,12,C.teal,700);text(ctx,plan.title,24,42,portrait?24:29,C.ink,650);text(ctx,String(beat+1).padStart(2,'0')+'  '+plan.beats[beat][0],24,86,portrait?20:21,C.accent,650);
 const a=portrait?{x:20,y:132,w:w-40,h:350}:{x:24,y:125,w:590,h:302};
 const b=portrait?{x:20,y:496,w:w-40,h:278}:{x:628,y:125,w:308,h:302};
 switch(plan.topic){case 'perception':if(!image)throw new Error('Perception image not loaded');perception(ctx,a,b,image,beat,u,plan.variation);break;case 'focus':optics(ctx,a,b,beat,u,plan.variation);break;case 'diffraction':paintDiffraction(ctx,a,b,beat,u,plan.variation);break;case 'brownian':if(!image)throw new Error('Public Brownian optics image not loaded');paintBrownian(ctx,a,b,plan,image,i);break;case 'thermal':paintThermal(ctx,a,b,plan.variation,i);break;case 'mirage':paintMirage(ctx,a,b,beat,u,plan.variation);break;case 'rack':if(!rack)throw new Error('Pupil frames not prepared');paintRackFilm(ctx,a,b,rack,i);break;default:throw new Error('Unsupported recipe');}
 const y=portrait?800:444;round(ctx,{x:20,y,w:w-40,h:portrait?132:77},'#13283a');wrapped(ctx,plan.beats[beat][1],36,y+13,w-72,portrait?21:19);text(ctx,plan.topic==='perception'?'Public film crop · contextual lightness demonstration':plan.topic==='focus'?'Ideal spherical lens in air · no diffraction model':plan.topic==='brownian'?'Exact Gaussian-step model · 5× slow motion · synthetic optical image':plan.topic==='thermal'?'Analytic insulated plate · false-color model · not thermal imaging':plan.topic==='mirage'?'Idealized dry air · fixed camera · no actual road footage':plan.topic==='rack'?'Sampled geometric optics · fixed exposure · not a calibrated camera':'Far-field angular intensity · phase cue is schematic',36,y+(portrait?94:58),12,C.sub);
 ctx.fillStyle='#28485a';ctx.fillRect(0,h-5,w,5);ctx.fillStyle=C.teal;ctx.fillRect(0,h-5,w*(i+1)/1440,5);ctx.setTransform(1,0,0,1,0,0);
}
