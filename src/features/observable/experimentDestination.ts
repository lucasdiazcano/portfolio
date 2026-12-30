import {getFeaturedCase,type CaseId,type CaseLocale} from './caseRegistry';
import {focusedMatterTopic,matterTopicPath} from './matterTopicRoutes';
/** Discovery targets are distinct from canonical full-case identity. Existing
 * non-Matter and unregistered anchors retain their original destination. */
export function experimentHref(project:CaseId,anchor:string):string{
 const topic=project==='matter-engine'?focusedMatterTopic(anchor):undefined;
 return (topic?matterTopicPath(topic):getFeaturedCase(project).route)+'#'+anchor;
}
export function localizedExperimentHref(project:CaseId,anchor:string,locale:CaseLocale):string{
 return '/'+locale+experimentHref(project,anchor);
}
