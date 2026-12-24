// Shared bilingual catalogue for native portfolio routes, independent of WebGL.
export type CaseLocale = 'en' | 'es';
type Localized = Record<CaseLocale, string>;
type Fact = readonly [Localized, string];
export type CaseId = 'documentary-engine' | 'wiel' | 'matter-engine' | 'spatial-asset-engine';
type FeaturedCase = {
  id: CaseId; number: string; title: string; route: `/projects/${CaseId}`;
  category: 'engine' | 'product'; thesis: Localized; summary: Localized;
  status: Localized; facts: readonly Fact[];
};
export const featuredCases = [
  {
    id: 'documentary-engine', number: '01', title: 'Documentary Engine', route: '/projects/documentary-engine',
    category: 'engine',
    thesis: { es: 'De una pregunta a una película verificada.', en: 'From a question to a verified film.' },
    summary: { es: 'Motor audiovisual local: manifiestos de edición reproducibles, ensamblaje y revisión de documentales científicos. La demo es una película completa de diez minutos sobre percepción.', en: 'Local-first audiovisual engine for reproducible edit manifests, assembly and review of science films. The demo is a complete ten-minute film about perception.' },
    status: { es: 'Prototipo funcional · En desarrollo', en: 'Working prototype · In development' },
    facts: [[{ es: 'Modo', en: 'Mode' }, 'LOCAL-FIRST'], [{ es: 'Escala', en: 'Scale' }, '50 SCENES / 10 MIN'], [{ es: 'Flujo', en: 'Pipeline' }, 'MANIFEST → VERIFY → EXPORT']],
  },
  {
    id: 'wiel', number: '02', title: 'Wiel · Dragonfly', route: '/projects/wiel',
    category: 'product',
    thesis: { es: 'Una intención antes de una orden.', en: 'An intent before an order.' },
    summary: { es: 'Terminal de simulación financiera de HackaIOL 2026. Convierte voz o texto en una intención revisable y evalúa estrategias con reglas deterministas y dinero virtual.', en: 'Paper-trading terminal built at HackaIOL 2026. Turns voice or text into an inspectable intent and evaluates strategies with deterministic rules and virtual money.' },
    status: { es: 'Simulación financiera · Demo', en: 'Financial simulation · Demo' },
    facts: [[{ es: 'Origen', en: 'Origin' }, 'HACKAIOL 2026'], [{ es: 'Stack', en: 'Stack' }, 'NEXT.JS / FASTAPI / MCP'], [{ es: 'Flujo', en: 'Pipeline' }, 'VOICE → INTENT → RULES']],
  },
  {
    id: 'matter-engine', number: '03', title: 'Matter Engine', route: '/projects/matter-engine',
    category: 'engine',
    thesis: { es: 'De las ecuaciones a la materia visible.', en: 'From equations to visible matter.' },
    summary: { es: 'Laboratorio independiente de física computacional y gráficos científicos. Investiga materiales, transporte de luz y fenómenos dinámicos con experimentos reproducibles; Prisma es el runtime gráfico de este portfolio, una línea distinta de exhibición.', en: 'Independent computational physics and scientific graphics laboratory. It explores materials, light transport and dynamics through reproducible experiments; Prisma is this portfolio’s graphics runtime, a separate exhibition system.' },
    status: { es: 'Laboratorio experimental · Demo pública', en: 'Experimental laboratory · Public demo' },
    facts: [[{ es: 'Disciplina', en: 'Domain' }, 'PHYSICS / NUMERICS'], [{ es: 'Evidencia', en: 'Evidence' }, 'MODEL + VALIDATION'], [{ es: 'Estado', en: 'Status' }, 'RESEARCH PROTOTYPE']],
  },
  {
    id: 'spatial-asset-engine', number: '04', title: 'Spatial Asset Engine', route: '/projects/spatial-asset-engine',
    category: 'engine',
    thesis: { es: 'De una referencia a un activo 3D verificable.', en: 'From reference to verifiable 3D asset.' },
    summary: { es: 'Motor experimental para preparar y validar geometría, materiales y archivos GLB/glTF en local, con adaptadores para visualización y renderizado. Separa geometría comprobada de reconstrucción inferida.', en: 'Experimental engine for locally preparing and validating geometry, materials and GLB/glTF files, with adapters for visualization and rendering. It distinguishes verified geometry from inferred reconstruction.' },
    status: { es: 'Motor de activos · En desarrollo', en: 'Asset pipeline · In development' },
    facts: [[{ es: 'Formato', en: 'Format' }, 'GLB / GLTF'], [{ es: 'Modo', en: 'Mode' }, 'LOCAL-FIRST'], [{ es: 'Flujo', en: 'Pipeline' }, 'BUILD → VALIDATE → EXPORT']],
  },
] as const satisfies readonly FeaturedCase[];

export function getFeaturedCase(id: CaseId): FeaturedCase {
  const entry = featuredCases.find(item => item.id === id);
  if (!entry) throw new Error('Unknown portfolio case');
  return entry;
}
export const engineCount = featuredCases.filter(item => item.category === 'engine').length;

/** Public, independently hosted Matter Engine laboratory (verified 24 Dec 2026). */
export const matterLaboratoryUrl = 'https://lucasdiazcano.github.io/matter-engine/';
