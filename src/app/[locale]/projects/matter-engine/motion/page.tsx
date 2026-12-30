import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import MatterTopicShell,{TopicSectionNav} from '../MatterTopicShell';
import {matterTopicMetadata} from '@/features/observable/matterTopicMetadata';
import { BrownianCouplingLab } from '@/features/observable/BrownianCouplingLab';
import { BrownianTrapLab } from '@/features/observable/BrownianTrapLab';
import { PlateModesLab } from '@/features/observable/PlateModesLab';
import { DopplerAcousticLab } from '@/features/observable/DopplerAcousticLab';
import { DopplerAuditionLab } from '@/features/observable/DopplerAuditionLab';
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{return matterTopicMetadata((await params).locale==='es'?'es':'en','motion');}
export default async function Page({params}:Props){
 const locale=(await params).locale==='es'?'es':'en';setRequestLocale(locale);
 const step=(anchor:string)=><TopicSectionNav locale={locale} id="motion" anchor={anchor}/>;
 return <MatterTopicShell locale={locale} id="motion">
  <BrownianTrapLab locale={locale} afterTrap={step("brownian-trap-lab")}/>
  {step("brownian-exposure")}
  <BrownianCouplingLab locale={locale}/>
  {step("brownian-coupling-lab")}
  <DopplerAcousticLab locale={locale}/>
  {step("doppler-acoustic-lab")}
  <DopplerAuditionLab locale={locale}/>
  {step("doppler-audition-lab")}
  <PlateModesLab locale={locale}/>
  {step("plate-modes-lab")}
 </MatterTopicShell>;
}
