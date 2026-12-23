type Orientation = { yaw: number; pitch: number };
type OrbitState = {
  yaw: number;
  pitch: number;
  targetYaw: number;
  targetPitch: number;
  vy: number;
  vp: number;
  lastT: number;
  dragging: boolean;
  resetting: boolean;
};
type Drag = { pointer: number; surface: HTMLButtonElement; seat: HTMLElement; x: number; y: number; moved: boolean };
const STEP = Math.PI / 8;
const TURN = Math.PI * 2;
const LIMIT = Math.PI * 0.35;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function mountObjectOrbit(wake: () => void, canInteract: () => boolean) {
  const states = new WeakMap<HTMLElement, OrbitState>();
  let drag: Drag | undefined;
  let skipClick: HTMLButtonElement | undefined;
  const target = (event: Event) => {
    if (!canInteract() || !(event.target instanceof Element)) return;
    const surface = event.target.closest<HTMLButtonElement>('button[data-object-orbit]');
    const seat = surface?.closest<HTMLElement>('[data-observable-ready="true"]');
    return surface && seat ? { surface, seat } : undefined;
  };
  const ensure = (seat: HTMLElement): OrbitState => {
    let state = states.get(seat);
    if (!state) {
      state = { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0, vy: 0, vp: 0, lastT: performance.now(), dragging: false, resetting: false };
      states.set(seat, state);
    }
    return state;
  };
  const impulse = (seat: HTMLElement, dYaw: number, dPitch = 0) => {
    const state = ensure(seat);
    state.targetYaw += dYaw;
    state.targetPitch = clamp(state.targetPitch + dPitch, -LIMIT, LIMIT);
    state.vy = 0;
    state.vp = 0;
    state.resetting = false;
    state.lastT = performance.now();
    wake();
  };
  const cancel = () => {
    if (!drag) return;
    const { surface, pointer, seat } = drag;
    drag = undefined;
    delete surface.dataset.dragging;
    if (surface.hasPointerCapture(pointer)) surface.releasePointerCapture(pointer);
    const state = states.get(seat);
    if (state) {
      state.dragging = false;
      if (performance.now() - state.lastT > 90) {
        state.vy = 0;
        state.vp = 0;
      }
      wake();
    }
  };
  const down = (e: PointerEvent) => {
    const hit = target(e);
    if (!hit || drag || e.button !== 0 || !e.isPrimary) return;
    skipClick = undefined;
    drag = { ...hit, pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    const existing = states.get(hit.seat);
    if (existing) {
      existing.vy = 0;
      existing.vp = 0;
      existing.resetting = false;
      existing.lastT = performance.now();
    }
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
    const now = performance.now();
    const state = ensure(drag.seat);
    const dt = Math.max(4, now - state.lastT);
    const frameScale = 16.67 / dt;
    const sensitivity = TURN / Math.max(160, drag.surface.clientWidth);
    const dYaw = dx * sensitivity;
    const dPitch = dy * sensitivity * 0.7;
    state.targetYaw += dYaw;
    state.targetPitch = clamp(state.targetPitch + dPitch, -LIMIT, LIMIT);
    state.vy = clamp(dYaw * frameScale, -0.09, 0.09);
    state.vp = clamp(dPitch * frameScale, -0.05, 0.05);
    state.dragging = true;
    state.resetting = false;
    state.lastT = now;
    drag.x = e.clientX;
    drag.y = e.clientY;
    wake();
  };
  const up = (e: PointerEvent) => { if (drag?.pointer === e.pointerId) cancel(); };
  const reset = (seat: HTMLElement) => {
    if (drag?.seat === seat) cancel();
    const state = states.get(seat);
    if (!state) return;
    // Wrap the visible angle, then return along the shortest arc to zero.
    state.yaw = ((((state.yaw + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
    state.targetYaw = 0;
    state.targetPitch = 0;
    state.vy = 0;
    state.vp = 0;
    state.dragging = false;
    state.resetting = true;
    wake();
  };
  const key = (e: KeyboardEvent) => {
    const hit = target(e);
    if (!hit || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    switch (e.key) {
      case 'ArrowLeft': impulse(hit.seat, -STEP, 0); break;
      case 'ArrowRight': impulse(hit.seat, STEP, 0); break;
      case 'ArrowUp': impulse(hit.seat, 0, -STEP / 2); break;
      case 'ArrowDown': impulse(hit.seat, 0, STEP / 2); break;
      case 'Home': reset(hit.seat); break;
      default: return;
    }
    e.preventDefault();
  };
  const click = (e: MouseEvent) => {
    if (canInteract() && e.target instanceof Element) {
      const button = e.target.closest<HTMLButtonElement>('button[data-object-reset]');
      const seat = button?.closest<HTMLElement>('[data-observable-ready="true"]');
      if (button && seat) {
        // The reset button hides when the orientation settles; retain focus on
        // the model's interaction surface instead of dropping it to the page.
        seat.querySelector<HTMLButtonElement>('button[data-object-orbit]')?.focus({ preventScroll: true });
        reset(seat);
        return;
      }
    }
    const hit = target(e);
    if (!hit) return;
    if (skipClick === hit.surface && e.detail > 0) { skipClick = undefined; return; }
    impulse(hit.seat, STEP, 0);
  };
  const step = (seat: HTMLElement, dtMs: number): Orientation | undefined => {
    const state = states.get(seat);
    if (!state) return undefined;
    const safeDt = clamp(dtMs, 1, 64);
    const dtScale = safeDt / 16.67;
    if (!state.dragging) {
      state.targetYaw += state.vy * dtScale;
      state.targetPitch = clamp(state.targetPitch + state.vp * dtScale, -LIMIT, LIMIT);
      const decay = Math.pow(0.91, dtScale);
      state.vy *= decay;
      state.vp *= decay;
      if (Math.abs(state.vy) < 0.00015) state.vy = 0;
      if (Math.abs(state.vp) < 0.00015) state.vp = 0;
    }
    const alpha = 1 - Math.exp(-safeDt * 0.014);
    state.yaw += (state.targetYaw - state.yaw) * alpha;
    state.pitch += (state.targetPitch - state.pitch) * alpha;
    if (
      state.resetting &&
      Math.abs(state.yaw) < 0.001 &&
      Math.abs(state.pitch) < 0.001 &&
      state.vy === 0 &&
      state.vp === 0
    ) {
      states.delete(seat);
      return undefined;
    }
    return { yaw: state.yaw, pitch: state.pitch };
  };

  document.addEventListener('pointerdown', down);
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
  document.addEventListener('lostpointercapture', up);
  document.addEventListener('keydown', key);
  document.addEventListener('click', click);
  return {
    get: (seat: HTMLElement): Orientation | undefined => {
      const state = states.get(seat);
      return state ? { yaw: state.yaw, pitch: state.pitch } : undefined;
    },
    set: (seat: HTMLElement, orientation: Orientation) => {
      const pitch = clamp(orientation.pitch, -LIMIT, LIMIT);
      states.set(seat, {
        yaw: orientation.yaw,
        pitch,
        targetYaw: orientation.yaw,
        targetPitch: pitch,
        vy: 0,
        vp: 0,
        lastT: performance.now(),
        dragging: false,
        resetting: false,
      });
    },
    clear: (seat: HTMLElement) => {
      if(drag?.seat===seat)cancel();
      states.delete(seat);
    },
    step,
    impulse,
    isDragging: (seat: HTMLElement) => states.get(seat)?.dragging === true,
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
