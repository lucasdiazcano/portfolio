import { setRequestLocale } from 'next-intl/server';
import ResearchEngineCase from '../ResearchEngineCase';
import { getFeaturedCase } from '@/features/observable/caseRegistry';
import type { Metadata } from 'next';
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({params}:Props):Promise<Metadata> {
  const locale=(await params).locale==='es'?'es':'en';
  const item=getFeaturedCase('spatial-asset-engine');
  const base='https://www.lucasdiazcano.com';
  return {title:item.title+' | Lucas Díaz Cano',description:item.summary[locale],alternates:{canonical:base+'/'+locale+item.route,languages:{es:base+'/es'+item.route,en:base+'/en'+item.route,'x-default':base+'/en'+item.route}}};
}
export default async function Page({params}:Props) {
  const locale=(await params).locale==='es'?'es':'en';
  setRequestLocale(locale);
  return <ResearchEngineCase locale={locale} kind="spatial" />;
}
