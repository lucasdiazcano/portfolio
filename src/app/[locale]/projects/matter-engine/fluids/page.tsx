import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import MatterTopicShell,{TopicSectionNav} from '../MatterTopicShell';
import {matterTopicMetadata} from '@/features/observable/matterTopicMetadata';
import { MatterLiveLab } from '@/features/observable/MatterLiveLab';
import { CapillaryWaveLab } from '@/features/observable/CapillaryWaveLab';
import { RotatingWaterLab } from '@/features/observable/RotatingWaterLab';
import { ShallowCurrentLab } from '@/features/observable/ShallowCurrentLab';
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{return matterTopicMetadata((await params).locale==='es'?'es':'en','fluids');}
export default async function Page({params}:Props){
 const locale=(await params).locale==='es'?'es':'en';setRequestLocale(locale);
 const step=(anchor:string)=><TopicSectionNav locale={locale} id="fluids" anchor={anchor}/>;
 return <MatterTopicShell locale={locale} id="fluids">
  <MatterLiveLab locale={locale}/>
  {step("matter-live-lab")}
  <CapillaryWaveLab locale={locale} afterCapillary={step("capillary-wave-lab")} afterDepth={step("finite-depth-wave-lab")}/>
  {step("viscous-wave-lab")}
  <ShallowCurrentLab locale={locale}/>
  {step("shallow-current-lab")}
  <RotatingWaterLab locale={locale}/>
  {step("rotating-water-lab")}
 </MatterTopicShell>;
}
