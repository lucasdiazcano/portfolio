import { setRequestLocale } from 'next-intl/server';
import ResearchEngineCase, { ResearchEngineIntro } from '../ResearchEngineCase';
import { MatterExploreCallout } from './MatterTopicShell';
import { CaseSectionNav } from '../CaseJourney';
import Image from 'next/image';
import type { CaseLocale } from '@/features/observable/caseRegistry';
import spatial from '@/features/observable/Observable.module.css';
import styles from '../Casebook.module.css';
import { MatterLiveLab } from '@/features/observable/MatterLiveLab';
import { ThermalEffusivityLab } from '@/features/observable/ThermalEffusivityLab';
import { ThermalSchlierenLab } from '@/features/observable/ThermalSchlierenLab';
import { ThermalMirageLab } from '@/features/observable/ThermalMirageLab';
import { HeatWitness } from '@/features/observable/HeatWitness';
import { LorenzConvectionLab } from '@/features/observable/LorenzConvectionLab';
import { CausticLab } from '@/features/observable/CausticLab';
import { MovingCausticLab } from '@/features/observable/MovingCausticLab';
import { FrustratedTirLab } from '@/features/observable/FrustratedTirLab';
import { SnellWindowLab } from '@/features/observable/SnellWindowLab';
import { MetamerismLab } from '@/features/observable/MetamerismLab';
import { CapillaryWaveLab } from '@/features/observable/CapillaryWaveLab';
import { PlateModesLab } from '@/features/observable/PlateModesLab';
import { DopplerAcousticLab } from '@/features/observable/DopplerAcousticLab';
import { DopplerAuditionLab } from '@/features/observable/DopplerAuditionLab';
import { PoissonSpotLab } from '@/features/observable/PoissonSpotLab';
import { PoissonCoherenceLab } from '@/features/observable/PoissonCoherenceLab';
import { BrownianCouplingLab } from '@/features/observable/BrownianCouplingLab';
import { BrownianTrapLab } from '@/features/observable/BrownianTrapLab';
import { ThinFilmLab } from '@/features/observable/ThinFilmLab';
import { RotatingWaterLab } from '@/features/observable/RotatingWaterLab';
import { ShallowCurrentLab } from '@/features/observable/ShallowCurrentLab';
import { PhotoelasticContactLab } from '@/features/observable/PhotoelasticContactLab';
import { FilmLevelingLab } from '@/features/observable/FilmLevelingLab';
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
      <MatterExploreCallout locale={locale}/>
      <MatterLiveLab locale={locale} />
      <CaseSectionNav variant="matter" locale={locale} anchor="matter-live-lab" />
      <BrownianTrapLab locale={locale} afterTrap={<CaseSectionNav variant="matter" locale={locale} anchor="brownian-trap-lab" />}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="brownian-exposure" />
      <BrownianCouplingLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="brownian-coupling-lab" />
      <HeatWitness locale={locale} />
      <CaseSectionNav variant="matter" locale={locale} anchor="heat-witness" />
      <LorenzConvectionLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="lorenz-convection-lab" />
      <ThermalEffusivityLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="thermal-effusivity-lab" />
      <ThermalSchlierenLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="thermal-schlieren-lab" />
      <ThermalMirageLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="thermal-mirage-lab" />
      <ThinFilmLab locale={locale} afterFilm={<><FilmLevelingLab locale={locale}/><CaseSectionNav variant="matter" locale={locale} anchor="thin-film-lab" /></>}/>
      <PhotoelasticContactLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="photoelastic-disk-lab" />
      <MetamerismLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="metamerism-lab" />
      <CausticLab locale={locale}/>
      <MovingCausticLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="caustic-lab" />
      <SnellWindowLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="snell-window-lab" />
      <FrustratedTirLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="frustrated-tir-lab" />
      <CapillaryWaveLab locale={locale} afterCapillary={<CaseSectionNav variant="matter" locale={locale} anchor="capillary-wave-lab" />} afterDepth={<CaseSectionNav variant="matter" locale={locale} anchor="finite-depth-wave-lab" />}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="viscous-wave-lab" />
      <ShallowCurrentLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="shallow-current-lab" />
      <RotatingWaterLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="rotating-water-lab" />
      <DopplerAcousticLab locale={locale}/>
      <DopplerAuditionLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="doppler-acoustic-lab" />
      <PlateModesLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="plate-modes-lab" />
      <PoissonSpotLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="poisson-spot-lab" />
      <PoissonCoherenceLab locale={locale}/>
      <CaseSectionNav variant="matter" locale={locale} anchor="coherence-lab" />
    </ResearchEngineCase>
  );
}
