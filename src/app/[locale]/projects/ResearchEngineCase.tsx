import { Link } from '@/i18n/routing';
import Image from 'next/image';
import { MatterLiveLab } from '@/features/observable/MatterLiveLab';
import { ThermalEffusivityLab } from '@/features/observable/ThermalEffusivityLab';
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
import { SpatialScan } from '@/features/observable/SpatialScan';
import { getFeaturedCase, type CaseLocale } from '@/features/observable/caseRegistry';
import spatial from '@/features/observable/Observable.module.css';
import { PortfolioFooter, PortfolioNav } from '../components/PortfolioNav';
import { Reveal } from '../components/ObservatoryMotion';
import styles from './Casebook.module.css';
import CaseJourney from './CaseJourney';

const content = {
  matter: {
    es: {
      heading: 'Cómo se investiga', steps: [
        ['Modelo físico', 'Definir ecuaciones, condiciones de frontera, escalas y magnitudes observables antes de diseñar la imagen.'],
        ['Experimento reproducible', 'Comparar métodos numéricos y soluciones de referencia; registrar los errores, el tiempo y las hipótesis que fallan.'],
        ['Interpretación visual', 'Construir una representación 3D que preserve la geometría, el movimiento y la lectura del fenómeno estudiado.'],
      ], evidence: 'El repositorio público documenta la investigación; el laboratorio de tinta está desplegado y permite experimentar en el navegador. El runtime Prisma del portfolio es independiente: comparte una dirección de investigación, no una integración certificada.', limits: 'Proyecto experimental. La rama principal contiene la estructura inicial; el laboratorio alojado es un simulador de tinta específico, no un simulador general ni prueba de rendimiento en dispositivos reales.', github: 'Ver repositorio público',
    },
    en: {
      heading: 'How research works', steps: [
        ['Physical model', 'Define equations, boundary conditions, scales and observables before designing the image.'],
        ['Reproducible experiment', 'Compare numerical methods and reference solutions; record error, execution time and failed hypotheses.'],
        ['Visual interpretation', 'Construct a 3D representation that preserves the geometry, motion and readability of the modeled phenomenon.'],
      ], evidence: 'The public repository documents the research; the ink laboratory is deployed and interactive in the browser. The portfolio’s Prisma runtime is independent: a shared research direction, not a certified integration.', limits: 'Experimental project. The default branch is an initial scaffold; the hosted ink laboratory is a specific prototype, not a general-purpose simulator or proof of performance on physical devices.', github: 'Explore public repository',
    },
  },
  spatial: {
    es: {
      heading: 'Del activo al consumidor', steps: [
        ['Referencia y componentes', 'Preparar una fuente geométrica o visual, conservar las piezas y distinguir los datos conocidos de lo inferido.'],
        ['Geometría interoperable', 'Procesar mallas y materiales con herramientas locales y exportar un activo GLB/glTF que pueda inspeccionarse.'],
        ['Comprobación', 'Validar estructura, representación y metadatos antes de que el activo se utilice en otro motor.'],
      ], evidence: 'El flujo está orientado a activos reutilizables para gráficos interactivos y producción audiovisual. La cámara de esta página es una geometría paramétrica validada; no representa una reconstrucción neuronal.', limits: 'Proyecto en desarrollo. La reconstrucción basada en modelos depende del hardware y de los proveedores disponibles; no garantiza convertir cualquier fotografía en una malla idéntica. El repositorio es privado.', github: '',
    },
    en: {
      heading: 'From asset to consumer', steps: [
        ['Reference and components', 'Prepare a geometric or visual input, preserve components, and distinguish known data from inferred data.'],
        ['Interoperable geometry', 'Process meshes and materials with local tools and export an inspectable GLB/glTF asset.'],
        ['Verification', 'Validate structure, representation and metadata before another engine consumes the asset.'],
      ], evidence: 'The pipeline is designed for reusable assets in interactive graphics and audiovisual production. The camera on this page is validated parametric geometry; it is not the output of a neural reconstruction.', limits: 'Work in development. Model-based reconstruction depends on available hardware and providers; arbitrary photographs cannot be guaranteed to produce identical meshes. The repository is private.', github: '',
    },
  },
};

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

export default function ResearchEngineCase({ locale, kind }: { locale: CaseLocale; kind: 'matter' | 'spatial' }) {
  const es = locale === 'es';
  const item = getFeaturedCase(kind==='matter'?'matter-engine':'spatial-asset-engine');
  const t = content[kind][locale];
  const introductoryCopy = (
            <div className={spatial.detailCopy}>
              <Link className={styles.back} href="/projects" data-art-flight={kind==='spatial'?'spatial':undefined}>← {es?'Todos los proyectos':'All projects'}</Link>
              <p className={spatial.sectionTag}>{item.number} / {item.status[locale]}</p>
              <h1>{item.title}<span>.</span></h1>
              <h2>{item.thesis[locale]}</h2>
              <p className={spatial.body}>{item.summary[locale]}</p>
              <dl className={styles.metaStrip}>{item.facts.map(([label,value])=><div key={value}><dt>{label[locale]}</dt><dd>{value}</dd></div>)}</dl>
              {kind==='matter' && <a href="https://github.com/lucasdiazcano/matter-engine" className={spatial.link} target="_blank" rel="noopener noreferrer">{t.github} ↗</a>}
            </div>
  );
  return (
    <div className={styles.caseShell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current={item.route} />
        <main id="portfolio-main" tabIndex={-1}>
          <CaseJourney variant={kind} locale={locale} />
          {kind==='spatial'
            ? <SpatialScan locale={locale} intro={introductoryCopy} />
            : <header className={spatial.detailHero}>{introductoryCopy}<ThinFilmEvidencePlate locale={locale} /></header>}
          {kind==='matter' && <><MatterLiveLab locale={locale} /><BrownianTrapLab locale={locale}/><HeatWitness locale={locale} /><ThermalEffusivityLab locale={locale}/><ThinFilmLab locale={locale}/><MetamerismLab locale={locale}/><CausticLab locale={locale}/><SnellWindowLab locale={locale}/><FrustratedTirLab locale={locale}/><CapillaryWaveLab locale={locale}/><DopplerAcousticLab locale={locale}/><PoissonSpotLab locale={locale}/><PoissonCoherenceLab locale={locale}/></>}
          <section className={styles.cutBench} aria-labelledby="engine-workflow">
            <Reveal className={styles.benchHeading}><p className={styles.mono}>01 → 03 / Pipeline</p><h2 id="engine-workflow" tabIndex={-1} data-case-stop>{t.heading}</h2></Reveal>
            <ol>{t.steps.map(([title,body],i)=><li key={title}><span aria-hidden="true">0{i+1}</span><Reveal delay={i*60}><h3>{title}</h3><p>{body}</p></Reveal></li>)}</ol>
          </section>
          <aside id="engine-evidence" tabIndex={-1} data-case-stop className={styles.caveat} aria-labelledby="engine-evidence-title"><Reveal><h2 id="engine-evidence-title">{es?'Evidencia y alcance':'Evidence and scope'}</h2><p>{t.evidence}</p><p>{t.limits}</p></Reveal></aside>
          <Link href={kind==='matter'?'/projects/spatial-asset-engine':'/projects/documentary-engine'} className={styles.next}>{es?'Explorar otro motor':'Explore another engine'} <span aria-hidden="true">↗</span></Link>
        </main>
        <PortfolioFooter locale={locale} />
      </div>
    </div>
  );
}
