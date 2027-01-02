// The LAB terminal links only to the actual bilingual portfolio catalogue.
import {featuredCases,type CaseLocale} from '../../../../../features/observable/caseRegistry';
import {usePipBoyStore,type PortfolioProject,type PipBoyStore} from '../store/usePipBoyStore';
export const caseLocale=(locale:string):CaseLocale=>locale==='es'?'es':'en';
export function labCase(project:PortfolioProject|null|undefined){
 return project?.labId?featuredCases.find(c=>c.id===project.labId):undefined;
}
export function labProjects(locale:string):PortfolioProject[]{
 const l=caseLocale(locale);
 return featuredCases.map(c=>({id:`lab-${c.id}`,labId:c.id,title:c.title,description:c.summary[l],sector:c.thesis[l],client:c.status[l],location:'',technologies:c.facts.map(([label,value])=>`${label[l]}: ${value}`)}));
}
export function labRoute(project:PortfolioProject|null|undefined,locale:string){
 const c=labCase(project);return c?`/${caseLocale(locale)}${c.route}`:null;
}
export function labVisitPath(state:Pick<PipBoyStore,'currentTab'|'isViewingDetail'|'projects'|'selectedItemIndex'>,locale:string){
 return state.currentTab==='PROJECTS'&&state.isViewingDetail?labRoute(state.projects[state.selectedItemIndex],locale):null;
}
/** Only a deliberate Visit activation reaches a known local route. Selection,
 * open/back, page changes, and physical knobs do not invoke this action. */
export function visitSelectedLab(locale:string){
 const path=labVisitPath(usePipBoyStore.getState(),locale);
 if(!path||typeof window==='undefined')return false;
 window.location.assign(path);return true;
}
export function careerBoundary(projects:readonly PortfolioProject[]){
 const i=projects.findIndex(p=>!!labCase(p));return i<0?undefined:i;
}

// Default to the validated catalogue; explicit original and malformed overrides
// conservatively retain the three career records.
export function labDirectoryEnabled(search:string){
 const modes=new URLSearchParams(search).getAll('pipboyLab');
 return modes.length===0||(modes.length===1&&modes[0]==='detail');
}
