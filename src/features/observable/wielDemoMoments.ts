/** The three witnessed, non-contiguous intervals in the public 24 fps Wiel film.
 * The full product-demo player is not bounded by these presentation intervals.
 */
export const WIEL_DEMO_DURATION = 2920 / 24;
export const wielDemoMoments=[
 {id:'market',frame:240,start:179/24,end:447/24,anchor:'wiel-simulator',label:{en:'Market',es:'Mercado'},title:{en:'From a market list to a chart',es:'Del mercado al gráfico'},body:{en:'Recorded public demo: asset lists, volume rankings and the selected chart.',es:'Demo pública grabada: listas de activos, ranking de volumen y gráfico seleccionado.'},link:{en:'Try the local simulator',es:'Probar el simulador local'}},
 {id:'voice',frame:912,start:794/24,end:1102/24,anchor:'intention-flow',label:{en:'Voice & intent',es:'Voz e intención'},title:{en:'An instruction before an order',es:'Una instrucción antes de una orden'},body:{en:'The interface supports text and voice; the recorded microphone remains inactive.',es:'La interfaz admite texto y voz; en la grabación el micrófono permanece desactivado.'},link:{en:'Inspect the intent flow',es:'Inspeccionar el flujo de intención'}},
 {id:'rules',frame:1776,start:1596/24,end:1866/24,anchor:'causal-audit',label:{en:'Rule test',es:'Ensayo de reglas'},title:{en:'Inspect a losing strategy',es:'Inspeccioná una estrategia que perdió'},body:{en:'The recorded historical test returned −1.04%. It is not a prediction or a recommendation.',es:'El ensayo histórico grabado arrojó −1,04 %. No es una predicción ni una recomendación.'},link:{en:'Explore the causal audit',es:'Explorar la auditoría causal'}},
] as const;

/** Gaps intentionally have no active moment. Keep the fractional media clock. */
export function activeWielDemoMoment(seconds: number): number {
  return wielDemoMoments.findIndex(moment => seconds >= moment.start && seconds < moment.end);
}

/** Native Chromium reports currentTime to whole microseconds. Compare both
 * operands at the same precision, without changing exact source frame times.
 */
export function activeWielMediaMoment(seconds: number): number {
  const clock = Math.round(seconds * 1e6);
  return wielDemoMoments.findIndex(moment =>
    clock >= Math.round(moment.start * 1e6) && clock < Math.round(moment.end * 1e6));
}
