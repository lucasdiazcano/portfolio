// Public evidence from the already-published Perception film and credits.
// These entries describe the public export, not private production manifests.
export const productionEvidence = {
  es: [
    {
      time: 87, stamp: '01:27', heading: 'Material de origen', image: '/demos/production/frame-87.webp',
      alt: 'Fotograma del documental con una fotografía real del fondo de ojo izquierdo.',
      description: 'El fotograma contiene una fotografía de retina identificada como fotografía, no un render. El registro de fuentes incluye su página original y licencia CC0.',
      facts: [['Tipo','Fotografía'],['Crédito','CC0 · registro público']], sourceLabel: 'Fuentes y créditos',
    },
    {
      time: 145, stamp: '02:25', heading: 'Una instrucción verificable', image: '/demos/production/frame-145.webp',
      alt: 'Demostración de sombra sobre tablero; los dos parches centrales A y B muestran el valor 96.',
      description: 'El segmento público de subtítulos acompaña la comprobación visual: ambos parches tienen idénticos valores RGB. El manifiesto de edición no es público; se muestra la evidencia del corte, no un archivo interno.',
      facts: [['Subtítulo','02:23–02:27'],['Valores fuente','RGB 96 / 96 / 96']], sourceLabel: 'Fuentes y créditos',
    },
    {
      time: 508, stamp: '08:28', heading: 'Imagen, narración y montaje', image: '/demos/production/frame-508.webp',
      alt: 'Fotograma del capítulo materia y acción con nube, líquido y cristal procedurales.',
      description: 'El corte combina tres modelos procedurales de materia con la explicación de las pistas visuales. No son imágenes de una transición de fase real. El video permite comprobar el momento preciso de la frase sin adelantar la reproducción.',
      facts: [['Pista','Narración inglesa'],['Corte','08:25–08:30']], sourceLabel: 'Fuentes y créditos',
    },
    {
      time: 250, stamp: '04:10', heading: 'Comprobación de la entrega', image: '/demos/production/frame-250.webp',
      alt: 'Dos barras de igual ancho aparente entre líneas convergentes.',
      description: 'La demostración geométrica es ilustrativa. El archivo final publicado fue medido con el analizador de medios; estas cifras son del MP4 real, no una estimación de calidad.',
      facts: [['Duración','600.000 s'],['Imagen','1280 × 720 · 24 fps'],['Cuadros','14 400'],['Audio','AAC · 48 kHz · estéreo']], sourceLabel: 'Fuentes y créditos',
    },
  ],
  en: [
    {
      time: 87, stamp: '01:27', heading: 'Source material', image: '/demos/production/frame-87.webp',
      alt: 'Film frame showing an actual left-eye fundus photograph.',
      description: 'This frame contains retinal photography identified as a photograph, not a render. The public source record includes its original page and CC0 license.',
      facts: [['Type','Photograph'],['Credit','CC0 · public record']], sourceLabel: 'Sources and credits',
    },
    {
      time: 145, stamp: '02:25', heading: 'A verifiable instruction', image: '/demos/production/frame-145.webp',
      alt: 'Checker-shadow demonstration; the central A and B patches display value 96.',
      description: 'The public caption cue accompanies the visual check: the two patches have identical RGB values. The private edit manifest is not exposed; this shows evidence from the cut, not an internal file.',
      facts: [['Caption','02:23–02:27'],['Source values','RGB 96 / 96 / 96']], sourceLabel: 'Sources and credits',
    },
    {
      time: 508, stamp: '08:28', heading: 'Picture, narration and assembly', image: '/demos/production/frame-508.webp',
      alt: 'Frame from the matter and action chapter showing procedural cloud, liquid and crystal studies.',
      description: 'The cut pairs three procedural matter models with the explanation of visual cues. These are not recordings of a real phase transition. The film lets you inspect the exact moment of the narration without automatically starting playback.',
      facts: [['Track','English narration'],['Cut','08:25–08:30']], sourceLabel: 'Sources and credits',
    },
    {
      time: 250, stamp: '04:10', heading: 'Delivery verification', image: '/demos/production/frame-250.webp',
      alt: 'Two equal-width bars between converging depth lines.',
      description: 'The geometric demonstration is illustrative. A media probe measured the published final file; these values describe the actual MP4, not an estimate of visual quality.',
      facts: [['Duration','600.000 s'],['Picture','1280 × 720 · 24 fps'],['Frames','14,400'],['Audio','AAC · 48 kHz · stereo']], sourceLabel: 'Sources and credits',
    },
  ],
} as const;
export type ProductionEvidence = typeof productionEvidence.es[number] | typeof productionEvidence.en[number];
export const documentaryEvidenceEvent = 'observable:documentary-evidence-seek';
