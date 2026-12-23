'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@/i18n/routing';
import styles from './EngineDemos.module.css';

type Stage = 'manifest' | 'verify' | 'export';
type SceneStatus = 'pending' | 'checking' | 'verified';

type AssetKind = 'Visual Experiment' | 'Microscopy' | 'Blender Render' | 'Procedural Plate';

type SceneDef = {
  id: string;
  index: string;
  durationSec: number;
  asset: AssetKind;
  title: { es: string; en: string };
  cue: { es: string; en: string };
  sourceFile: string;
  codec: string;
};

const SCENES: readonly SceneDef[] = [
  {
    id: 'sc-01',
    index: '01',
    durationSec: 48,
    asset: 'Visual Experiment',
    title: { es: 'Apertura: el corte de la percepción', en: 'Opening: the cut of perception' },
    cue: {
      es: '“Antes de que decidas mirar, tu sistema nervioso ya descartó casi todo.”',
      en: '“Before you decide to look, your nervous system has already filtered out almost everything.”',
    },
    sourceFile: 'exp_01_fovea_aperture.mov',
    codec: 'ProRes 422 HQ · 24fps',
  },
  {
    id: 'sc-02',
    index: '02',
    durationSec: 62,
    asset: 'Blender Render',
    title: { es: 'Corte transversal del océano óptico', en: 'Cross-section of the optical ocean' },
    cue: {
      es: '“La luz entra como ruido continuo; la retina traduce gradientes en tiempo real.”',
      en: '“Light arrives as continuous noise; the retina translates gradients in real time.”',
    },
    sourceFile: 'blend_02_ocean_slice.exr',
    codec: 'OpenEXR Seq · Linear',
  },
  {
    id: 'sc-03',
    index: '03',
    durationSec: 54,
    asset: 'Microscopy',
    title: { es: 'Fotorreceptores y adaptación oscura', en: 'Photoreceptors & dark adaptation' },
    cue: {
      es: '“En penumbra, el ojo cambia de instrumento: resigna color para ganar sensibilidad.”',
      en: '“In dim light the eye swaps instruments: trading color for sensitivity.”',
    },
    sourceFile: 'micro_03_rods_stack.tif',
    codec: 'TIFF 16-bit · Grayscale',
  },
  {
    id: 'sc-04',
    index: '04',
    durationSec: 68,
    asset: 'Procedural Plate',
    title: { es: 'Latencia de señal en la vía óptica', en: 'Signal latency along the optic tract' },
    cue: {
      es: '“Cada imagen que crees ver en presente ya ocurrió hace decenas de milisegundos.”',
      en: '“Every frame you feel as present happened tens of milliseconds ago.”',
    },
    sourceFile: 'proc_04_latency_field.mp4',
    codec: 'H.264 10-bit · 60fps',
  },
  {
    id: 'sc-05',
    index: '05',
    durationSec: 58,
    asset: 'Visual Experiment',
    title: { es: 'Ceguera al cambio y atención selectiva', en: 'Change blindness & selective attention' },
    cue: {
      es: '“Una escena entera puede reescribirse mientras sostenemos una sola hipótesis.”',
      en: '“An entire scene can be rewritten while we hold onto a single hypothesis.”',
    },
    sourceFile: 'exp_05_flicker_pair.mov',
    codec: 'ProRes 422 · 24fps',
  },
  {
    id: 'sc-06',
    index: '06',
    durationSec: 66,
    asset: 'Blender Render',
    title: { es: 'Corteza visual primaria (V1)', en: 'Primary visual cortex (V1)' },
    cue: {
      es: '“Bordes, orientación y contraste se ensamblan antes de que exista un nombre.”',
      en: '“Edges, orientation and contrast are assembled before a name ever exists.”',
    },
    sourceFile: 'blend_06_v1_columns.exr',
    codec: 'OpenEXR Seq · Linear',
  },
  {
    id: 'sc-07',
    index: '07',
    durationSec: 52,
    asset: 'Microscopy',
    title: { es: 'Tramas dendríticas y ruido sináptico', en: 'Dendritic lattices & synaptic noise' },
    cue: {
      es: '“La precisión perceptual no elimina el ruido: aprende a leer a través de él.”',
      en: '“Perceptual precision does not eliminate noise: it learns to read right through it.”',
    },
    sourceFile: 'micro_07_dendrite_z.tif',
    codec: 'TIFF 16-bit · Z-stack',
  },
  {
    id: 'sc-08',
    index: '08',
    durationSec: 64,
    asset: 'Procedural Plate',
    title: { es: 'Integración vestibular y equilibrio', en: 'Vestibular integration & balance' },
    cue: {
      es: '“Ver el mundo estable exige compensar cada micro-movimiento de la cabeza.”',
      en: '“Seeing a steady world demands canceling every micro-movement of the head.”',
    },
    sourceFile: 'proc_08_vestibular.mp4',
    codec: 'H.264 10-bit · 24fps',
  },
  {
    id: 'sc-09',
    index: '09',
    durationSec: 70,
    asset: 'Visual Experiment',
    title: { es: 'Sincronía audiovisual y ventana temporal', en: 'Audiovisual sync & temporal window' },
    cue: {
      es: '“El cerebro unifica voz e imagen incluso cuando llegan ligeramente desfasadas.”',
      en: '“The brain binds voice and image even when they arrive slightly out of phase.”',
    },
    sourceFile: 'exp_09_sync_drift.mov',
    codec: 'ProRes 422 · 48kHz',
  },
  {
    id: 'sc-10',
    index: '10',
    durationSec: 58,
    asset: 'Blender Render',
    title: { es: 'Cierre: el modelo interno nunca se detiene', en: 'Closing: the internal model never stops' },
    cue: {
      es: '“No fotografiamos la realidad; actualizamos una predicción continua sobre ella.”',
      en: '“We do not photograph reality; we update a continuous prediction about it.”',
    },
    sourceFile: 'blend_10_observatory_out.exr',
    codec: 'OpenEXR Seq · ACEScg',
  },
];

const ASSET_LABELS: Record<AssetKind, { es: string; en: string }> = {
  'Visual Experiment': { es: 'Experimento visual', en: 'Visual Experiment' },
  Microscopy: { es: 'Microscopía', en: 'Microscopy' },
  'Blender Render': { es: 'Render Blender', en: 'Blender Render' },
  'Procedural Plate': { es: 'Placa procedural', en: 'Procedural Plate' },
};

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Deterministic pseudo-SHA256 hex digest for local manifest inspection. */
function pseudoSha256(seedText: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < seedText.length; i++) {
    const ch = seedText.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i * 17), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (ch * 31 + h1), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ (ch + h2 + i), 0x27d4eb2f) >>> 0;
  }
  const part = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return `${part(h1)}${part(h2)}${part(h3)}${part(h4)}${part(h1 ^ h3)}${part(h2 ^ h4)}${part(h1 ^ h2)}${part(h3 ^ h4)}`;
}

export function DocumentaryEngineDemo({
  locale,
  onCasePage = false,
}: {
  locale: 'es' | 'en';
  onCasePage?: boolean;
}) {
  const es = locale === 'es';
  const [stage, setStage] = useState<Stage>('manifest');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [statuses, setStatuses] = useState<SceneStatus[]>(() => SCENES.map(() => 'pending'));
  const [isRunning, setIsRunning] = useState(false);
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const timeline = useMemo(() => {
    let cursor = 0;
    return SCENES.map((scene) => {
      const start = cursor;
      const end = cursor + scene.durationSec;
      cursor = end;
      return {
        ...scene,
        start,
        end,
        hash: pseudoSha256(`documentary-engine:v1:${scene.id}:${scene.sourceFile}:${scene.durationSec}`),
      };
    });
  }, []);

  const totalSec = timeline[timeline.length - 1].end;
  const verifiedCount = statuses.filter((s) => s === 'verified').length;
  const allVerified = verifiedCount === SCENES.length;
  const selected = timeline[selectedIndex];
  const selectedStatus = statuses[selectedIndex];

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopTimer(), [stopTimer]);

  const runVerification = useCallback(() => {
    stopTimer();
    setStage('verify');

    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      setStatuses(SCENES.map(() => 'verified'));
      setIsRunning(false);
      setLastRunAt(new Date().toISOString().slice(11, 19) + ' UTC');
      return;
    }

    setIsRunning(true);
    setStatuses(SCENES.map(() => 'pending'));

    let idx = 0;
    const step = () => {
      if (idx >= SCENES.length) {
        setIsRunning(false);
        setLastRunAt(new Date().toISOString().slice(11, 19) + ' UTC');
        return;
      }
      const currentIdx = idx;
      setSelectedIndex(currentIdx);
      setStatuses((prev) => prev.map((s, i) => (i === currentIdx ? 'checking' : s)));

      timerRef.current = window.setTimeout(() => {
        setStatuses((prev) => prev.map((s, i) => (i === currentIdx ? 'verified' : s)));
        idx += 1;
        step();
      }, 180);
    };

    step();
  }, [stopTimer]);

  const resetWorkbench = useCallback(() => {
    stopTimer();
    setIsRunning(false);
    setStatuses(SCENES.map(() => 'pending'));
    setLastRunAt(null);
    setSelectedIndex(0);
  }, [stopTimer]);

  const statusText = (st: SceneStatus) => {
    if (st === 'verified') return es ? 'VERIFICADO' : 'VERIFIED';
    if (st === 'checking') return es ? 'CHECK...' : 'CHECKING';
    return es ? 'PENDIENTE' : 'PENDING';
  };

  const stages: { id: Stage; label: string }[] = [
    { id: 'manifest', label: es ? '01 Manifiesto' : '01 Manifest' },
    { id: 'verify', label: es ? '02 Verificar' : '02 Verify' },
    { id: 'export', label: es ? '03 Exportar' : '03 Export' },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % stages.length : (idx - 1 + stages.length) % stages.length;
    setStage(stages[nextIdx].id);
  };

  return (
    <div className={styles.shell} role="region" aria-label={es ? 'Banco interactivo Documentary Engine' : 'Documentary Engine interactive workbench'}>
      <div className={styles.topBar}>
        <div className={styles.titleBlock}>
          <p className={styles.eyebrow}>01 / Documentary Engine · {es ? 'Banco de producción' : 'Production workbench'}</p>
          <h3>{es ? 'Manifiesto → Verificar → Exportar' : 'Manifest → Verify → Export'}</h3>
        </div>
        <div className={styles.tabRow} role="tablist" aria-label={es ? 'Etapa del pipeline' : 'Pipeline stage'}>
          {stages.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={stage === item.id}
              className={styles.stageBtn}
              onClick={() => setStage(item.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <dl className={styles.telemetryRow}>
        <div>
          <dt>{es ? 'Duración total' : 'Total runtime'}</dt>
          <dd>{formatClock(totalSec)} (10:00)</dd>
        </div>
        <div>
          <dt>{es ? 'Escenas activas' : 'Curated scenes'}</dt>
          <dd>{SCENES.length} / 50</dd>
        </div>
        <div>
          <dt>{es ? 'Verificadas' : 'Verified'}</dt>
          <dd>
            {verifiedCount} / {SCENES.length}
          </dd>
        </div>
        <div>
          <dt>{es ? 'Codec / Subtítulos' : 'Codec / Captions'}</dt>
          <dd>H.264 · EN CC</dd>
        </div>
      </dl>

      <div className={styles.timelineRail}>
        <div className={styles.timelineMeta}>
          <span>00:00</span>
          <span>
            {es ? 'SELECCIÓN' : 'SELECTED'}: SC-{selected.index} · {formatClock(selected.start)}–{formatClock(selected.end)}
          </span>
          <span>{formatClock(totalSec)}</span>
        </div>
        <div className={styles.scrubberTrack} role="group" aria-label={es ? 'Línea de tiempo de escenas' : 'Scene timeline scrubber'}>
          {timeline.map((scene, idx) => (
            <button
              key={scene.id}
              type="button"
              className={styles.sceneBlock}
              style={{ flexGrow: scene.durationSec }}
              aria-pressed={selectedIndex === idx}
              data-status={statuses[idx]}
              title={`${scene.index} · ${scene.title[locale]} (${scene.durationSec}s)`}
              onClick={() => setSelectedIndex(idx)}
            >
              {scene.index}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.docGrid}>
        <ul className={styles.sceneList} aria-label={es ? 'Lista de escenas del manifiesto' : 'Manifest scene list'}>
          {timeline.map((scene, idx) => {
            const st = statuses[idx];
            return (
              <li key={scene.id}>
                <button
                  type="button"
                  className={styles.sceneRowBtn}
                  aria-pressed={selectedIndex === idx}
                  onClick={() => setSelectedIndex(idx)}
                >
                  <span className={styles.monoCell}>{scene.index}</span>
                  <span className={styles.monoCell}>{formatClock(scene.start)}</span>
                  <span className={styles.sceneName}>{scene.title[locale]}</span>
                  <span
                    className={`${styles.statusPill} ${
                      st === 'verified' ? styles.statusVerified : st === 'checking' ? styles.statusChecking : ''
                    }`}
                  >
                    {statusText(st)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className={styles.inspectorCard} aria-live="polite">
          <p className={styles.eyebrow}>
            {stage === 'manifest'
              ? es ? 'INSPECTOR DE MANIFIESTO' : 'MANIFEST INSPECTOR'
              : stage === 'verify'
                ? es ? 'ESTADO DE INTEGRIDAD' : 'INTEGRITY CHECK'
                : es ? 'PERFIL DE EXPORTACIÓN' : 'EXPORT PROFILE'}
          </p>
          <h4>
            {selected.index} · {selected.title[locale]}
          </h4>
          <blockquote className={styles.cueQuote}>{selected.cue[locale]}</blockquote>

          {stage === 'manifest' && (
            <dl className={styles.kvList}>
              <div>
                <dt>{es ? 'Tipo de asset' : 'Asset type'}</dt>
                <dd>{ASSET_LABELS[selected.asset][locale]}</dd>
              </div>
              <div>
                <dt>{es ? 'Archivo fuente' : 'Source file'}</dt>
                <dd>{selected.sourceFile}</dd>
              </div>
              <div>
                <dt>{es ? 'Ventana' : 'Window'}</dt>
                <dd>
                  {formatClock(selected.start)} → {formatClock(selected.end)} ({selected.durationSec}s)
                </dd>
              </div>
              <div>
                <dt>Codec</dt>
                <dd>{selected.codec}</dd>
              </div>
            </dl>
          )}

          {stage === 'verify' && (
            <dl className={styles.kvList}>
              <div>
                <dt>{es ? 'Estado' : 'Status'}</dt>
                <dd>{statusText(selectedStatus)}</dd>
              </div>
              <div>
                <dt>SHA-256 (sim)</dt>
                <dd>{selected.hash.slice(0, 16)}…{selected.hash.slice(-8)}</dd>
              </div>
              <div>
                <dt>{es ? 'Sincronía audio' : 'Audio sync'}</dt>
                <dd>{selectedStatus === 'verified' ? (es ? 'OK · ±0.0 ms' : 'OK · ±0.0 ms') : (es ? 'SIN EJECUTAR' : 'NOT RUN')}</dd>
              </div>
              <div>
                <dt>{es ? 'Última corrida' : 'Last run'}</dt>
                <dd>{lastRunAt ?? (es ? '—' : '—')}</dd>
              </div>
            </dl>
          )}

          {stage === 'export' && (
            <dl className={styles.kvList}>
              <div>
                <dt>{es ? 'Contenedor' : 'Container'}</dt>
                <dd>MP4 · H.264 / AAC 48kHz</dd>
              </div>
              <div>
                <dt>{es ? 'Subtítulos' : 'Captions'}</dt>
                <dd>EN WebVTT ({es ? 'validado' : 'validated'})</dd>
              </div>
              <div>
                <dt>{es ? 'Cierre de verificación' : 'Verification gate'}</dt>
                <dd>
                  {allVerified
                    ? es ? 'LISTO PARA EXPORTAR' : 'READY FOR EXPORT'
                    : es ? `FALTAN ${SCENES.length - verifiedCount} ESCENAS` : `${SCENES.length - verifiedCount} SCENES PENDING`}
                </dd>
              </div>
              <div>
                <dt>{es ? 'Aprobación editorial' : 'Editorial sign-off'}</dt>
                <dd>{es ? 'HUMANA REQUERIDA' : 'HUMAN REQUIRED'}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <div className={styles.footerActions}>
        <div className={styles.tabRow}>
          <button
            type="button"
            className={`${styles.actionBtn} ${styles.actionPrimary}`}
            onClick={runVerification}
            disabled={isRunning}
          >
            {isRunning
              ? es ? 'Verificando…' : 'Verifying…'
              : allVerified
                ? es ? 'Re-ejecutar verificación' : 'Re-run verification'
                : es ? 'Ejecutar verificación' : 'Run verification'}
          </button>
          <button type="button" className={styles.actionBtn} onClick={resetWorkbench} disabled={isRunning}>
            {es ? 'Reiniciar' : 'Reset'}
          </button>
        </div>

        {onCasePage ? (
          <a href="#product-demo" className={styles.inlineLink}>
            {es ? 'Ir al reproductor real' : 'Jump to film player'} ↓
          </a>
        ) : (
          <Link href="/projects/documentary-engine#product-demo" className={styles.inlineLink}>
            {es ? 'Ver película completa' : 'Open full film player'} ↗
          </Link>
        )}
      </div>
    </div>
  );
}
