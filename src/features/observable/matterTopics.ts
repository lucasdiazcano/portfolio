import {experimentIndex} from './experimentIndex';
import type {CaseLocale} from './caseRegistry';
import {getExperimentPreview,experimentPreviewPath} from './experimentVisuals';

const matterIndex=experimentIndex.find(p=>p.id==='matter-engine')!;
type MatterAnchor=typeof matterIndex.entries[number][0];
type Copy=Record<CaseLocale,string>;
type Topic={id:string;title:Copy;description:Copy;anchors:readonly MatterAnchor[];extras?:readonly {anchor:string;label:Copy}[]};
export const MATTER_ROOT='/projects/matter-engine';
export const MATTER_EXPLORE=MATTER_ROOT+'/explore';
/** Data-only map. Never import a lab implementation into this registry, catalog or common shell. */
export const matterTopics=[
 {id:'fluids',title:{es:'Fluidos y ondas',en:'Fluids and waves'},description:{es:'Compará el transporte de materia, la respuesta capilar, el movimiento de las partículas y el encuentro de corrientes.',en:'Compare material transport, capillary response, particle motion and colliding currents.'},anchors:['matter-live-lab','capillary-wave-lab','finite-depth-wave-lab','viscous-wave-lab','shallow-current-lab']},
 {id:'heat',title:{es:'Calor y convección',en:'Heat and convection'},description:{es:'Seguí la difusión del calor, el nacimiento de la convección, el contacto térmico y cómo los gradientes de aire desvían la luz.',en:'Follow heat diffusion, convection onset, thermal contact and the way air gradients bend light.'},anchors:['heat-witness','lorenz-convection-lab','thermal-effusivity-lab','thermal-schlieren-lab','thermal-mirage-lab']},
 {id:'light',title:{es:'Luz y refracción',en:'Light and refraction'},description:{es:'Compará espectros, reflejos, cáusticas y difracción en experimentos ópticos calculados.',en:'Compare spectra, reflections, caustics and diffraction in computed optical experiments.'},anchors:['metamerism-lab','caustic-lab','snell-window-lab','frustrated-tir-lab','poisson-spot-lab','coherence-lab'],extras:[{anchor:'moving-caustic-lab',label:{es:'Cáusticas en movimiento',en:'Moving caustics'}}]},
 {id:'materials',title:{es:'Materiales bajo la luz',en:'Materials under light'},description:{es:'Explorá el espesor óptico de una película líquida y las tensiones mecánicas que revela la luz polarizada.',en:'Explore the optical thickness of a liquid film and the mechanical stresses revealed by polarized light.'},anchors:['thin-film-lab','photoelastic-disk-lab'],extras:[{anchor:'film-leveling-lab',label:{es:'Nivelación capilar',en:'Capillary leveling'}},{anchor:'photoelastic-contact-lab',label:{es:'Presión de contacto repartida',en:'Distributed contact pressure'}}]},
 {id:'motion',title:{es:'Movimiento y sonido',en:'Motion and sound'},description:{es:'Medí las trayectorias que genera el movimiento browniano y el cambio de frecuencia de una fuente acústica móvil.',en:'Measure Brownian trajectories and the changing frequency of a moving acoustic source.'},anchors:['brownian-trap-lab','brownian-exposure','doppler-acoustic-lab'],extras:[{anchor:'doppler-audition-lab',label:{es:'Escuchar el Doppler',en:'Audition the Doppler effect'}}]},
] as const satisfies readonly Topic[];
export type MatterTopicId=typeof matterTopics[number]['id'];
export function getMatterTopic(id:MatterTopicId):Topic {return matterTopics.find(t=>t.id===id)!;}
export const matterTopicPath=(id:MatterTopicId)=>`${MATTER_ROOT}/${id}`;
export const matterTopicCount=matterIndex.entries.length;
export function matterEntry(anchor:MatterAnchor){
 const entry=matterIndex.entries.find(e=>e[0]===anchor)!;
 const preview=getExperimentPreview('matter-engine',anchor);
 if(!preview)throw new Error('Missing Matter experiment preview '+anchor);
 return {anchor,label:entry[2],preview:{...preview,path:experimentPreviewPath(preview.file)}};
}
export function matterTopicStops(id:MatterTopicId){
 const topic=getMatterTopic(id),extras=topic.extras??[];
 // Keep supplemental real exhibits in their native relative order.
 const after:Record<string,string>={'moving-caustic-lab':'caustic-lab','film-leveling-lab':'thin-film-lab','photoelastic-contact-lab':'photoelastic-disk-lab','doppler-audition-lab':'doppler-acoustic-lab'};
 return topic.anchors.flatMap(anchor=>[{anchor:stringAnchor(anchor),label:matterEntry(anchor).label},...extras.filter(e=>after[e.anchor]===anchor)]);
}
function stringAnchor(anchor:MatterAnchor):string{return anchor;}
