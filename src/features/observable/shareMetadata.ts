import type { Metadata } from 'next';

const site = 'https://www.lucasdiazcano.com';
const pages = {
  home: {
    path: '',
    image: 'home',
    title: 'Lucas Díaz Cano | The Observable',
    es: 'Ingeniería frontend, percepción humana y sistemas complejos. Portfolio y proyectos interactivos de Lucas Díaz Cano.',
    en: 'Frontend engineering, human perception and complex systems. The interactive portfolio of Lucas Díaz Cano.',
    alt: { en: 'The Observable: Lucas Díaz Cano and a volumetric cloud study.', es: 'The Observable: Lucas Díaz Cano y un estudio de nube volumétrica.' },
  },
  documentary: {
    path: '/projects/documentary-engine',
    image: 'documentary',
    title: 'Documentary Engine | Lucas Díaz Cano',
    es: 'Proyecto en desarrollo: un motor local para producir y revisar videos documentales, mejorado mediante experimentos de agentes de IA.',
    en: 'Work in progress: a local-first documentary production engine evolving through AI-agent engineering experiments.',
    alt: { en: 'Documentary Engine: original 3D audiovisual production exhibit.', es: 'Documentary Engine: exhibición 3D original de producción audiovisual.' },
  },
  wiel: {
    path: '/projects/wiel',
    image: 'wiel',
    title: 'Wiel | Lucas Díaz Cano',
    es: 'Wiel, una terminal de trading simulado diseñada para voz y texto en HackaIOL 2026.',
    en: 'Wiel, a voice-first paper-trading terminal built by Team Dragonfly at HackaIOL 2026.',
    alt: { en: 'Wiel: original 3D exhibit showing a simulated trading terminal.', es: 'Wiel: exhibición 3D original de una terminal de trading simulado.' },
  },
  matter: {
    path: '/projects/matter-engine',
    image: 'matter',
    title: 'Matter Engine | Lucas Díaz Cano',
    es: 'Laboratorio independiente de física computacional: modelos reproducibles, validación numérica y gráficos científicos. Explorá un experimento de difusión térmica.',
    en: 'Independent computational physics laboratory: reproducible models, numerical validation and scientific graphics. Explore a heat diffusion experiment.',
    alt: { en: 'Matter Engine: analytic comparison of isotropic and anisotropic heat diffusion.', es: 'Matter Engine: comparación analítica de difusión térmica isotrópica y anisotrópica.' },
  },
  spatial: {
    path: '/projects/spatial-asset-engine',
    image: 'spatial',
    title: 'Spatial Asset Engine | Lucas Díaz Cano',
    es: 'Motor experimental local para preparar y validar activos 3D. Explorá la geometría, materiales y componentes de una cámara procedural.',
    en: 'Experimental local-first 3D asset preparation and validation engine. Inspect the geometry, materials and components of a procedural camera.',
    alt: { en: 'Spatial Asset Engine: actual procedural camera asset and mesh topology.', es: 'Spatial Asset Engine: activo procedural de cámara y topología de su malla.' },
  },
  projects: {
    path: '/projects',
    image: 'projects',
    title: 'Projects | Lucas Díaz Cano',
    es: 'Archivo de proyectos: tres motores experimentales, Wiel, sistemas de banca y salud, y sus demostraciones interactivas.',
    en: 'Project archive: three experimental engines, Wiel, banking and healthcare systems, and their interactive demonstrations.',
    alt: { en: 'Project archive: audiovisual production, procedural geometry and computational physics.', es: 'Archivo de proyectos: producción audiovisual, geometría procedural y física computacional.' },
  },
  profile: {
    path: '/profile',
    image: 'profile',
    title: 'About Lucas Díaz Cano | The Observable',
    es: 'Lucas Díaz Cano, ingeniero frontend. Experiencia en sistemas de banca y salud e investigación personal sobre percepción y sistemas complejos.',
    en: 'Lucas Díaz Cano, frontend engineer. Experience in banking and healthcare systems and personal research into perception and complex systems.',
    alt: { en: 'Lucas Díaz Cano: abstract perception instrument from the portfolio.', es: 'Lucas Díaz Cano: instrumento abstracto de percepción del portfolio.' },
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
  const title = language === 'es' && page === 'projects' ? 'Proyectos | Lucas Díaz Cano' : language === 'es' && page === 'profile' ? 'Sobre Lucas Díaz Cano | The Observable' : entry.title;
  return {
    title,
    description,
    alternates: {
      canonical: url(language),
      languages: { es: url('es'), en: url('en'), 'x-default': url('en') },
    },
    openGraph: {
      type: 'website',
      siteName: 'The Observable',
      url: url(language),
      title,
      description,
      locale: language === 'es' ? 'es_AR' : 'en_US',
      alternateLocale: [language === 'es' ? 'en_US' : 'es_AR'],
      images: [{ url: image, width: 1200, height: 630, alt: entry.alt[language], type: 'image/jpeg' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: image, alt: entry.alt[language] }] },
  };
}
