import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { PortfolioNav } from '../../components/PortfolioNav';
import { DocumentaryFeature } from '../../components/DocumentaryFeature';
import { ProjectDemo } from '../../components/ProjectDemo';
import styles from '../../components/Editorial.module.css';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: 'Documentary Engine | Lucas Díaz Cano',
    description: locale === 'es'
      ? 'Proyecto en desarrollo: un motor local para producir y revisar videos documentales.'
      : 'Work in progress: a local engine for producing and reviewing documentary video.',
  };
}

export default async function DocumentaryPage({ params }: Props) {
  const { locale: requested } = await params;
  const locale = requested === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  return (
    <div className={styles.shell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/projects/documentary-engine" />
        <main className={styles.subpage}>
          <DocumentaryFeature locale={locale} full />
          <ProjectDemo locale={locale} project="documentary-engine" />
        </main>
      </div>
    </div>
  );
}
