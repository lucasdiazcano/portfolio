import type { CaseLocale } from '@/features/observable/caseRegistry';
import styles from './CaseJourney.module.css';

type CaseId = 'documentary' | 'matter' | 'spatial' | 'wiel';
type Mode = 'watch' | 'try' | 'read';
type Stop = readonly [anchor: string, mode: Mode, en: string, es: string];

const journeys = {
  documentary: [
    ['browser-mini-lab', 'try', 'Create a visual preview', 'Crear una vista previa'],
    ['film-process', 'try', 'From source to film', 'De la fuente al film'],
    ['product-demo', 'watch', 'Watch the film', 'Ver el documental'],
    ['perception-context', 'try', 'Test visual perception', 'Probar percepción visual'],
    ['film-scale-lab', 'try', 'Explore spatial detail', 'Explorar detalle espacial'],
    ['film-editing', 'try', 'Editing bench', 'Mesa de montaje'],
    ['framing-lab', 'try', 'Reframe a shot', 'Reencuadrar un plano'],
    ['continuity-lab', 'try', 'Inspect continuity', 'Inspeccionar continuidad'],
    ['rolling-rotor-lab', 'try', 'Rolling shutter', 'Obturador rodante'],
    ['film-scope', 'read', 'Authorship and scope', 'Autoría y alcance'],
  ],
  matter: [
    ['matter-live-lab', 'try', 'Live ink lab', 'Laboratorio de tinta'],
    ['brownian-trap-lab', 'try', 'Trap a Brownian particle', 'Atrapar una partícula browniana'],
    ['brownian-exposure', 'try', 'Brownian exposure', 'Exposición browniana'],
    ['brownian-coupling-lab', 'try', 'Coupled Brownian beads', 'Esferas brownianas acopladas'],
    ['heat-witness', 'try', 'Heat in 3D', 'Calor en 3D'],
    ['lorenz-convection-lab','try','Convection onset','Inicio de la convección'],
    ['thermal-effusivity-lab', 'try', 'Thermal contact', 'Contacto térmico'],
    ['thermal-schlieren-lab', 'try', 'Schlieren optics', 'Óptica Schlieren'],
    ['thermal-mirage-lab', 'try', 'Thermal mirage', 'Espejismo térmico'],
    ['thin-film-lab', 'try', 'Thin-film colour', 'Color por interferencia'],
    ['photoelastic-disk-lab', 'try', 'Photoelastic stress', 'Tensiones fotoelásticas'],
    ['metamerism-lab', 'try', 'Metamerism and light', 'Metamerismo y luz'],
    ['caustic-lab', 'try', 'Underwater caustics', 'Cáusticas bajo el agua'],
    ['snell-window-lab', 'try', 'Snell window', 'Ventana de Snell'],
    ['frustrated-tir-lab', 'try', 'Frustrated total reflection', 'Reflexión total frustrada'],
    ['capillary-wave-lab', 'try', 'Capillary and gravity waves', 'Ondas capilares y gravitatorias'],
    ['finite-depth-wave-lab', 'try', 'Orbits under waves', 'Órbitas bajo ondas'],
    ['viscous-wave-lab', 'try', 'Viscous damping', 'Disipación viscosa'],
    ['shallow-current-lab', 'try', 'Opposing currents', 'Corrientes enfrentadas'],
    ['rotating-water-lab', 'try', 'Rotating water', 'Agua en rotación'],
    ['doppler-acoustic-lab', 'try', 'Acoustic Doppler effect', 'Efecto Doppler acústico'],
    ['plate-modes-lab', 'try', 'Degenerate plate modes', 'Modos degenerados de placa'],
    ['poisson-spot-lab', 'try', 'Light inside a shadow', 'Luz dentro de una sombra'],
    ['coherence-lab', 'try', 'Spatial coherence', 'Coherencia espacial'],
    ['engine-workflow', 'read', 'Research method', 'Método de investigación'],
    ['engine-evidence', 'read', 'Evidence and scope', 'Evidencia y alcance'],
  ],
  spatial: [
    ['spatial-scanner-title', 'try', 'Inspect the camera', 'Inspeccionar la cámara'],
    ['feature-edge-lab', 'try', 'Geometric feature edges', 'Aristas geométricas'],
    ['spatial-sections', 'try', 'Mesh cross-sections', 'Secciones de la malla'],
    ['lens-bench', 'try', 'Focus and optics', 'Enfoque y óptica'],
    ['two-point-diffraction', 'try', 'Two-point resolution', 'Resolución de dos puntos'],
    ['mesh-budget', 'try', 'Mesh budget', 'Presupuesto de malla'],
    ['material-light', 'try', 'Light and material', 'Luz y material'],
    ['scene-linear-relight', 'try', 'Scene-linear relighting', 'Mezcla lineal de luces'],
    ['focus-rack', 'try', 'Cinematic focus', 'Foco cinematográfico'],
    ['perspective-lab', 'try', 'Perspective and focal length', 'Perspectiva y focal'],
    ['texture-filtering', 'try', 'Texture filtering', 'Filtrado de texturas'],
    ['surface-relief', 'try', 'Surface relief', 'Relieve de superficie'],
    ['engine-workflow', 'read', 'Asset pipeline', 'Flujo de activos'],
    ['engine-evidence', 'read', 'Evidence and scope', 'Evidencia y alcance'],
  ],
  wiel: [
    ['intention-flow', 'try', 'From intent to order', 'De la intención a la orden'],
    ['wiel-architecture', 'read', 'Inside the terminal', 'La terminal por dentro'],
    ['product-demo', 'watch', 'Walkthrough video', 'Video de la demo'],
    ['wiel-simulator', 'try', 'Paper trading', 'Trading simulado'],
    ['depth-counterfactual', 'try', 'Compare market and limit sweeps', 'Comparar mercado y límite'],
    ['queue-lab', 'try', 'Inspect order queues', 'Inspeccionar colas'],
    ['causal-audit', 'try', 'Audit the simulation', 'Auditar la simulación'],
  ],
} as const satisfies Record<CaseId, readonly Stop[]>;

const modes = {
  watch: { en: 'Watch', es: 'Ver' },
  try: { en: 'Interactive', es: 'Interactivo' },
  read: { en: 'Read', es: 'Leer' },
} as const;

export function getCaseJourneyAnchors(variant: CaseId): readonly string[] {
  return ['portfolio-main', 'case-journey', ...journeys[variant].map((stop) => stop[0])];
}

export default function CaseJourney({ variant, locale }: { variant: CaseId; locale: CaseLocale }) {
  const stops = journeys[variant];
  const longJourney = stops.length > 10;
  const stopList = (
      <ul className={styles.stops}>
        {stops.map(([anchor, mode, en, es]) => (
          <li key={anchor}>
            <a href={'#' + anchor} className={styles.stop}>
              <span className={styles.mode} data-mode={mode}>{modes[mode][locale]}</span>
              <span className={styles.title}>{locale === 'es' ? es : en}</span>
              <svg className={styles.arrow} viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
                <path d="M3 5.5v4A2.5 2.5 0 0 0 5.5 12H13m-3-3 3 3-3 3" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </li>
        ))}
      </ul>
  );
  return (
    <nav className={styles.rail} aria-label={locale === 'es' ? 'En este caso' : 'In this case'} data-expanded-journey={longJourney ? 'true' : undefined} id="case-journey" tabIndex={-1}>
      {longJourney ? (
        <details className={styles.disclosure}>
          <summary className={styles.summary}>{locale === 'es' ? `Explorar ${stops.length} secciones` : `Explore ${stops.length} sections`}</summary>
          {stopList}
        </details>
      ) : (
        <>
          <p className={styles.label}>{locale === 'es' ? 'En este caso' : 'In this case'}</p>
          {stopList}
        </>
      )}
    </nav>
  );
}

// The caller places this server-rendered row after the corresponding exhibit.
// Nested client controls receive rendered nodes, not the cross-route registry.
export function CaseSectionNav({ variant, locale, anchor }: { variant: CaseId; locale: CaseLocale; anchor: string }) {
  const stops: readonly Stop[] = journeys[variant];
  const i = stops.findIndex((stop) => stop[0] === anchor);
  if (i < 0) throw new Error(`Unknown case stop: ${anchor}`);
  const es = locale === 'es';
  const label = (stop: Stop) => stop[es ? 3 : 2];
  const previous = stops[i - 1], next = stops[i + 1];
  return (
    <div className={styles.sectionNav} role="group" aria-label={(es ? 'Explorar desde ' : 'Explore from ') + label(stops[i]!)} data-case-section-nav={anchor}>
      <p className={styles.sectionCount}><span>{String(i + 1).padStart(2, '0')} / {String(stops.length).padStart(2, '0')}</span> {label(stops[i]!)}</p>
      <div className={styles.sectionSteps}>
        {previous && <a href={'#' + previous[0]}><small>{es ? 'Anterior' : 'Previous'}</small><strong>← {label(previous)}</strong></a>}
        {next && <a href={'#' + next[0]}><small>{es ? 'Siguiente' : 'Next'}</small><strong>{label(next)} →</strong></a>}
      </div>
      <div className={styles.sectionReturn}>
        <a href="#case-journey">{es ? 'Índice del caso' : 'Case index'} ↑</a>
        <a href={`/${locale}/projects#experiment-index`}>{es ? 'Todos los experimentos' : 'All experiments'}</a>
      </div>
    </div>
  );
}
