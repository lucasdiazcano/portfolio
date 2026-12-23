import { setRequestLocale } from 'next-intl/server';
import ResearchEngineCase from '../ResearchEngineCase';
import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import type { Metadata } from 'next';
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({params}:Props):Promise<Metadata> {
  return portfolioShareMetadata('spatial', (await params).locale);
}
export default async function Page({params}:Props) {
  const locale=(await params).locale==='es'?'es':'en';
  setRequestLocale(locale);
  return <ResearchEngineCase locale={locale} kind="spatial" />;
}
