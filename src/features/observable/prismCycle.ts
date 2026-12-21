// A complete loop has 20 distinct holds. The last morph targets 01, not a reset.
export const PRISM_VARIANTS = 20;
export const PRISM_HOLD_SECONDS = 2.35;
export const PRISM_STEP_SECONDS = 3.25;

export function samplePrismCycle(seconds: number) {
  const t = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const step = Math.floor(t / PRISM_STEP_SECONDS);
  const from = step % PRISM_VARIANTS;
  const to = (from + 1) % PRISM_VARIANTS;
  const u = Math.max(0, Math.min(1, (t - step * PRISM_STEP_SECONDS - PRISM_HOLD_SECONDS) / (PRISM_STEP_SECONDS - PRISM_HOLD_SECONDS)));
  // Zero velocity and acceleration at either end of the morph.
  const blend = u * u * u * (10 + u * (-15 + 6 * u));
  return { from, to, blend };
}
