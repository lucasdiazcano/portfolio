export const artifacts = {
  identity: { tag: '00 / OBSERVATORY', camera: [6, 3.2, 9], light: '#87dbff', key: '#fff4e2' },
  documentary: { tag: '01 / PRODUCTION', camera: [5, 3, 8], light: '#68d0ff', key: '#fff2de' },
  wiel: { tag: '02 / SIMULATION', camera: [4, 4.2, 8], light: '#6eb8ff', key: '#ffeed4' },
  bbva: { tag: '03 / ARCHITECTURE', name: 'BBVA', camera: [2.35, 1.55, 7.9], light: '#6cb8ff', key: '#f4fbff' },
  johnson: { tag: '04 / ANALYSIS', name: 'Johnson & Johnson', camera: [1.65, 1.35, 7.9], light: '#b8b6ff', key: '#faf3ff' },
  hipotecario: { tag: '05 / FOUNDATIONS', name: 'Banco Hipotecario', camera: [2.05, 1.6, 7.9], light: '#94d4ff', key: '#fff2df' },
  city: { tag: '06 / EXPERIMENT', camera: [5, 4, 7], light: '#7fd8ff', key: '#fff4e2' },
  pipboy: { tag: '07 / EXPERIMENT', camera: [4, 2, 8], light: '#93d8ff', key: '#fcf4e6' },
  'matter-lab': { tag: 'ME / PRISMA OPTICS', name: 'Prisma Optical Laboratory', camera: [2.4, 1.15, 8.1], light: '#87dbff', key: '#fff4e2' },
  'spatial-optics': { tag: 'SAE / OPTICAL CUTAWAY', name: 'Spherical Lens Bench', camera: [-2.65, 3.0, 9.6], light: '#87dbff', key: '#fff2de' },
  spatial: { tag: '09 / ASSET VALIDATION', name: 'Spatial Asset Engine', camera: [5, 3.1, 8.4], light: '#87dbff', key: '#fff2de' },
  archive: { tag: '08 / FIELD NOTES', camera: [4, 3, 8], light: '#b2c8ff', key: '#fff3e4' },
} as const;

export type ArtifactId = keyof typeof artifacts;
export const isArtifact = (name: string | undefined): name is ArtifactId =>
  name !== undefined && Object.hasOwn(artifacts, name);
