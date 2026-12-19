import {
  ACESFilmicToneMapping, AmbientLight, Box3, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShaderMaterial, SRGBColorSpace, Vector3, WebGLRenderer, Color,
} from 'three';
import { mountObjectOrbit } from './objectOrbit';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { artifacts, isArtifact, type ArtifactId } from './artifacts';
import { clipped, DESTINATION_WAIT_MS, ease, FLIGHT_MS, mix, mixFrame, mixPose, poseFor, type Frame, type Pose } from './choreography';

type Exhibit = { scene: Scene; key: DirectionalLight; orbit: Group; camera: PerspectiveCamera; model: Group; halo: Mesh<PlaneGeometry, ShaderMaterial>; angle: number; stage: number; parts: { node: Group; base: Vector3; delta: Vector3 }[] };
type Record = { el: HTMLElement; id: ArtifactId };
type Seat = Record & { r: Frame; pose: Pose; arrival?: number };
type Handoff = {
  id: ArtifactId; pathname: string; frame: Frame; pose: Pose;
  rotation: { yaw: number; pitch: number } | undefined; captured: number; start: number | null; landing: HTMLElement | null;
};
const handoffPaths = {
  documentary: /^\/(es|en)\/projects\/documentary-engine\/?$/,
  wiel: /^\/(es|en)\/projects\/wiel\/?$/,
  identity: /^\/(es|en)\/profile\/?$/,
} as const;
type Transferable = keyof typeof handoffPaths;
const isTransferable = (id: string | undefined): id is Transferable =>
  id !== undefined && Object.hasOwn(handoffPaths,id);
const bounded = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function mountField(canvas: HTMLCanvasElement): () => void {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, powerPreference: 'low-power', antialias: true });
  } catch { canvas.hidden = true; return () => undefined; }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const scenes = new Map<ArtifactId, Exhibit>();
  const pending = new Set<ArtifactId>();
  const failed = new Set<ArtifactId>();
  let sleeping = false;
  let disposed = false;
  let contextLost = false;
  let frame = 0;
  let last = 0;
  let busy = 0;
  let fast = 0;
  let vw = 0;
  let vh = 0;
  let ratio = 0;
  let quality = 1;
  let px = 0;
  let py = 0;
  let filteredX = 0;
  let filteredY = 0;
  let slots: Record[] = [];
  let listDirty = true;
  let activeUntil = 0;
  let flight: Handoff | null = null;
  let lastUrl = location.pathname;

  const gc = (model: Group) => {
    model.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.geometry.dispose();
      for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
        if (m instanceof MeshStandardMaterial) {
          for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap, m.aoMap, m.alphaMap]) tex?.dispose();
        }
        m.dispose();
      }
    });
  };
  const schedule = () => {
    if (!frame && !sleeping && !disposed && !contextLost) frame = requestAnimationFrame(draw);
  };
  const wake = (ms = 460) => {
    if (!frame) last = 0;
    activeUntil = Math.max(activeUntil, performance.now() + ms);
    schedule();
  };
  const controls = mountObjectOrbit(() => wake(260), () => !sleeping && !disposed && !contextLost);
  const loader = new GLTFLoader();
  function load(id: ArtifactId) {
    if (scenes.has(id) || failed.has(id) || pending.has(id)) return;
    if (pending.size >= 2) return;
    pending.add(id);
    loader.load(`/observable/${id}.glb`, (gltf) => {
      pending.delete(id);
      if (disposed) { gc(gltf.scene); return; }
      const b = new Box3().setFromObject(gltf.scene);
      const size = b.getSize(new Vector3());
      const length = Math.max(size.x, size.y, size.z);
      if (!Number.isFinite(length) || length < 0.0001) { gc(gltf.scene); failed.add(id); return; }
      const base = new Group();
      gltf.scene.position.sub(b.getCenter(new Vector3()));
      base.scale.setScalar(4.25 / length);
      base.add(gltf.scene);
      const orbit = new Group();
      orbit.add(base);
      const scene = new Scene();
      scene.add(orbit, new AmbientLight('#dae8ff', 0.38), new HemisphereLight('#daf2ff', '#213550', 1.28));
      const spec = artifacts[id];
      const key = new DirectionalLight(spec.key, 3.15);
      key.position.set(2.8, 5.4, 5);
      const rim = new DirectionalLight(spec.light, 2.8);
      rim.position.set(-3.2, 2.5, -4.5);
      const edge = new PointLight('#f4d6a7', 5.5, 12, 2);
      edge.position.set(4, -.7, -1);
      scene.add(key, rim, edge);
      const halo = new Mesh(new PlaneGeometry(7.4, 7.4), new ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { ink: { value: new Color(spec.light) }, activity: { value: 0 } },
        vertexShader: `varying vec2 p; void main(){p=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: `uniform vec3 ink;uniform float activity;varying vec2 p;void main(){
          float d=length(p);
          float rings=(1.0-smoothstep(.002,.008,abs(d-.49)))+.45*(1.0-smoothstep(.002,.007,abs(d-.64)));
          vec2 dots=abs(fract(p*22.0)-.5);
          float grid=(1.0-smoothstep(.035,.085,length(dots)))*(1.0-smoothstep(.3,.78,d));
          float ghost=(1.0-smoothstep(.05,.68,d))*.08;
          gl_FragColor=vec4(ink,(ghost+rings*.23+grid*.155)*(1.0+activity*.17));
        }`,
      }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = -1.45;
      halo.renderOrder = -1;
      scene.add(halo);
      const parts: Exhibit['parts'] = [];
      let root = gltf.scene;
      if (root.children.length === 1 && root.children[0] instanceof Group) root = root.children[0];
      for (const [i, node] of root.children.entries()) {
        if (!(node instanceof Group) || i > 18) continue;
        const center = new Box3().setFromObject(node).getCenter(new Vector3());
        const delta = center.sub(orbit.getWorldPosition(new Vector3())).normalize().multiplyScalar(.34);
        if (delta.lengthSq() < .0001) delta.set(i % 2 ? .19 : -.19, .11, 0);
        parts.push({ node, base: node.position.clone(), delta });
      }
      scenes.set(id, { scene, key, orbit, model: base, camera: new PerspectiveCamera(30, 1, .1, 60), parts, halo, angle: 0, stage: 0 });
      wake(520);
    }, undefined, () => { pending.delete(id); failed.add(id); schedule(); });
  }

  function draw(now: number) {
    frame = 0;
    if (disposed || sleeping || contextLost || document.hidden) return;
    if (listDirty) {
      listDirty = false;
      slots = Array.from(document.querySelectorAll<HTMLElement>('[data-observable]')).flatMap(el =>
        isArtifact(el.dataset.observable) ? [{ el, id: el.dataset.observable }] : []);
    }
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    let visible: Seat[] = slots.map(slot => ({
      ...slot, r: slot.el.getBoundingClientRect(), pose: poseFor(slot.el.dataset.observableView),
    })).filter(({r}) => clipped(r,w,h)).slice(0,3);
    const url = location.pathname;
    if (flight && flight.start === null && now - flight.captured > DESTINATION_WAIT_MS) flight = null;
    if (flight && url !== lastUrl && url !== flight.pathname) flight = null;
    lastUrl = url;
    if (flight && url === flight.pathname) {
      const arrival = slots.find(slot => slot.id === flight?.id &&
        (slot.el.dataset.observableView === 'case' || slot.el.dataset.observableView === 'profile'));
      if (flight.landing && (!arrival || flight.landing !== arrival.el)) {
        flight = null;
      } else if (arrival && flight) {
        const target = arrival.el.getBoundingClientRect();
        if (!clipped(target,w,h)) {
          flight = null;
        } else {
          if (!flight.landing && flight.rotation) controls.set(arrival.el, flight.rotation);
          flight.landing = arrival.el;
          flight.start ??= now;
          const progress = Math.min(1,(now-flight.start)/FLIGHT_MS);
          if (progress < 1) {
            const t = ease(progress);
            const r = mixFrame(flight.frame,target,t);
            const pose = mixPose(flight.pose,poseFor(arrival.el.dataset.observableView),t);
            // The same live object is transported; the destination does not draw a duplicate.
            visible = visible.filter(slot => slot.id !== arrival.id).slice(0,2);
            if (clipped(r,w,h)) visible.push({ ...arrival,r,pose,arrival:t });
            canvas.dataset.routeFlight = arrival.id;
            canvas.dataset.flightProgress = t.toFixed(3);
            activeUntil = Math.max(activeUntil,now+FLIGHT_MS+100);
          } else {
            flight = null;
          }
        }
      }
    }
    if (!flight || flight.start === null) {
      delete canvas.dataset.routeFlight;
      delete canvas.dataset.flightProgress;
    }
    // Portrait connections have less headroom: don't prefetch offscreen geometry.
    const near = w < 720 ? undefined : slots.find(({ el, id }) => {
      if (scenes.has(id) || failed.has(id)) return false;
      const r = el.getBoundingClientRect();
      return r.top >= h && r.top < h * 1.36;
    });
    for (const item of visible) load(item.id);
    if (near && visible.length && pending.size === 0) load(near.id);
    const dt = last ? now - last : 16.67;
    last = now;
    if (visible.some(x => scenes.has(x.id))) {
      if (dt > 38 && dt < 200) { busy++; fast = 0; }
      else if (dt < 23) { fast++; busy = Math.max(0, busy - 1); }
      if (busy > 16) { quality = Math.max(.56, quality - .17); busy = 0; }
      if (fast > 160) { quality = Math.min(1, quality + .12); fast = 0; }
    }
    const cap = w < 680 ? 1.15 : 1.65;
    const dpr = Math.round(Math.min(devicePixelRatio, cap) * quality * 100) / 100;
    if (vw !== w || vh !== h || ratio !== dpr) {
      vw = w; vh = h; ratio = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    }
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    filteredX += (px - filteredX) * .075;
    filteredY += (py - filteredY) * .075;
    let calls = 0;
    let triangles = 0;
    for (const { el, id, r, pose, arrival } of visible) {
      const exhibit = scenes.get(id);
      if (!exhibit) continue;
      const canvasLeft = Math.max(0, r.left);
      const canvasBottom = Math.max(0, h - (r.top + r.height));
      renderer.setViewport(r.left, h - (r.top + r.height), r.width, r.height);
      renderer.setScissor(canvasLeft, canvasBottom, Math.min(w, (r.left + r.width)) - canvasLeft, Math.min(h, h - r.top) - canvasBottom);
      renderer.clearDepth();
      const base = artifacts[id].camera;
      const goal = Number(el.closest<HTMLElement>('[data-observable-panel]')?.dataset.stage ?? '0');
      exhibit.stage += (goal - exhibit.stage) * .13;
      const view = exhibit.stage;
      const phase = bounded((h * .6 - r.top) / Math.max(h, r.height), -.7, 1.2);
      const camera = exhibit.camera;
      camera.aspect = r.width / r.height;
      camera.fov = r.width < r.height * 1.1 ? 36 : 30;
      const card = el.dataset.composition === 'hero';
      const shift = card && w > 800 ? -1.53 : 0;
      const dist = (w < 680 ? (card ? .86 : .96) : 1.0) * pose.dolly;
      camera.position.set((base[0] + .26 * view) * dist, (base[1] - .65 * phase + pose.lift) * dist, (base[2] - .18 * view) * dist);
      camera.lookAt(shift, .13, 0);
      camera.updateProjectionMatrix();
      const goalAngle = filteredX * .112 + phase * .32 + pose.turn;
      exhibit.angle = mix(exhibit.angle,goalAngle,arrival !== undefined ? .38 : .12);
      exhibit.key.intensity = 3.15 * pose.key;
      const manual = controls.get(el);
      exhibit.orbit.rotation.set(manual?.pitch ?? .045 * filteredY,
        manual ? pose.turn + manual.yaw : exhibit.angle, 0);
      if (manual) {
        el.dataset.objectYaw = manual.yaw.toFixed(4);
        el.dataset.objectPitch = manual.pitch.toFixed(4);
      } else {
        delete el.dataset.objectYaw;
        delete el.dataset.objectPitch;
      }
      exhibit.halo.material.uniforms.activity.value = view;
      for (const [index, part] of exhibit.parts.entries()) {
        const detail = Math.max(0, 1 - Math.abs(view - index) * .72) * Math.min(1, view);
        part.node.position.copy(part.base).addScaledVector(part.delta, .66 * detail);
      }
      renderer.render(exhibit.scene, camera);
      calls += renderer.info.render.calls;
      triangles += renderer.info.render.triangles;
      el.dataset.observableReady = 'true';
    }
    canvas.dataset.drawCalls = String(calls);
    canvas.dataset.triangles = String(triangles);
    canvas.dataset.ratio = String(ratio);
    canvas.dataset.lastDraw = String(Math.round(now));
    if (now < activeUntil && visible.some(item => scenes.has(item.id))) schedule();
    else last = 0;
  }

  const resize = () => wake();
  const startHandoff = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href]');
    if (!link) return;
    flight = null;  // a second navigation interrupts the visual only
    const id = link.dataset.artFlight;
    if (!isTransferable(id) || !scenes.has(id) || link.download || (link.target && link.target !== '_self')) return;
    if (link.origin !== location.origin || link.pathname === location.pathname || link.hash ||
        !handoffPaths[id].test(link.pathname) || link.pathname.split('/')[1] !== location.pathname.split('/')[1]) return;
    const root = link.closest('article, header');
    const nearby = Array.from((root ?? document).querySelectorAll<HTMLElement>('[data-observable]')).filter(el =>
      el.dataset.observable === id && el.dataset.observableReady === 'true');
    const source = nearby.find(el => clipped(el.getBoundingClientRect(),canvas.clientWidth,canvas.clientHeight));
    if (!source) return;
    flight = { id, pathname:link.pathname, frame: source.getBoundingClientRect(),
      pose:poseFor(source.dataset.observableView), rotation:controls.get(source), captured:performance.now(),start:null,landing:null };
    // Never intercept, await, or rewrite the native link.
    wake();
  };
  const cancelHandoff = () => { flight = null; wake(); };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX / Math.max(1, innerWidth) * 2 - 1;
    py = e.clientY / Math.max(1, innerHeight) * 2 - 1;
    wake(260);
  };
  const visibility = () => {
    sleeping = document.hidden;
    if (sleeping) { flight = null; controls.cancel(); }
    last = 0;
    if (sleeping && frame) { cancelAnimationFrame(frame); frame = 0; }
    if (!sleeping) wake();
  };
  const mutation = new MutationObserver(() => { listDirty = true; wake(); });
  mutation.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-stage'] });
  function restorePosters() {
    for (const { el } of slots) {
      delete el.dataset.observableReady;
      delete el.dataset.objectYaw;
      delete el.dataset.objectPitch;
    }
  }
  const lost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    controls.cancel();
    flight = null;
    delete canvas.dataset.routeFlight;
    delete canvas.dataset.flightProgress;
    restorePosters();
  };
  const restored = () => { contextLost = false; last = 0; wake(); };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  document.addEventListener('click',startHandoff,true);
  window.addEventListener('popstate',cancelHandoff);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', resize, { passive: true });
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  wake();
  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    mutation.disconnect();
    controls.dispose();
    document.removeEventListener('click',startHandoff,true);
    window.removeEventListener('popstate',cancelHandoff);
    window.removeEventListener('resize', resize);
    window.removeEventListener('scroll', resize);
    window.removeEventListener('pointermove', onPointer);
    document.removeEventListener('visibilitychange', visibility);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
    restorePosters();
    scenes.forEach(scene => { gc(scene.model); scene.halo.geometry.dispose(); scene.halo.material.dispose(); });
    scenes.clear();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
