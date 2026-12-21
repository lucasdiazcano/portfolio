import {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, Box3, BufferAttribute, BufferGeometry,
  DirectionalLight, EdgesGeometry, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh,
  LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, Object3D, OctahedronGeometry,
  PerspectiveCamera, PlaneGeometry, PointLight, Points, Scene, ShaderMaterial, SRGBColorSpace,
  TorusGeometry, Vector3, WebGLRenderer, Color,
} from 'three';
import { mountObjectOrbit } from './objectOrbit';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { artifacts, isArtifact, type ArtifactId } from './artifacts';
import { clipped, DESTINATION_WAIT_MS, ease, FLIGHT_MS, mix, mixFrame, mixPose, poseFor, type Frame, type Pose } from './choreography';

type Exhibit = {
  scene: Scene;
  key: DirectionalLight;
  cursorLight: PointLight;
  orbit: Group;
  camera: PerspectiveCamera;
  model: Group;
  baseScale: number;
  halo: Mesh<PlaneGeometry, ShaderMaterial>;
  angle: number;
  stage: number;
  parts: { node: Object3D; base: Vector3; delta: Vector3 }[];
};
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
  renderer.toneMappingExposure = 1.26;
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
  let clientX = -9999;
  let clientY = -9999;
  let hasPointer = false;
  let filteredX = 0;
  let filteredY = 0;
  const revealStart = new WeakMap<HTMLElement, number>();
  const hoverLevel = new WeakMap<HTMLElement, number>();
  let slots: Record[] = [];
  let listDirty = true;
  let activeUntil = 0;
  let flight: Handoff | null = null;
  let lastUrl = location.pathname;

  // Giant living 3D background sculpture (Orbital Astrolabe / Geodesic Beacon)
  // rendered in the same WebGL context behind every route and exhibit.
  const bgScene = new Scene();
  const bgCamera = new PerspectiveCamera(42, 1, 0.1, 80);
  bgCamera.position.set(0, 0, 14.5);
  const bgRoot = new Group();
  bgScene.add(bgRoot);
  const bgDisposables: { dispose: () => void }[] = [];

  const shellGeo = new IcosahedronGeometry(3.45, 2);
  const shellMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uCyan: { value: new Color('#7fd3ff') },
      uBrass: { value: new Color('#e1bd85') },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      void main() {
        float pulse = 1.0 + sin(uTime * 0.55 + position.y * 0.9) * 0.012;
        vec3 displaced = position * pulse;
        vObjPos = position;
        vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
        vViewPos = -mv.xyz;
        vNormalW = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFade;
      uniform vec3 uCyan;
      uniform vec3 uBrass;
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewPos);
        float ndv = 1.0 - max(0.0, dot(N, V));
        float fCyan = pow(ndv, 2.4);
        float fWhite = pow(ndv, 2.9);
        float fBrass = pow(ndv, 3.5);
        vec3 fresnelCol = uCyan * fCyan * 0.24 + vec3(0.92, 0.97, 1.0) * fWhite * 0.14 + uBrass * fBrass * 0.18;
        float lonAngle = atan(vObjPos.z, vObjPos.x);
        float lat = 1.0 - smoothstep(0.0, 0.085, abs(fract(vObjPos.y * 1.15 - uTime * 0.06) - 0.5));
        float lon = 1.0 - smoothstep(0.0, 0.055, abs(fract(lonAngle * 1.909859) - 0.5));
        float energyPulse = smoothstep(0.92, 1.0, sin(vObjPos.y * 2.4 - uTime * 1.1));
        float lonPulse = smoothstep(0.94, 1.0, sin(lonAngle * 3.0 + uTime * 0.75));
        float sweep = 0.5 + 0.5 * sin(vObjPos.y * 0.8 - uTime * 0.48);
        vec3 gridCol = mix(uCyan, uBrass, smoothstep(0.55, 1.0, sweep) * 0.45);
        vec3 filamentCol = mix(uCyan, uBrass, 0.55) * (energyPulse * 0.28 + lonPulse * 0.16) * (0.4 + fCyan * 0.9);
        float gridAlpha = (lat * 0.085 + lon * 0.05) * (0.35 + fCyan * 0.85);
        vec3 col = fresnelCol + gridCol * gridAlpha + filamentCol;
        float alpha = clamp(length(col) * 0.76, 0.0, 0.92) * uFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const shellMesh = new Mesh(shellGeo, shellMat);
  bgRoot.add(shellMesh);
  const shellEdgesGeo = new EdgesGeometry(shellGeo, 12);
  const shellEdgesMat = new LineBasicMaterial({ color: '#7ccbf4', transparent: true, opacity: 0.16, depthWrite: false, blending: AdditiveBlending });
  const shellEdges = new LineSegments(shellEdgesGeo, shellEdgesMat);
  bgRoot.add(shellEdges);
  bgDisposables.push(shellGeo, shellMat, shellEdgesGeo, shellEdgesMat);

  const coreGeo = new OctahedronGeometry(1.45, 1);
  const coreEdgesGeo = new EdgesGeometry(coreGeo, 1);
  const coreMat = new MeshStandardMaterial({ color: '#0e2234', emissive: '#3b82b8', emissiveIntensity: 0.35, metalness: 0.65, roughness: 0.28, flatShading: true, transparent: true, opacity: 0.58 });
  const coreMesh = new Mesh(coreGeo, coreMat);
  const coreEdgesMat = new LineBasicMaterial({ color: '#e1bd85', transparent: true, opacity: 0.26, depthWrite: false, blending: AdditiveBlending });
  coreMesh.add(new LineSegments(coreEdgesGeo, coreEdgesMat));
  bgRoot.add(coreMesh);
  bgDisposables.push(coreGeo, coreEdgesGeo, coreMat, coreEdgesMat);

  const ringSpecs = [
    { r: 4.55, tube: 0.032, color: '#e8c48b', opacity: 0.36, tiltX: 1.18, tiltZ: 0.22 },
    { r: 3.98, tube: 0.022, color: '#87dbff', opacity: 0.30, tiltX: 0.62, tiltZ: -0.45 },
    { r: 2.85, tube: 0.018, color: '#a8e3ff', opacity: 0.24, tiltX: -0.78, tiltZ: 0.68 },
    { r: 5.25, tube: 0.012, color: '#e8c48b', opacity: 0.26, tiltX: 0.18, tiltZ: 1.38 },
  ];
  const bgRings = ringSpecs.map((spec) => {
    const g = new TorusGeometry(spec.r, spec.tube, 10, 96);
    const m = new MeshStandardMaterial({
      color: spec.color, emissive: spec.color, emissiveIntensity: 0.25,
      metalness: 0.72, roughness: 0.24, transparent: true, opacity: spec.opacity, depthWrite: false,
    });
    const mesh = new Mesh(g, m);
    mesh.rotation.set(spec.tiltX, 0, spec.tiltZ);
    bgRoot.add(mesh);
    bgDisposables.push(g, m);
    return { mesh, mat: m, ...spec };
  });

  // 6 glowing orbital satellite nodes riding the 3 primary torus rings (single instanced draw call)
  const satSpecs = [
    { ring: 0, speed: 0.42, phase: 0.4, color: '#87dbff' },
    { ring: 0, speed: 0.42, phase: 3.54, color: '#f2cf97' },
    { ring: 1, speed: -0.58, phase: 1.1, color: '#f2cf97' },
    { ring: 1, speed: -0.58, phase: 4.24, color: '#b6ebff' },
    { ring: 2, speed: 0.76, phase: 2.0, color: '#87dbff' },
    { ring: 2, speed: 0.76, phase: 5.14, color: '#e8c48b' },
  ];
  const satGeo = new IcosahedronGeometry(0.085, 0);
  const satMat = new MeshStandardMaterial({
    color: '#ffffff', emissive: '#b6ebff', emissiveIntensity: 0.9,
    metalness: 0.35, roughness: 0.18, transparent: true, opacity: 0.88, depthWrite: false,
  });
  const satellites = new InstancedMesh(satGeo, satMat, satSpecs.length);
  const satColor = new Color();
  for (let i = 0; i < satSpecs.length; i++) {
    satellites.setColorAt(i, satColor.set(satSpecs[i].color));
  }
  if (satellites.instanceColor) satellites.instanceColor.needsUpdate = true;
  bgRoot.add(satellites);
  bgDisposables.push(satGeo, satMat, satellites);
  const satDummy = new Object3D();
  const satPos = new Vector3();

  // Custom-shader twinkling depth starfield (single draw call)
  const moteCount = 320;
  const motePositions = new Float32Array(moteCount * 3);
  const moteScales = new Float32Array(moteCount);
  const motePhases = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const u = ((i * 0.61803398875) % 1);
    const v = ((i * 0.38196601125 + 0.13) % 1);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const radius = 3.2 + (i % 11) * 0.82;
    motePositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    motePositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.78;
    motePositions[i * 3 + 2] = radius * Math.cos(phi);
    moteScales[i] = 0.65 + ((i * 17) % 10) * 0.14;
    motePhases[i] = ((i * 0.754877666) % 1) * Math.PI * 2;
  }
  const moteGeo = new BufferGeometry();
  moteGeo.setAttribute('position', new BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aScale', new BufferAttribute(moteScales, 1));
  moteGeo.setAttribute('aPhase', new BufferAttribute(motePhases, 1));
  const moteMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uPixelRatio: { value: 1 },
      uCyan: { value: new Color('#b6ebff') },
      uGold: { value: new Color('#f3d9a8') },
    },
    vertexShader: `
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      varying float vTint;
      varying float vDepth;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mv.z);
        float scint = 0.55 + 0.45 * sin(uTime * (1.1 + fract(aPhase) * 1.4) + aPhase * 3.0);
        vTwinkle = scint;
        vTint = fract(aPhase * 1.73);
        vDepth = smoothstep(28.0, 7.0, dist);
        gl_PointSize = clamp(aScale * uPixelRatio * (48.0 / dist) * (0.85 + scint * 0.3), 1.5, 13.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uFade;
      uniform vec3 uCyan;
      uniform vec3 uGold;
      varying float vTwinkle;
      varying float vTint;
      varying float vDepth;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float disc = smoothstep(0.5, 0.05, d);
        float core = smoothstep(0.22, 0.0, d);
        vec3 col = mix(uCyan, uGold, smoothstep(0.55, 0.95, vTint));
        col += vec3(0.35) * core;
        float alpha = disc * (0.28 + 0.52 * vTwinkle) * vDepth * 0.65 * uFade;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const motes = new Points(moteGeo, moteMat);
  bgScene.add(motes);
  bgDisposables.push(moteGeo, moteMat);

  const bgKey = new DirectionalLight('#dcefff', 2.0);
  bgKey.position.set(5, 6, 8);
  const bgRim = new DirectionalLight('#e1bd85', 1.4);
  bgRim.position.set(-6, -3, -5);
  bgScene.add(new AmbientLight('#7ea8c4', 0.5), bgKey, bgRim);
  let bgX = 2.4;
  let bgY = 0.0;
  let bgScale = 1.0;
  let bgFade = 1.0;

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
    if (pending.size >= 4) return;
    pending.add(id);
    loader.load(`/observable/${id}.glb`, (gltf) => {
      pending.delete(id);
      if (disposed) { gc(gltf.scene); return; }
      const b = new Box3().setFromObject(gltf.scene);
      const size = b.getSize(new Vector3());
      const length = Math.max(size.x, size.y, size.z);
      if (!Number.isFinite(length) || length < 0.0001) { gc(gltf.scene); failed.add(id); return; }
      const base = new Group();
      const baseScale = 4.25 / length;
      gltf.scene.position.sub(b.getCenter(new Vector3()));
      base.scale.setScalar(baseScale);
      base.add(gltf.scene);
      const orbit = new Group();
      orbit.add(base);
      const scene = new Scene();
      scene.add(orbit, new AmbientLight('#dae8ff', 0.58), new HemisphereLight('#e4f6ff', '#2f4b6e', 1.55));
      const spec = artifacts[id];
      const key = new DirectionalLight(spec.key, 3.55);
      key.position.set(2.8, 5.4, 5);
      const rim = new DirectionalLight(spec.light, 3.1);
      rim.position.set(-3.2, 2.5, -4.5);
      const edge = new PointLight('#f2cf97', 6.2, 12, 2);
      edge.position.set(4, -.7, -1);
      const cursorLight = new PointLight('#c6ecff', 4.2, 14, 1.8);
      cursorLight.position.set(0, 1.4, 4.2);
      scene.add(key, rim, edge, cursorLight);
      const halo = new Mesh(new PlaneGeometry(7.8, 7.8), new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uInk: { value: new Color(spec.light) },
          uBrass: { value: new Color('#e8c48b') },
          uActivity: { value: 0 },
          uHover: { value: 0 },
          uEntrance: { value: 0 },
        },
        vertexShader: `varying vec2 p; void main(){p=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uInk;
          uniform vec3 uBrass;
          uniform float uActivity;
          uniform float uHover;
          uniform float uEntrance;
          varying vec2 p;
          void main(){
            float ent = clamp(uEntrance, 0.001, 1.0);
            float d = length(p);
            float dr = d / mix(0.68, 1.0, ent);
            float angle = atan(p.y, p.x);

            // 1. Concentric precision rings
            float primaryRing = 1.0 - smoothstep(0.002, 0.009, abs(dr - 0.50));
            float innerRing = (1.0 - smoothstep(0.0015, 0.007, abs(dr - 0.34))) * 0.65;
            float dashMask = smoothstep(-0.08, 0.08, sin(angle * 24.0 + uTime * 0.25));
            float outerRing = (1.0 - smoothstep(0.002, 0.008, abs(dr - 0.68))) * dashMask * 0.72;

            // 2. 36 rotating vernier degree ticks + 4 cardinal brass crosshairs
            float tickBand = smoothstep(0.495, 0.505, dr) * (1.0 - smoothstep(0.555, 0.565, dr));
            float ticks = smoothstep(0.84, 0.96, cos(angle * 36.0 - uTime * 0.18)) * tickBand * 0.55;
            float crossBand = smoothstep(0.42, 0.44, dr) * (1.0 - smoothstep(0.70, 0.72, dr));
            float crossHair = smoothstep(0.992, 0.999, abs(cos(angle * 2.0 + uTime * 0.08))) * crossBand * 0.85;

            // 3. Rotating radar telemetry sweep wedge
            float sweepAngle = mod(angle + uTime * 0.65, 6.2831853);
            float insideDial = smoothstep(0.08, 0.16, dr) * (1.0 - smoothstep(0.64, 0.70, dr));
            float wedge = (1.0 - smoothstep(0.0, 1.35, sweepAngle)) * insideDial * 0.16;
            float lead = (1.0 - smoothstep(0.0, 0.032, sweepAngle)) * insideDial * 0.42;

            // 4. Expanding pulse wave
            float pulsePhase = fract(uTime * 0.22);
            float pulseR = mix(0.12, 0.78, pulsePhase);
            float pulseFade = sin(pulsePhase * 3.1415926);
            float pulse = (1.0 - smoothstep(0.002, 0.022, abs(dr - pulseR))) * pulseFade * (0.24 + uActivity * 0.26 + uHover * 0.34);

            // 5. Soft volumetric core floor bounce
            float coreGlow = exp(-dr * dr * 7.5) * (0.14 + uHover * 0.07);

            float boost = 1.0 + uActivity * 0.18 + uHover * 0.26;
            vec3 cyanPart = uInk * (coreGlow + (primaryRing * 0.30 + innerRing * 0.22 + outerRing * 0.20 + ticks * 0.24 + wedge + pulse * 0.45) * boost);
            vec3 brassPart = uBrass * ((crossHair * 0.36 + lead * 0.30 + wedge * 0.42) * boost);
            vec3 col = cyanPart + brassPart;
            float vignette = 1.0 - smoothstep(0.76, 0.98, d);
            float alpha = clamp(length(col) * 0.95, 0.0, 0.95) * vignette * ent;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = -1.45;
      halo.renderOrder = -1;
      scene.add(halo);
      const parts: Exhibit['parts'] = [];
      let root = gltf.scene;
      if (root.children.length === 1 && root.children[0] instanceof Group) root = root.children[0];
      for (const [i, node] of root.children.entries()) {
        if ((!(node instanceof Group) && !(node instanceof Mesh)) || i > 18) continue;
        const center = new Box3().setFromObject(node).getCenter(new Vector3());
        const delta = center.sub(orbit.getWorldPosition(new Vector3())).normalize().multiplyScalar(.55);
        if (delta.lengthSq() < .0001) delta.set(i % 2 ? .28 : -.28, .16, 0);
        parts.push({ node, base: node.position.clone(), delta });
      }
      scenes.set(id, {
        scene, key, cursorLight, orbit, model: base, baseScale,
        camera: new PerspectiveCamera(30, 1, .1, 60), parts, halo, angle: 0, stage: 0,
      });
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
    })).filter(({r}) => clipped(r,w,h)).slice(0,8);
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
            visible = visible.filter(slot => slot.id !== arrival.id).slice(0,7);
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
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    filteredX += (px - filteredX) * .075;
    filteredY += (py - filteredY) * .075;
    // Render giant living 3D background monument full-viewport behind exhibits
    const tSec = now * 0.001;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - h);
    const scrollProgress = bounded(window.scrollY / maxScroll, 0, 1);
    const isProjects = url.includes('/projects');
    const isProfile = url.includes('/profile');
    const isBlog = url.includes('/blog');
    const targetBgX = w < 680 ? 0 : isProjects ? -2.2 : isProfile ? 2.1 : isBlog ? -1.4 : 2.35;
    const targetBgY = (scrollProgress - 0.35) * -1.8 + Math.sin(tSec * 0.36) * 0.16;
    const targetBgScale = (w < 680 ? 0.88 : 1.12) + Math.sin(tSec * 0.42) * 0.018 - scrollProgress * 0.12;
    const targetBgFade = scrollProgress <= 0.08 ? 1 : mix(1, 0.32, ease((scrollProgress - 0.08) / 0.18));
    bgX += (targetBgX + filteredX * 0.55 - bgX) * 0.045;
    bgY += (targetBgY - filteredY * 0.35 - bgY) * 0.045;
    bgScale += (targetBgScale - bgScale) * 0.045;
    bgFade += (targetBgFade - bgFade) * 0.08;
    bgCamera.aspect = w / h;
    bgCamera.updateProjectionMatrix();
    bgRoot.position.set(bgX, bgY, -1.5 - scrollProgress * 1.6);
    bgRoot.scale.setScalar(bgScale);
    bgRoot.rotation.set(
      0.16 + Math.sin(tSec * 0.21) * 0.08 + filteredY * 0.14 + scrollProgress * 0.45,
      tSec * 0.085 + filteredX * 0.18 + scrollProgress * 1.15,
      Math.cos(tSec * 0.17) * 0.05,
    );
    coreMesh.rotation.set(-tSec * 0.16, -tSec * 0.22, tSec * 0.09);
    shellEdges.rotation.y = -tSec * 0.03;
    bgRings[0].mesh.rotation.y = tSec * 0.11;
    bgRings[0].mesh.rotation.x = bgRings[0].tiltX + Math.sin(tSec * 0.27) * 0.08;
    bgRings[1].mesh.rotation.y = -tSec * 0.15;
    bgRings[1].mesh.rotation.z = bgRings[1].tiltZ + Math.cos(tSec * 0.23) * 0.09;
    bgRings[2].mesh.rotation.x = bgRings[2].tiltX + tSec * 0.19;
    bgRings[3].mesh.rotation.y = tSec * 0.065;
    bgRings[3].mesh.rotation.x = bgRings[3].tiltX + Math.cos(tSec * 0.14) * 0.12;
    for (let i = 0; i < 3; i++) bgRings[i].mesh.updateMatrix();
    for (let i = 0; i < satSpecs.length; i++) {
      const s = satSpecs[i];
      const ring = bgRings[s.ring];
      const theta = tSec * s.speed + s.phase;
      satPos.set(Math.cos(theta) * ring.r, Math.sin(theta) * ring.r, 0).applyMatrix4(ring.mesh.matrix);
      satDummy.position.copy(satPos);
      satDummy.rotation.set(tSec * 0.9 + s.phase, tSec * 1.2, 0);
      satDummy.scale.setScalar(0.85 + 0.25 * Math.sin(tSec * 2.2 + s.phase));
      satDummy.updateMatrix();
      satellites.setMatrixAt(i, satDummy.matrix);
    }
    satellites.instanceMatrix.needsUpdate = true;
    satMat.opacity = 0.88 * bgFade;
    satMat.emissiveIntensity = 0.9 * bgFade;
    motes.rotation.set(tSec * 0.018 + scrollProgress * 0.3, -tSec * 0.032 + filteredX * 0.08, 0);
    shellMat.uniforms.uTime.value = tSec;
    shellMat.uniforms.uFade.value = bgFade;
    shellEdgesMat.opacity = 0.16 * bgFade;
    coreMat.opacity = 0.58 * bgFade;
    coreMat.emissiveIntensity = 0.35 * bgFade;
    coreEdgesMat.opacity = 0.26 * bgFade;
    for (const ring of bgRings) {
      ring.mat.opacity = ring.opacity * bgFade;
      ring.mat.emissiveIntensity = 0.25 * bgFade;
    }
    moteMat.uniforms.uTime.value = tSec;
    moteMat.uniforms.uFade.value = bgFade;
    moteMat.uniforms.uPixelRatio.value = dpr;
    renderer.setViewport(0, 0, w, h);
    renderer.render(bgScene, bgCamera);
    let calls = renderer.info.render.calls;
    let triangles = renderer.info.render.triangles;
    renderer.setScissorTest(true);
    for (const { el, id, r, pose, arrival } of visible) {
      const exhibit = scenes.get(id);
      if (!exhibit) continue;
      const canvasLeft = Math.max(0, r.left);
      const canvasBottom = Math.max(0, h - (r.top + r.height));
      const scissorW = Math.min(w, r.left + r.width) - canvasLeft;
      const scissorH = Math.min(h, h - r.top) - canvasBottom;
      if (scissorW <= 0 || scissorH <= 0) continue;
      renderer.setViewport(r.left, h - (r.top + r.height), r.width, r.height);
      renderer.setScissor(canvasLeft, canvasBottom, scissorW, scissorH);
      const card = el.dataset.composition === 'hero';
      if (!card) {
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
      } else {
        renderer.clearDepth();
      }
      const base = artifacts[id].camera;
      const goal = Number(el.closest<HTMLElement>('[data-observable-panel]')?.dataset.stage ?? '0');
      exhibit.stage += (goal - exhibit.stage) * .16;
      const view = exhibit.stage;
      const phase = bounded((h * .6 - r.top) / Math.max(h, r.height), -.7, 1.2);
      const camera = exhibit.camera;
      camera.aspect = r.width / r.height;
      camera.fov = r.width < r.height * 1.1 ? 36 : 30;
      const desktopHero = card && w > 800;
      const dist = (w < 680 ? (card ? .86 : .96) : 1.0) * pose.dolly;
      camera.position.set(
        (base[0] + .95 * view) * dist,
        (base[1] - .65 * phase + pose.lift + .35 * Math.sin(view * 1.15)) * dist,
        (base[2] - .68 * view) * dist,
      );
      camera.lookAt(0, desktopHero ? 0 : .13, 0);
      if (desktopHero) {
        const targetX = w >= 1200 ? .74 : .72;
        const targetY = .48;
        camera.setViewOffset(r.width, r.height, (0.5 - targetX) * r.width, (0.5 - targetY) * r.height, r.width, r.height);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
      const stageYaw = view * .42;
      const stagePitch = Math.min(view, 3) * .06;
      const goalAngle = filteredX * .112 + phase * .32 + pose.turn + stageYaw;
      exhibit.angle = mix(exhibit.angle, goalAngle, arrival !== undefined ? .38 : .14);
      exhibit.key.intensity = 3.55 * Math.max(.95, pose.key);

      // Entrance choreography (0 -> 1 over ~900ms, skipped during route flight)
      let ent = 1;
      if (arrival === undefined) {
        let started = revealStart.get(el);
        if (started === undefined) {
          started = now;
          revealStart.set(el, started);
        }
        ent = ease(bounded((now - started) / 900, 0, 1));
      } else {
        revealStart.set(el, now - 900);
      }
      exhibit.model.scale.setScalar(exhibit.baseScale * mix(0.78, 1.0, ent));

      // Weightless levitation & micro-tilt
      const seed = id.charCodeAt(0) * 0.73 + id.length * 0.31;
      exhibit.orbit.position.y = Math.sin(tSec * 1.15 + seed) * 0.085 + (1 - ent) * -0.35;
      const microTiltZ = Math.cos(tSec * 0.85 + seed) * 0.025 + filteredX * 0.03;

      // Cursor-tracking dynamic specular sweep light & hover telemetry
      const isHovered = hasPointer && clientX >= r.left && clientX <= r.left + r.width && clientY >= r.top && clientY <= r.top + r.height;
      const localX = hasPointer ? bounded(((clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1.35, 1.35) : filteredX;
      const localY = hasPointer ? bounded(((clientY - r.top) / Math.max(1, r.height)) * 2 - 1, -1.35, 1.35) : filteredY;
      exhibit.cursorLight.position.set(localX * 4.5, 1.4 - localY * 3.2, 4.2);

      const prevHover = hoverLevel.get(el) ?? 0;
      const hoverGoal = isHovered || controls.isDragging(el) ? 1 : 0;
      const nextHover = prevHover + (hoverGoal - prevHover) * (1 - Math.exp(-bounded(dt, 1, 64) * 0.01));
      hoverLevel.set(el, nextHover);

      const manual = controls.step(el, dt);
      const entranceYaw = (1 - ent) * 0.65;
      exhibit.orbit.rotation.set(
        (manual?.pitch ?? .045 * filteredY) + stagePitch,
        (manual ? pose.turn + manual.yaw + stageYaw : exhibit.angle) + entranceYaw,
        microTiltZ,
      );
      if (manual) {
        el.dataset.objectYaw = manual.yaw.toFixed(4);
        el.dataset.objectPitch = manual.pitch.toFixed(4);
      } else {
        delete el.dataset.objectYaw;
        delete el.dataset.objectPitch;
      }
      const haloUniforms = exhibit.halo.material.uniforms;
      haloUniforms.uTime.value = tSec;
      haloUniforms.uActivity.value = view * 1.35;
      haloUniforms.uHover.value = nextHover;
      haloUniforms.uEntrance.value = ent;
      for (const [index, part] of exhibit.parts.entries()) {
        const active = Math.min(1, view);
        const focus = Math.max(0, 1 - Math.abs(view - index) * .68) * active;
        part.node.position.copy(part.base).addScaledVector(part.delta, .42 * active + .95 * focus);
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
    if (!sleeping && !disposed && !contextLost) schedule();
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
    clientX = e.clientX;
    clientY = e.clientY;
    hasPointer = true;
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
  const mutation = new MutationObserver((records) => {
    let stageChanged = false;
    for (const m of records) {
      if (m.type === 'attributes' && m.attributeName === 'data-stage') {
        stageChanged = true;
      } else {
        listDirty = true;
      }
    }
    wake(stageChanged ? 700 : 460);
  });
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
    for (const d of bgDisposables) d.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
