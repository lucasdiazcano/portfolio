import type { Metadata } from 'next';
import {portfolioShareMetadata} from './shareMetadata';
import {getMatterTopic,MATTER_EXPLORE,matterTopicPath,type MatterTopicId} from './matterTopics';
import type {CaseLocale} from './caseRegistry';

export function matterTopicMetadata(locale:CaseLocale,id?:MatterTopicId):Metadata{
 const es=locale==='es',topic=id?getMatterTopic(id):null;
 const title=(topic?.title[locale]??(es?'Explorar el laboratorio':'Explore the laboratory'))+' | Matter Engine · Lucas Díaz Cano';
 const description=topic?.description[locale]??(es?'Archivo visual de experimentos de Matter Engine. Elegí fluidos, calor, luz, materiales o movimiento y abrí únicamente ese conjunto de modelos.':'A visual archive of Matter Engine experiments. Choose fluids, heat, light, materials or motion and open only that collection of models.');
 const path=id?matterTopicPath(id):MATTER_EXPLORE,url=(lang:CaseLocale)=>'https://www.lucasdiazcano.com/'+lang+path;
 const base=portfolioShareMetadata('matter',locale);
 return {...base,title,description,alternates:{canonical:url(locale),languages:{en:url('en'),es:url('es'),'x-default':url('en')}},
  openGraph:{...base.openGraph,title,description,url:url(locale)},twitter:{...base.twitter,title,description}};
}
