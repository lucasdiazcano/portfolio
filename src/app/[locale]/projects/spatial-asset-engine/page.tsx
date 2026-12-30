import { setRequestLocale } from 'next-intl/server';
import ResearchEngineCase, { ResearchEngineIntro } from '../ResearchEngineCase';
import { CaseSectionNav } from '../CaseJourney';
import { SpatialScan } from '@/features/observable/SpatialScan';
import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import type { Metadata } from 'next';
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({params}:Props):Promise<Metadata> {
  return portfolioShareMetadata('spatial', (await params).locale);
}
export default async function Page({params}:Props) {
  const locale=(await params).locale==='es'?'es':'en';
  setRequestLocale(locale);
  return (
    <ResearchEngineCase locale={locale} kind="spatial">
      <SpatialScan locale={locale} intro={<ResearchEngineIntro locale={locale} kind="spatial" />} navigation={{"spatial-scanner-title": <CaseSectionNav variant="spatial" locale={locale} anchor="spatial-scanner-title" />, "feature-edge-lab": <CaseSectionNav variant="spatial" locale={locale} anchor="feature-edge-lab" />, "spatial-sections": <CaseSectionNav variant="spatial" locale={locale} anchor="spatial-sections" />, "lens-bench": <CaseSectionNav variant="spatial" locale={locale} anchor="lens-bench" />, "two-point-diffraction": <CaseSectionNav variant="spatial" locale={locale} anchor="two-point-diffraction" />, "mesh-budget": <CaseSectionNav variant="spatial" locale={locale} anchor="mesh-budget" />, "material-light": <CaseSectionNav variant="spatial" locale={locale} anchor="material-light" />, "scene-linear-relight": <CaseSectionNav variant="spatial" locale={locale} anchor="scene-linear-relight" />, "focus-rack": <CaseSectionNav variant="spatial" locale={locale} anchor="focus-rack" />, "perspective-lab": <CaseSectionNav variant="spatial" locale={locale} anchor="perspective-lab" />, "texture-filtering": <CaseSectionNav variant="spatial" locale={locale} anchor="texture-filtering" />, "surface-relief": <CaseSectionNav variant="spatial" locale={locale} anchor="surface-relief" />}} />
    </ResearchEngineCase>
  );
}
