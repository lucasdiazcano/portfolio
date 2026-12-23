/** The public client record, independent of presentation order.
 * Statements paraphrase the already-published projects and museum copy.
 * No performance claims, private project details or new personal data. */
type Locale = 'es' | 'en';
type Copy = Readonly<Record<Locale, string>>;
type CareerEntry = Readonly<{
  id: 'hipotecario' | 'johnson' | 'bbva';
  brandId: string;
  client: string;
  period: Copy;
  theme: Copy;
  context: Copy;
  contribution: Copy;
  method: Copy;
}>;
export const careerEntries = [
  {
    id: 'hipotecario', brandId: 'hipotecario', client: 'Banco Hipotecario',
    period: { es: '2021–2024', en: '2021–2024' },
    theme: { es: 'Construir desde cero', en: 'Build from the ground up' },
    context: { es: 'Producto bancario en desarrollo desde cero, con módulos centrales e interfaces compartidas.', en: 'A greenfield banking product with core modules and shared interfaces.' },
    contribution: { es: 'Construcción e integración de funcionalidades frontend en equipo, con entregas coordinadas.', en: 'Built and integrated frontend features with the team through coordinated releases.' },
    method: { es: 'React, Redux y TypeScript para estructurar módulos; Cypress para verificar cambios.', en: 'React, Redux and TypeScript for UI modules; Cypress to verify changes.' },
  },
  {
    id: 'johnson', brandId: 'johnson-and-johnson', client: 'Johnson & Johnson',
    period: { es: '2024', en: '2024' },
    theme: { es: 'Hacer legibles los datos', en: 'Make data readable' },
    context: { es: 'Producto de salud y analítica con un equipo distribuido entre Estados Unidos y Europa.', en: 'Healthcare and analytics product with a team distributed across the US and Europe.' },
    contribution: { es: 'Implementación de visualizaciones de datos interactivas, integración de cambios y entregas planificadas.', en: 'Implemented interactive data visualizations, integrated changes and contributed to scheduled releases.' },
    method: { es: 'React, Redux, TypeScript y Recharts; verificación con Jest y comunicación de equipo en inglés.', en: 'React, Redux, TypeScript and Recharts; Jest verification and team communication in English.' },
  },
  {
    id: 'bbva', brandId: 'bbva', client: 'Banco BBVA',
    period: { es: '2024–presente', en: '2024–present' },
    theme: { es: 'Evolucionar un producto a escala', en: 'Evolve a product at scale' },
    context: { es: 'Banca digital web y mobile en una base de código compartida y con microfrontends.', en: 'Digital web and mobile banking in a shared codebase with micro-frontends.' },
    contribution: { es: 'Desarrollo, integración y validación de funcionalidades frontend en flujos bancarios existentes.', en: 'Developed, integrated and validated frontend features within existing banking flows.' },
    method: { es: 'TypeScript, Open Cells y componentes web, con revisión de cambios y coordinación de entregas.', en: 'TypeScript, Open Cells and web components, with change reviews and coordinated releases.' },
  },
] as const satisfies readonly CareerEntry[];

export function getCareerEntry(brandId: string) {
  return careerEntries.find(entry => entry.brandId === brandId);
}
export const careerFactLabels = {
  es: { context: 'Contexto', contribution: 'Mi contribución', method: 'Método' },
  en: { context: 'Context', contribution: 'My contribution', method: 'Method' },
} as const;
export type CareerRecord = (typeof careerEntries)[number];
