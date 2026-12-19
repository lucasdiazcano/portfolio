type Orientation = { yaw: number; pitch: number };
type Drag = { pointer: number; surface: HTMLButtonElement; seat: HTMLElement; x: number; y: number; moved: boolean };
const STEP = Math.PI / 8;
const TURN = Math.PI * 2;
const LIMIT = Math.PI * 0.35;

export function mountObjectOrbit(wake: () => void, canInteract: () => boolean) {
  const angles = new WeakMap<HTMLElement, Orientation>();
  let drag: Drag | undefined;
  let skipClick: HTMLButtonElement | undefined;
  const target = (event: Event) => {
    if (!canInteract() || !(event.target instanceof Element)) return;
    const surface = event.target.closest<HTMLButtonElement>('button[data-object-orbit]');
    const seat = surface?.closest<HTMLElement>('[data-observable-ready="true"]');
    return surface && seat ? { surface, seat } : undefined;
  };
  const rotate = (seat: HTMLElement, yaw: number, pitch: number) => {
    const old = angles.get(seat) ?? { yaw: 0, pitch: 0 };
    angles.set(seat, { yaw: (old.yaw + yaw) % TURN, pitch: Math.max(-LIMIT, Math.min(LIMIT, old.pitch + pitch)) });
    wake();
  };
  const cancel = () => {
    if (!drag) return;
    const { surface, pointer } = drag;
    drag = undefined;
    delete surface.dataset.dragging;
    if (surface.hasPointerCapture(pointer)) surface.releasePointerCapture(pointer);
  };
  const down = (e: PointerEvent) => {
    const hit = target(e);
    if (!hit || drag || e.button !== 0 || !e.isPrimary) return;
    skipClick = undefined;
    drag = { ...hit, pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    hit.surface.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    if (!drag.seat.isConnected || !canInteract()) { cancel(); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved && e.pointerType === 'touch' && Math.abs(dx) <= Math.abs(dy)) {
      cancel(); // Leave vertical gestures to native scrolling.
      return;
    }
    drag.moved = true;
    drag.surface.dataset.dragging = 'true';
    skipClick = drag.surface;
    const sensitivity = TURN / Math.max(160, drag.surface.clientWidth);
    rotate(drag.seat, dx * sensitivity, dy * sensitivity * 0.7);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const up = (e: PointerEvent) => { if (drag?.pointer === e.pointerId) cancel(); };
  const key = (e: KeyboardEvent) => {
    const hit = target(e);
    if (!hit || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    switch (e.key) {
      case 'ArrowLeft': rotate(hit.seat, -STEP, 0); break;
      case 'ArrowRight': rotate(hit.seat, STEP, 0); break;
      case 'ArrowUp': rotate(hit.seat, 0, -STEP / 2); break;
      case 'ArrowDown': rotate(hit.seat, 0, STEP / 2); break;
      case 'Home': angles.delete(hit.seat); wake(); break;
      default: return;
    }
    e.preventDefault();
  };
  const click = (e: MouseEvent) => {
    const hit = target(e);
    if (!hit) return;
    if (skipClick === hit.surface && e.detail > 0) { skipClick = undefined; return; }
    rotate(hit.seat, STEP, 0);
  };

  document.addEventListener('pointerdown', down);
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
  document.addEventListener('lostpointercapture', up);
  document.addEventListener('keydown', key);
  document.addEventListener('click', click);
  return {
    get: (seat: HTMLElement) => angles.get(seat),
    set: (seat: HTMLElement, orientation: Orientation) => angles.set(seat, orientation),
    cancel,
    dispose: () => {
      cancel();
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      document.removeEventListener('lostpointercapture', up);
      document.removeEventListener('keydown', key);
      document.removeEventListener('click', click);
    },
  };
}
