import { setRequestLocale } from 'next-intl/server';
import ResearchEngineCase, { ResearchEngineIntro } from '../ResearchEngineCase';
import Image from 'next/image';
import type { CaseLocale } from '@/features/observable/caseRegistry';
import spatial from '@/features/observable/Observable.module.css';
import styles from '../Casebook.module.css';
import { MatterLiveLab } from '@/features/observable/MatterLiveLab';
import { ThermalEffusivityLab } from '@/features/observable/ThermalEffusivityLab';
import { ThermalSchlierenLab } from '@/features/observable/ThermalSchlierenLab';
import { HeatWitness } from '@/features/observable/HeatWitness';
import { CausticLab } from '@/features/observable/CausticLab';
import { FrustratedTirLab } from '@/features/observable/FrustratedTirLab';
import { SnellWindowLab } from '@/features/observable/SnellWindowLab';
import { MetamerismLab } from '@/features/observable/MetamerismLab';
import { CapillaryWaveLab } from '@/features/observable/CapillaryWaveLab';
import { DopplerAcousticLab } from '@/features/observable/DopplerAcousticLab';
import { PoissonSpotLab } from '@/features/observable/PoissonSpotLab';
import { PoissonCoherenceLab } from '@/features/observable/PoissonCoherenceLab';
import { BrownianTrapLab } from '@/features/observable/BrownianTrapLab';
import { ThinFilmLab } from '@/features/observable/ThinFilmLab';
import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import type { Metadata } from 'next';
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({params}:Props):Promise<Metadata> {
  return portfolioShareMetadata('matter', (await params).locale);
}
function ThinFilmEvidencePlate({ locale }: { locale: CaseLocale }) {
  const es = locale === 'es';
  return (
    <figure className={styles.matterEvidencePlate}>
      <div className={styles.matterEvidenceImage}>
        <span className={styles.matterEvidenceStamp}>{es ? 'MODELO ÓPTICO · VISTA DE REFERENCIA' : 'OPTICAL MODEL · REFERENCE VIEW'}</span>
        <Image src="/observable/thin-film-reference.webp" width={640} height={470}
          loading="eager" unoptimized
          alt={es ? 'Esfera de película delgada con bandas iridiscentes de interferencia espectral.' : 'Thin-film sphere with iridescent spectral interference bands.'} />
      </div>
      <figcaption className={styles.matterEvidenceCaption}>
        <div>
          <p className={styles.mono}>{es ? '380–780 nm / 81 muestras' : '380–780 nm / 81 samples'}</p>
          <strong>{es ? 'El espesor transforma la luz.' : 'Thickness transforms light.'}</strong>
          <small>{es ? 'Imagen calculada por el laboratorio óptico del portfolio, independiente de Matter Engine.' : 'Computed by the portfolio’s optics laboratory, independent of Matter Engine.'}</small>
        </div>
        <a href="#thin-film-lab">{es ? 'Cambiar el espesor' : 'Change the thickness'} <span aria-hidden="true">↓</span></a>
      </figcaption>
    </figure>
  );
}

export default async function Page({params}:Props) {
  const locale=(await params).locale==='es'?'es':'en';
  setRequestLocale(locale);
  return (
    <ResearchEngineCase locale={locale} kind="matter">
      <header className={spatial.detailHero}><ResearchEngineIntro locale={locale} kind="matter" /><ThinFilmEvidencePlate locale={locale} /></header>
      <MatterLiveLab locale={locale} />
      <BrownianTrapLab locale={locale}/>
      <HeatWitness locale={locale} />
      <ThermalEffusivityLab locale={locale}/>
      <ThermalSchlierenLab locale={locale}/>
      <ThinFilmLab locale={locale}/>
      <MetamerismLab locale={locale}/>
      <CausticLab locale={locale}/>
      <SnellWindowLab locale={locale}/>
      <FrustratedTirLab locale={locale}/>
      <CapillaryWaveLab locale={locale}/>
      <DopplerAcousticLab locale={locale}/>
      <PoissonSpotLab locale={locale}/>
      <PoissonCoherenceLab locale={locale}/>
    </ResearchEngineCase>
  );
}
