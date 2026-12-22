/** A fullscreen element outside the fixed canvas occludes the entire field. */
export function fieldSuspension<T>(
  hidden: boolean,
  fullscreen: { contains(node: T): boolean } | null,
  canvas: T,
  nativeVideoFullscreen: boolean,
): 'hidden' | 'fullscreen' | undefined {
  if (hidden) return 'hidden';
  if (nativeVideoFullscreen || (fullscreen && !fullscreen.contains(canvas))) return 'fullscreen';
  return undefined;
}
