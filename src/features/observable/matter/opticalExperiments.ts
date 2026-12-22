/** Explicit opt-in; the unqualified home remains byte-for-byte on its old material path. */
export type MatterExperiment = Readonly<{
  mode: 'off' | 'plasma' | 'schlieren' | 'both';
  species?: number;
  schlierenGain: 0 | 1 | 36;
}>;
export const NO_MATTER_EXPERIMENT: MatterExperiment = Object.freeze({mode:'off',schlierenGain:0});

const elements=['h','na','ne','hg','he','ar'] as const;
export function readMatterExperiment(search:string):MatterExperiment{
  const query=new URLSearchParams(search);
  const value=query.get('materia');
  if(value!=='plasma'&&value!=='schlieren'&&value!=='ambos')return NO_MATTER_EXPERIMENT;
  const requested=query.get('elemento')?.toLowerCase();
  const species=elements.findIndex(name=>name===requested);
  return {
    mode:value==='ambos'?'both':value,
    species:species<0?undefined:species,
    schlierenGain:value==='plasma'?0:query.get('escala')==='fisica'?1:36,
  };
}
