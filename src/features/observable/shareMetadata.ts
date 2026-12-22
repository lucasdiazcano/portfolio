import type { Metadata } from 'next';

const site = 'https://www.lucasdiazcano.com';
const pages = {
  home: {
    path: '',
    image: 'home',
    title: 'Lucas Díaz Cano | The Observable',
    es: 'Ingeniería frontend, percepción humana y sistemas complejos. Portfolio y proyectos interactivos de Lucas Díaz Cano.',
    en: 'Frontend engineering, human perception and complex systems. The interactive portfolio of Lucas Díaz Cano.',
    alt: 'The Observable: Lucas Díaz Cano and a volumetric cloud study.',
  },
  documentary: {
    path: '/projects/documentary-engine',
    image: 'documentary',
    title: 'Documentary Engine | Lucas Díaz Cano',
    es: 'Proyecto en desarrollo: un motor local para producir y revisar videos documentales, mejorado mediante experimentos de agentes de IA.',
    en: 'Work in progress: a local-first documentary production engine evolving through AI-agent engineering experiments.',
    alt: 'Documentary Engine: original 3D audiovisual production exhibit.',
  },
  wiel: {
    path: '/projects/wiel',
    image: 'wiel',
    title: 'Wiel | Lucas Díaz Cano',
    es: 'Wiel, una terminal de trading simulado diseñada para voz y texto en HackaIOL 2026.',
    en: 'Wiel, a voice-first paper-trading terminal built by Team Dragonfly at HackaIOL 2026.',
    alt: 'Wiel: original 3D exhibit showing a simulated trading terminal.',
  },
} as const;

export type SharePage = keyof typeof pages;

/** Exact route identity in both languages; no browser or GPU required to unfurl. */
export function portfolioShareMetadata(page: SharePage, locale: string): Metadata {
  const entry = pages[page];
  const language = locale === 'es' ? 'es' : 'en';
  const url = (lang: string) => `${site}/${lang}${entry.path}`;
  const image = `${site}/social/${entry.image}.jpg`;
  const description = entry[language];
  return {
    title: entry.title,
    description,
    alternates: {
      canonical: url(language),
      languages: { es: url('es'), en: url('en'), 'x-default': url('en') },
    },
    openGraph: {
      type: 'website',
      siteName: 'The Observable',
      url: url(language),
      title: entry.title,
      description,
      locale: language === 'es' ? 'es_AR' : 'en_US',
      alternateLocale: [language === 'es' ? 'en_US' : 'es_AR'],
      images: [{ url: image, width: 1200, height: 630, alt: entry.alt, type: 'image/jpeg' }],
    },
    twitter: { card: 'summary_large_image', title: entry.title, description, images: [{ url: image, alt: entry.alt }] },
  };
}
