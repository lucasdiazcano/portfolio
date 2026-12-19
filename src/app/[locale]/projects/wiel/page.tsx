import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { PortfolioNav } from '../../components/PortfolioNav';
import { ProjectDemo } from '../../components/ProjectDemo';
import { WielFeature } from '../../components/WielFeature';
import styles from '../../components/Editorial.module.css';

export const metadata: Metadata = {
  title: 'Wiel | Lucas Díaz Cano',
  description: 'Wiel, a voice-first paper-trading terminal built by Team Dragonfly at HackaIOL 2026.',
};

export default async function WielPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: requestedLocale } = await params;
  const locale = requestedLocale === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  return (
    <div className={styles.shell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/projects/wiel" />
        <main className={styles.subpage}>
          <ProjectDemo locale={locale} project="wiel" />
          <WielFeature locale={locale} full />
        </main>
      </div>
    </div>
  );
}
