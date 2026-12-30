import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import MatterTopicShell,{TopicSectionNav} from '../MatterTopicShell';
import {matterTopicMetadata} from '@/features/observable/matterTopicMetadata';
import { HeatWitness } from '@/features/observable/HeatWitness';
import { LorenzConvectionLab } from '@/features/observable/LorenzConvectionLab';
import { ThermalEffusivityLab } from '@/features/observable/ThermalEffusivityLab';
import { ThermalSchlierenLab } from '@/features/observable/ThermalSchlierenLab';
import { ThermalMirageLab } from '@/features/observable/ThermalMirageLab';
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{return matterTopicMetadata((await params).locale==='es'?'es':'en','heat');}
export default async function Page({params}:Props){
 const locale=(await params).locale==='es'?'es':'en';setRequestLocale(locale);
 const step=(anchor:string)=><TopicSectionNav locale={locale} id="heat" anchor={anchor}/>;
 return <MatterTopicShell locale={locale} id="heat">
  <HeatWitness locale={locale}/>
  {step("heat-witness")}
  <LorenzConvectionLab locale={locale}/>
  {step("lorenz-convection-lab")}
  <ThermalEffusivityLab locale={locale}/>
  {step("thermal-effusivity-lab")}
  <ThermalSchlierenLab locale={locale}/>
  {step("thermal-schlieren-lab")}
  <ThermalMirageLab locale={locale}/>
  {step("thermal-mirage-lab")}
 </MatterTopicShell>;
}
