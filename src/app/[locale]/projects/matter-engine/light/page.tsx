import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import MatterTopicShell,{TopicSectionNav} from '../MatterTopicShell';
import {matterTopicMetadata} from '@/features/observable/matterTopicMetadata';
import { MetamerismLab } from '@/features/observable/MetamerismLab';
import { CausticLab } from '@/features/observable/CausticLab';
import { MovingCausticLab } from '@/features/observable/MovingCausticLab';
import { SnellWindowLab } from '@/features/observable/SnellWindowLab';
import { FrustratedTirLab } from '@/features/observable/FrustratedTirLab';
import { PoissonSpotLab } from '@/features/observable/PoissonSpotLab';
import { PoissonCoherenceLab } from '@/features/observable/PoissonCoherenceLab';
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{return matterTopicMetadata((await params).locale==='es'?'es':'en','light');}
export default async function Page({params}:Props){
 const locale=(await params).locale==='es'?'es':'en';setRequestLocale(locale);
 const step=(anchor:string)=><TopicSectionNav locale={locale} id="light" anchor={anchor}/>;
 return <MatterTopicShell locale={locale} id="light">
  <MetamerismLab locale={locale}/>
  {step("metamerism-lab")}
  <CausticLab locale={locale}/>
  {step("caustic-lab")}
  <MovingCausticLab locale={locale}/>
  {step("moving-caustic-lab")}
  <SnellWindowLab locale={locale}/>
  {step("snell-window-lab")}
  <FrustratedTirLab locale={locale}/>
  {step("frustrated-tir-lab")}
  <PoissonSpotLab locale={locale}/>
  {step("poisson-spot-lab")}
  <PoissonCoherenceLab locale={locale}/>
  {step("coherence-lab")}
 </MatterTopicShell>;
}
