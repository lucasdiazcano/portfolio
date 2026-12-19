export const artifacts = {
  identity: { tag: '00 / OBSERVATORY', camera: [6, 3.2, 9], light: '#93d9ff', key: '#fbf4e9' },
  documentary: { tag: '01 / PRODUCTION', camera: [5, 3, 8], light: '#62caff', key: '#fff0df' },
  wiel: { tag: '02 / SIMULATION', camera: [4, 4.2, 8], light: '#79aaff', key: '#ffeaca' },
  bbva: { tag: '03 / ARCHITECTURE', name: 'BBVA', camera: [2.35, 1.55, 7.9], light: '#65a4ff', key: '#f0fdff' },
  johnson: { tag: '04 / ANALYSIS', name: 'Johnson & Johnson', camera: [1.65, 1.35, 7.9], light: '#b5b9ff', key: '#f8f2ff' },
  hipotecario: { tag: '05 / FOUNDATIONS', name: 'Banco Hipotecario', camera: [2.05, 1.6, 7.9], light: '#9ecfff', key: '#fff0dd' },
  city: { tag: '06 / EXPERIMENT', camera: [5, 4, 7], light: '#87d8ff', key: '#fff4df' },
  pipboy: { tag: '07 / EXPERIMENT', camera: [4, 2, 8], light: '#97d5ff', key: '#fbf5e7' },
  archive: { tag: '08 / FIELD NOTES', camera: [4, 3, 8], light: '#adc3ff', key: '#fff1e3' },
} as const;

export type ArtifactId = keyof typeof artifacts;
export const isArtifact = (name: string | undefined): name is ArtifactId =>
  name !== undefined && Object.hasOwn(artifacts, name);
