/** Geometry for a shared object on a persistent canvas. No history or routing side effects. */
export type Frame = { left: number; top: number; width: number; height: number };
export type Pose = { dolly: number; turn: number; lift: number; key: number };
export const FLIGHT_MS = 420;
export const DESTINATION_WAIT_MS = 650;
export const clipped = (frame: Frame, w: number, h: number) => frame.width > 1 && frame.height > 1 &&
  frame.left < w && frame.top < h && frame.left + frame.width > 0 && frame.top + frame.height > 0;
export const ease = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const poseFor = (view: string | undefined): Pose => {
  if (view === 'case') return { dolly: .92, turn: -.19, lift: -.36, key: 1.12 };
  if (view === 'profile') return { dolly: .84, turn: .28, lift: .55, key: .83 };
  if (view === 'archive') return { dolly: .97, turn: -.11, lift: .6, key: .93 };
  return { dolly: 1.04, turn: .14, lift: 0, key: .98 };
};
export const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  dolly:mix(a.dolly,b.dolly,t), turn:mix(a.turn,b.turn,t), lift:mix(a.lift,b.lift,t), key:mix(a.key,b.key,t),
});
export function mixFrame(from: Frame, to: Frame, t: number): Frame {
  return { left:mix(from.left,to.left,t), top:mix(from.top,to.top,t), width:mix(from.width,to.width,t), height:mix(from.height,to.height,t) };
}
