/** Small data-only anchor registry. Safe in client entry links; no preview or lab modules. */
export const MATTER_ROOT='/projects/matter-engine';
export const MATTER_EXPLORE=MATTER_ROOT+'/explore';
export const matterTopicAnchors={
 fluids:['matter-live-lab','capillary-wave-lab','finite-depth-wave-lab','viscous-wave-lab','shallow-current-lab','rotating-water-lab'],
 heat:['heat-witness','lorenz-convection-lab','thermal-effusivity-lab','thermal-schlieren-lab','thermal-mirage-lab'],
 light:['metamerism-lab','caustic-lab','snell-window-lab','frustrated-tir-lab','poisson-spot-lab','coherence-lab'],
 materials:['thin-film-lab','photoelastic-disk-lab'],
 motion:['brownian-trap-lab','brownian-exposure','brownian-coupling-lab','doppler-acoustic-lab','plate-modes-lab'],
} as const;
export type MatterTopicId=keyof typeof matterTopicAnchors;
export type MatterTopicAnchor=typeof matterTopicAnchors[MatterTopicId][number];
export const matterTopicPath=(id:MatterTopicId)=>`${MATTER_ROOT}/${id}`;
const topicsByAnchor=new Map<string,MatterTopicId>();
for(const id of Object.keys(matterTopicAnchors) as MatterTopicId[]){
 for(const anchor of matterTopicAnchors[id]){
  if(topicsByAnchor.has(anchor))throw new Error('Duplicate focused Matter anchor: '+anchor);
  topicsByAnchor.set(anchor,id);
 }
}
/** Match only an exact registered experiment anchor; never infer from a query or prefix. */
export function focusedMatterTopic(anchor:string):MatterTopicId|undefined{return topicsByAnchor.get(anchor);}
