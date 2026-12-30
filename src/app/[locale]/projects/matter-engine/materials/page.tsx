import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import MatterTopicShell,{TopicSectionNav} from '../MatterTopicShell';
import {matterTopicMetadata} from '@/features/observable/matterTopicMetadata';
import { ThinFilmLab } from '@/features/observable/ThinFilmLab';
import { FilmLevelingLab } from '@/features/observable/FilmLevelingLab';
import { PhotoelasticContactLab } from '@/features/observable/PhotoelasticContactLab';
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{return matterTopicMetadata((await params).locale==='es'?'es':'en','materials');}
export default async function Page({params}:Props){
 const locale=(await params).locale==='es'?'es':'en';setRequestLocale(locale);
 const step=(anchor:string)=><TopicSectionNav locale={locale} id="materials" anchor={anchor}/>;
 return <MatterTopicShell locale={locale} id="materials">
  <ThinFilmLab locale={locale} afterFilm={<>{step("thin-film-lab")}<FilmLevelingLab locale={locale}/>{step("film-leveling-lab")}</>}/>
  {step("photoelastic-disk-lab")}
  <PhotoelasticContactLab locale={locale}/>
  {step("photoelastic-contact-lab")}
 </MatterTopicShell>;
}
