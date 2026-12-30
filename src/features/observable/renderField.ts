import {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, Box3,
  DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, NormalBlending, Object3D,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Scene, ShaderMaterial, SRGBColorSpace,
  Vector3, WebGLRenderer, Color,
} from 'three';
import { mountObjectOrbit } from './objectOrbit';
import { fieldSuspension } from './fieldVisibility';
import { artifacts, isArtifact, type ArtifactId } from './artifacts';
import { createCelestialMonument } from './celestialMonument';
import { buildProceduralExhibit, type ProceduralExhibit } from './proceduralExhibits';
import type {FilamentComparisonReading} from './matterLabSurfaces';
import { readLabControls, readRefractionComparison, type MatterLabControls } from './matterLabControls';
import { readLensControls, type LensControls } from './lensBench';
import { readSpatialControls, spatialFitDistance, spatialModes, type SpatialControls, type SpatialFrame } from './spatialAssembly';
import {studioKeyPosition,STUDIO_ORIGINAL_KEY} from './spatialStudio';
import { readMatterExperiment } from './matter/opticalExperiments';
import { createMatterAtlas, type MatterAtlas } from './matter/matterAtlas';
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
  shadow: Mesh<PlaneGeometry, ShaderMaterial>;
  angle: number;
  stage: number;
  parts: { node: Object3D; base: Vector3; delta: Vector3 }[];
  update: (tSec: number, activity: number, matter?: MatterLabControls) => void;
  setLensControls?: (controls:LensControls)=>void;
  setSpatialControls?: (controls:SpatialControls)=>SpatialFrame;
  matterStage?: () => string;
  refractionReading?:()=>FilamentComparisonReading|undefined;
  resetRefractionComparison?:()=>void;
  matterBeat?: () => number;
  matterGenome?: () => {id:string;species:string}|undefined;
  setMatterAtlas?: (atlas: MatterAtlas | undefined) => void;
  precompileMatterVariants?: (renderer: WebGLRenderer, camera: PerspectiveCamera, signal?: AbortSignal) => Promise<void>;
  dispose: () => void;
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
  spatial: /^\/(es|en)\/projects(?:\/spatial-asset-engine)?\/?$/,
} as const;
type Transferable = keyof typeof handoffPaths;
const isTransferable = (id: string | undefined): id is Transferable =>
  id !== undefined && Object.hasOwn(handoffPaths,id);
const bounded = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

const isHome = (pathname: string) => /^\/(?:es|en)\/?$/.test(pathname);

type FieldBootCallbacks = {
  onBootProgress?: (progress: number, stage: string) => void;
  onFirstFrame?: () => void;
};

export function mountField(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, boot: FieldBootCallbacks = {}): (() => void) | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context, alpha: true, powerPreference: innerWidth < 680 ? 'low-power' : 'high-performance', antialias: true });
  } catch { canvas.hidden = true; return null; }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.26;
  renderer.transmissionResolutionScale = .5;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const scenes = new Map<ArtifactId, Exhibit>();
  const pending = new Set<ArtifactId>();
  const failed = new Set<ArtifactId>();
  let sleeping = document.hidden;
  let nativeFullscreenVideo: HTMLVideoElement | null = null;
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
  let prismQuality: 0|1 = 1;
  let lastDprChange = 0;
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
  let experimentSearch=location.search;
  let matterExperiment=readMatterExperiment(experimentSearch);
  let atlas: MatterAtlas | undefined;
  let labAtlas: MatterAtlas | undefined;
  let labAtlasController: AbortController | undefined;
  let labAtlasFallback=false;
  let profileAtlasStarted=0;
  let atlasRebakeRequired = false;
  let atlasFallback = false;
  let bootController: AbortController | undefined;
  let homeReady = false;
  let firstPaintPending = false;
  let firstPaintFirstRaf = 0;
  let firstPaintSecondRaf = 0;

  const cancelFirstPaint = () => {
    if (firstPaintFirstRaf) cancelAnimationFrame(firstPaintFirstRaf);
    if (firstPaintSecondRaf) cancelAnimationFrame(firstPaintSecondRaf);
    firstPaintFirstRaf = 0;
    firstPaintSecondRaf = 0;
    firstPaintPending = false;
    delete canvas.dataset.observableFirstFrame;
  };

  const reportFirstPaint = (path: string) => {
    if (firstPaintPending || canvas.dataset.observableFirstFrame === path) return;
    firstPaintPending = true;
    firstPaintFirstRaf = requestAnimationFrame(() => {
      firstPaintFirstRaf = 0;
      firstPaintSecondRaf = requestAnimationFrame(() => {
        firstPaintSecondRaf = 0;
        firstPaintPending = false;
        if (disposed || contextLost || location.pathname !== path) return;
        canvas.dataset.observableFirstFrame = path;
        boot.onFirstFrame?.();
      });
    });
  };

  function prepareLabAtlas(compact:boolean, foreground=false) {
    if(disposed||contextLost||atlas?.ready||labAtlas?.ready||labAtlasController||labAtlasFallback)return;
    const controller=new AbortController();
    labAtlasController=controller;
    void createMatterAtlas(renderer,{compact,slicesPerFrame:foreground?8:2,signal:controller.signal}).then(created=>{
      if(disposed||contextLost||controller.signal.aborted){created.dispose();return;}
      labAtlas=created;
      wake(600);
    }).catch(()=>{if(!controller.signal.aborted)labAtlasFallback=true;}).finally(()=>{
      if(labAtlasController===controller)labAtlasController=undefined;
    });
  }

  function prepareHome() {
    if (disposed || contextLost || bootController || homeReady) return;
    const controller = new AbortController();
    bootController = controller;
    const { signal } = controller;
    const compact = innerWidth < 680;
    const report = (p: number, stage: string) => {
      if (!signal.aborted && isHome(location.pathname)) boot.onBootProgress?.(p * .82, stage);
    };
    void (async () => {
      try {
        if (atlasRebakeRequired && atlas) {
          await atlas.rebake(renderer, report, signal);
          if (signal.aborted) return;
          atlasRebakeRequired = false;
        } else if (!atlas && !atlasFallback) {
          const created = await createMatterAtlas(renderer, { compact, onProgress: report, signal });
          if (signal.aborted) { created.dispose(); return; }
          atlas = created;
        }
      } catch {
        if (signal.aborted) return;
        // A failed bake must not block the analytical fallback or the poster.
        atlas?.dispose();
        atlas = undefined;
        atlasFallback = true;
        atlasRebakeRequired = false;
      }

      if (signal.aborted) return;
      canvas.dataset.matterAtlas = atlas?.ready ? 'ready' : 'analytic';
      if (!isHome(location.pathname)) return;
      load('identity');
      const exhibit = scenes.get('identity');
      if (!exhibit) { homeReady = true; return; }
      exhibit.setMatterAtlas?.(atlas?.ready ? atlas : undefined);
      exhibit.update(performance.now() * .001, 0, { header: true, compact, quality: compact ? 0 : 1, pause: true, experiment:matterExperiment });
      exhibit.halo.visible = false;
      exhibit.shadow.visible = false;
      boot.onBootProgress?.(.88, 'compiling');
      // Compile the exact material selected by the initial matter cue. Normal
      // rendering is still the fallback if this browser cannot precompile.
      try { await renderer.compileAsync(exhibit.scene, exhibit.camera); }
      catch { /* The poster remains until the first draw succeeds. */ }
      if (!signal.aborted) {
        homeReady = true;
        // Pre-warm remaining phase variants across rAFs in the background so
        // transitions never stall the main thread on lazy uber-shader compilation.
        void exhibit.precompileMatterVariants?.(renderer, exhibit.camera, signal);
      }
    })().catch(() => {
      if (!signal.aborted) homeReady = true;
    }).finally(() => {
      if (bootController === controller) bootController = undefined;
      if (!signal.aborted) wake(650);
    });
  }

  // Local procedural PMREM environment map (no remote HDR) so metals, bevels and glass
  // reflect the observatory's ice-cyan sky and warm brass rim consistently.
  const pmrem = new PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new Scene();
  envScene.background = new Color('#050d1a');
  const envPanels: { geo: PlaneGeometry; mat: MeshBasicMaterial }[] = [];
  const addEnvPanel = (wPanel: number, hPanel: number, color: string, pos: [number, number, number], lookAt: [number, number, number] = [0, 0, 0]) => {
    const geo = new PlaneGeometry(wPanel, hPanel);
    const mat = new MeshBasicMaterial({ color });
    const panel = new Mesh(geo, mat);
    panel.position.set(pos[0], pos[1], pos[2]);
    panel.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(panel);
    envPanels.push({ geo, mat });
  };
  addEnvPanel(14, 14, '#142c47', [0, 9, 0]);
  addEnvPanel(9, 4.5, '#dcefff', [4.5, 5.5, 5.5]);
  addEnvPanel(6, 5, '#e8c48b', [-6.5, 1.8, -3.5]);
  addEnvPanel(8, 3, '#7fd3ff', [6.5, -1.2, -4.5]);
  addEnvPanel(16, 16, '#07111e', [0, -8, 0]);
  const envRT = pmrem.fromScene(envScene, 0.045);
  for (const p of envPanels) { p.geo.dispose(); p.mat.dispose(); }
  const envTexture = envRT.texture;
  const damp = (current: number, target: number, lambda: number, dtSec: number) =>
    current + (target - current) * (1 - Math.exp(-lambda * dtSec));

  // Ultra-complex 7-layer living Celestial Observatory Megastructure
  // rendered in the same WebGL context behind every route and exhibit.
  let monument:ReturnType<typeof createCelestialMonument>|null=null;

  const schedule = () => {
    if (!frame && !sleeping && !disposed && !contextLost) frame = requestAnimationFrame(draw);
  };
  const wake = (ms = 460) => {
    if (!frame) last = 0;
    activeUntil = Math.max(activeUntil, performance.now() + ms);
    schedule();
  };
  const controls = mountObjectOrbit(() => wake(260), () => !sleeping && !disposed && !contextLost);
  // Only the shared, immutable camera fixture remembers a manual viewing pose across routes.
  let spatialSeat: HTMLElement|undefined;
  let studioSeat:HTMLElement|undefined;
  let reflectionSeat:HTMLElement|undefined;
  let refractionSeat:HTMLElement|undefined;
  let spatialRotation: {yaw:number;pitch:number}|undefined;
  function studioStillActive(){return !!studioSeat?.isConnected&&/^\/(es|en)\/projects\/spatial-asset-engine\/?$/.test(location.pathname)&&!!readSpatialControls(studioSeat.closest<HTMLElement>('[data-observable-panel]')?.dataset).studio;}
  function restoreStudio(){
    if(!studioSeat)return;
    controls.clear(studioSeat);if(spatialRotation)controls.set(studioSeat,spatialRotation);
    delete studioSeat.dataset.spatialStudio;delete studioSeat.dataset.spatialStudioKey;delete studioSeat.dataset.spatialStudioRoughness;studioSeat=undefined;
    const spatial=scenes.get('spatial');if(spatial){spatial.setSpatialControls?.({mode:'material',separation:0,isolated:null});spatial.key.position.set(...STUDIO_ORIGINAL_KEY);spatial.cursorLight.intensity=3.8;}
  }
  function reflectionStillActive(){return !!reflectionSeat?.isConnected&&/^\/(es|en)\/projects\/spatial-asset-engine\/?$/.test(location.pathname)&&!!readSpatialControls(reflectionSeat.closest<HTMLElement>('[data-observable-panel]')?.dataset).reflection;}
  function restoreReflection(){
    if(!reflectionSeat)return;
    controls.clear(reflectionSeat);if(spatialRotation)controls.set(reflectionSeat,spatialRotation);
    delete reflectionSeat.dataset.spatialReflection;delete reflectionSeat.dataset.spatialReflectionBands;delete reflectionSeat.dataset.spatialReflectionAxis;delete reflectionSeat.dataset.spatialReflectionNormal;delete reflectionSeat.dataset.spatialReflectionMeshes;reflectionSeat=undefined;
    const spatial=scenes.get('spatial');if(spatial){spatial.setSpatialControls?.({mode:'material',separation:0,isolated:null});spatial.key.position.set(...STUDIO_ORIGINAL_KEY);spatial.cursorLight.intensity=3.8;}
  }
  function refractionStillActive(){const panel=refractionSeat?.closest<HTMLElement>('#profile-matter-lab');return !!refractionSeat?.isConnected&&/^\/(es|en)\/profile\/?$/.test(location.pathname)&&!!panel&&!!readRefractionComparison(panel.dataset);}
  function resetRefraction(){
    if(!refractionSeat)return;
    scenes.get('matter-lab')?.resetRefractionComparison?.();
    delete refractionSeat.dataset.labRefractionIor;delete refractionSeat.dataset.labRefractionDropletIor;delete refractionSeat.dataset.labRefractionTime;delete refractionSeat.dataset.labRefractionGrid;delete refractionSeat.dataset.labRefractionAmplitude;delete refractionSeat.dataset.labRefractionScale;delete refractionSeat.dataset.labRefractionPose;refractionSeat=undefined;
  }
  function load(id: ArtifactId) {
    if (scenes.has(id) || failed.has(id) || disposed || pending.has(id)) return;
    if (id === 'spatial') {
      pending.add(id);
      void import('./spatialScanExhibit').then(m=>m.loadSpatialScan())
        .then(built=>finishLoad(id,built))
        .catch(()=>{if(!disposed)failed.add(id);})
        .finally(()=>{pending.delete(id);if(!disposed&&!contextLost)wake();});
      return;
    }
    try {
      finishLoad(id,buildProceduralExhibit(id, (id==='identity'||id==='matter-lab') && atlas?.ready ? atlas : undefined));
    } catch { failed.add(id); }
  }

  function finishLoad(id: ArtifactId,built: ProceduralExhibit) {
    if(disposed || contextLost || scenes.has(id)){built.dispose();return;}
    try {
      const b = id==="identity"||id==='matter-lab'?null:new Box3().setFromObject(built.root);
      const size = b?.getSize(new Vector3());
      const length = size?Math.max(size.x,size.y,size.z):1;
      if (!Number.isFinite(length) || length < 0.0001) { built.dispose(); failed.add(id); return; }
      const base = new Group();
      const baseScale = id === 'identity' ? 1.58 : id === 'matter-lab' ? 5.65/4.6 : (id === 'spatial' ? 3.15 : id==='spatial-optics' ? 5.85 : 4.25) / length;
      if (b) built.root.position.sub(b.getCenter(new Vector3()));
      base.scale.setScalar(baseScale);
      base.add(built.root);
      const orbit = new Group();
      orbit.add(base);
      const scene = new Scene();
      scene.environment = envTexture;
      scene.environmentIntensity = 0.85;
      if(built.backdrop)scene.add(built.backdrop);
      scene.add(orbit, new AmbientLight('#dae8ff', 0.44), new HemisphereLight('#e4f6ff', '#263f5d', 1.25));
      const spec = artifacts[id];
      const key = new DirectionalLight(spec.key, 3.35);
      key.position.set(2.8, 5.4, 5);
      const rim = new DirectionalLight(spec.light, 2.9);
      rim.position.set(-3.2, 2.5, -4.5);
      const edge = new PointLight('#f2cf97', 5.8, 12, 2);
      edge.position.set(4, -.7, -1);
      const cursorLight = new PointLight('#c6ecff', 3.8, 14, 1.8);
      cursorLight.position.set(0, 1.4, 4.2);
      scene.add(key, rim, edge, cursorLight);
      const shadow = new Mesh(new PlaneGeometry(6.8, 6.8), new ShaderMaterial({
        transparent: true, depthWrite: false, blending: NormalBlending,
        uniforms: {
          uEntrance: { value: 0 },
          uLift: { value: 0 },
        },
        vertexShader: `varying vec2 p; void main(){p=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: `
          uniform float uEntrance;
          uniform float uLift;
          varying vec2 p;
          void main(){
            float d = length(p * vec2(1.0, 1.12));
            float core = exp(-d * d * 4.8) * 0.56;
            float ambient = exp(-d * d * 1.9) * 0.24;
            float alpha = clamp((core + ambient) * (1.0 - uLift * 0.22), 0.0, 0.72) * clamp(uEntrance, 0.0, 1.0);
            if (alpha < 0.005) discard;
            gl_FragColor = vec4(0.008, 0.022, 0.048, alpha);
          }
        `,
      }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -1.42;
      shadow.renderOrder = -2;
      scene.add(shadow);
      const halo = new Mesh(new PlaneGeometry(7.6, 7.6), new ShaderMaterial({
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
            float dr = d / mix(0.72, 1.0, ent);
            float angle = atan(p.y, p.x);

            // 1. Restrained optical calibration rings
            float primaryRing = 1.0 - smoothstep(0.002, 0.0075, abs(dr - 0.50));
            float innerRing = (1.0 - smoothstep(0.0015, 0.0055, abs(dr - 0.34))) * 0.38;
            float dashMask = smoothstep(-0.08, 0.08, sin(angle * 24.0 + uTime * 0.16));
            float outerRing = (1.0 - smoothstep(0.002, 0.0065, abs(dr - 0.68))) * dashMask * 0.35;

            // 2. Subtle vernier degree ticks + cardinal brass hairlines (accented on hover/active)
            float focusAmt = clamp(uHover + uActivity * 0.75, 0.0, 1.4);
            float tickBand = smoothstep(0.495, 0.505, dr) * (1.0 - smoothstep(0.545, 0.555, dr));
            float ticks = smoothstep(0.88, 0.97, cos(angle * 36.0 - uTime * 0.1)) * tickBand * (0.18 + focusAmt * 0.28);
            float crossBand = smoothstep(0.44, 0.46, dr) * (1.0 - smoothstep(0.66, 0.68, dr));
            float crossHair = smoothstep(0.994, 0.999, abs(cos(angle * 2.0))) * crossBand * (0.34 + focusAmt * 0.36);

            // 3. Soft radar sweep revealed smoothly on hover or active stage
            float sweepAngle = mod(angle + uTime * 0.55, 6.2831853);
            float insideDial = smoothstep(0.12, 0.20, dr) * (1.0 - smoothstep(0.62, 0.68, dr));
            float wedge = (1.0 - smoothstep(0.0, 1.2, sweepAngle)) * insideDial * (0.04 + focusAmt * 0.11);
            float lead = (1.0 - smoothstep(0.0, 0.025, sweepAngle)) * insideDial * (0.06 + focusAmt * 0.22);

            // 4. Delicate floor pulse
            float pulsePhase = fract(uTime * 0.2);
            float pulseR = mix(0.18, 0.72, pulsePhase);
            float pulseFade = sin(pulsePhase * 3.1415926);
            float pulse = (1.0 - smoothstep(0.002, 0.016, abs(dr - pulseR))) * pulseFade * (0.06 + focusAmt * 0.22);

            // 5. Minimal rim bounce (avoid washing out the contact shadow)
            float coreGlow = exp(-dr * dr * 8.5) * (0.045 + uHover * 0.05);

            float boost = 0.82 + focusAmt * 0.36;
            vec3 cyanPart = uInk * (coreGlow + (primaryRing * 0.24 + innerRing * 0.16 + outerRing * 0.14 + ticks + wedge + pulse * 0.4) * boost);
            vec3 brassPart = uBrass * ((crossHair * 0.28 + lead * 0.24 + wedge * 0.25) * boost);
            vec3 col = cyanPart + brassPart;
            float vignette = 1.0 - smoothstep(0.76, 0.98, d);
            float alpha = clamp(length(col) * 0.85, 0.0, 0.82) * vignette * ent;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = -1.45;
      halo.renderOrder = -1;
      scene.add(halo);
      scenes.set(id, {
        scene, key, cursorLight, orbit, model: base, baseScale,
        camera: new PerspectiveCamera(30, 1, .1, 60),
        parts: built.parts,
        halo,
        shadow,
        angle: 0,
        stage: 0,
        update: built.update,
        setLensControls: built.setLensControls,
        setSpatialControls: built.setSpatialControls,
        matterStage: built.matterStage,
        refractionReading:built.refractionReading,resetRefractionComparison:built.resetRefractionComparison,
        matterBeat: built.matterBeat,
        matterGenome: built.matterGenome,
        setMatterAtlas: built.setMatterAtlas,
        precompileMatterVariants: built.precompileMatterVariants,
        dispose: built.dispose,
      });
      wake(520);
    } catch {
      built.dispose();
      failed.add(id);
    }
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
    if(experimentSearch!==location.search){
      experimentSearch=location.search;
      matterExperiment=readMatterExperiment(experimentSearch);
    }
    const home = isHome(url) || url === '/';
    const studioRoute=/^\/(es|en)\/projects\/spatial-asset-engine\/?$/.test(url);
    // Leaving the case restores the shared asset even when its seat is offscreen.
    if(studioSeat&&!studioStillActive())restoreStudio();
    if(reflectionSeat&&!reflectionStillActive())restoreReflection();
    if(refractionSeat&&!refractionStillActive())resetRefraction();
    const heroSlot = visible.find(x => x.id === 'identity' && x.el.dataset.composition === 'hero');
    if (isHome(url) && heroSlot && !homeReady) prepareHome();
    const profileRoute=/^\/(es|en)\/profile\/?$/.test(url);
    const profileNear=profileRoute&&slots.some(x=>x.id==='identity'&&x.el.dataset.observableView==='profile'&&x.el.getBoundingClientRect().top<h*1.35);
    if(profileNear&&!profileAtlasStarted)profileAtlasStarted=now;
    if(!profileRoute)profileAtlasStarted=0;
    const labVisible=profileNear||visible.some(x=>x.id==='matter-lab'&&!['refraction','dispersion'].includes(x.el.closest<HTMLElement>('[data-matter-lab]')?.dataset.labPhase??''));
    // The embedded specimen is smaller than the full hero. Keep its independent atlas bounded.
    if(!home&&labVisible)prepareLabAtlas(true,profileNear);
    else if(labAtlasController){labAtlasController.abort();labAtlasController=undefined;}
    if (!isHome(url)) cancelFirstPaint();
    // A slow renderer or route load may miss the cosmetic flight window.
    // Keep the manually chosen pose briefly even when the animation expires.
    if (flight && flight.start === null && now - flight.captured > 8000) flight = null;
    if (flight && url !== lastUrl && url !== flight.pathname) flight = null;
    lastUrl = url;
    if (flight && url === flight.pathname) {
      const arrival = slots.find(slot => slot.id === flight?.id &&
        (slot.el.dataset.observableView === 'case' || slot.el.dataset.observableView === 'profile' ||
          (flight?.id==='spatial' && slot.el.dataset.observableView === 'archive')));
      if (flight.landing && (!arrival || flight.landing !== arrival.el)) {
        flight = null;
      } else if (arrival && flight) {
        const target = arrival.el.getBoundingClientRect();
        const arrivalBudget = flight.id==='spatial' ? 1600 : DESTINATION_WAIT_MS;
        if (!clipped(target,w,h)) {
          // Native route scroll restoration can lag the first DOM commit. Do not
          // move an object toward an off-screen seat while waiting for it.
          if(flight.id!=='spatial' || flight.start!==null || now-flight.captured>arrivalBudget)flight=null;
          else activeUntil=Math.max(activeUntil,now+160);
        } else {
          if (!flight.landing && flight.rotation) controls.set(arrival.el, flight.rotation);
          flight.landing = arrival.el;
          const late = flight.start === null && now - flight.captured > arrivalBudget;
          flight.start ??= now;
          const progress = late ? 1 : Math.min(1,(now-flight.start)/FLIGHT_MS);
          if (progress < 1) {
            if(flight.id==='spatial')canvas.dataset.spatialHandoff='animating';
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
            if(flight.id==='spatial')canvas.dataset.spatialHandoff=late?'late':'complete';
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
    for (const item of visible) if (item !== heroSlot || homeReady || !isHome(url)) load(item.id);
    if (near && visible.length && pending.size === 0) load(near.id);
    const dt = last ? now - last : 16.67;
    const dtSec = bounded(dt, 1, 64) * 0.001;
    last = now;
    if (visible.some(x => scenes.has(x.id))) {
      // Ignore isolated GC/tab spikes (>120ms); only sustained heavy frames degrade quality.
      if (dt > 38 && dt <= 120) { busy++; fast = 0; }
      else if (dt > 120) { busy = Math.min(busy + 1, 16); fast = 0; }
      else if (dt < 23) { fast++; busy = Math.max(0, busy - 1); }
      if (busy > 14) {
        if (prismQuality === 1) {
          // Drop shader step budget first (zero-cost uniform change, no MSAA realloc).
          prismQuality = 0;
          quality = Math.min(quality, .82);
        } else {
          quality = Math.max(.58, quality - .14);
        }
        busy = 0;
      }
      if (fast > 180) {
        if (quality < 1) quality = Math.min(1, quality + .12);
        else if (w >= 680) prismQuality = 1;
        fast = 0;
      }
    }
    if (w < 680) prismQuality = 0;
    const cap = w < 680 ? 1.15 : 1.65;
    const targetDpr = Math.round(Math.min(devicePixelRatio, cap) * quality * 100) / 100;
    const sizeChanged = vw !== w || vh !== h || ratio === 0;
    const dprChanged = ratio !== targetDpr && now - lastDprChange >= 5000;
    if (sizeChanged || dprChanged) {
      vw = w; vh = h;
      ratio = targetDpr;
      if (!sizeChanged) lastDprChange = now;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    }
    const dpr = ratio;
    renderer.setScissorTest(false);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    filteredX = damp(filteredX, px, 4.8, dtSec);
    filteredY = damp(filteredY, py, 4.8, dtSec);
    // Render ultra-complex 7-layer living Celestial Monument behind exhibits
    const tSec = now * 0.001;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - h);
    const scrollProgress = bounded(window.scrollY / maxScroll, 0, 1);
    const headerMatter=Boolean(heroSlot);
    if(!headerMatter){delete canvas.dataset.matterHeader;delete canvas.dataset.matterBeat;delete canvas.dataset.matterBackdrop;delete canvas.dataset.matterGenome;delete canvas.dataset.matterSpecies;delete canvas.dataset.matterExperiment;delete canvas.dataset.matterSchlieren;}
    const heroQuiet = heroSlot ? bounded((heroSlot.r.top + heroSlot.r.height) / (h * .65), 0, 1) : 0;
    let calls=0,triangles=0;
    // The requested nebula is a separate background scene. The hero remains
    // a single sculpture; activate after the home loader completes.
    const showNebula=!home||homeReady;
    if(showNebula){
      if(!monument){
        monument=createCelestialMonument();
        monument.scene.environment=envTexture;monument.scene.environmentIntensity=.72;
      }
      monument.update({ tSec, dtSec, w, h, dpr, quality, scrollProgress, filteredX, filteredY, url, heroQuiet, headerMatter, homeBackdrop:home });
      renderer.setViewport(0, 0, w, h);
      renderer.render(monument.scene, monument.camera);
      calls = renderer.info.render.calls;
      triangles = renderer.info.render.triangles;
    }
    renderer.setScissorTest(true);
    for (const { el, id, r, pose, arrival } of visible) {
      if (id === 'identity' && el.dataset.composition === 'hero' && isHome(url) && !homeReady) continue;
      // The analytic cloud is deliberately low-detail until its procedural
      // atlas completes. Keep the existing reference on first entry instead of
      // presenting a smooth blob and starving the bake with expensive draws.
      const awaitingProfileAtlas=id==='identity'&&el.dataset.observableView==='profile'&&
        !atlas?.ready&&!labAtlas?.ready&&!labAtlasFallback&&
        profileAtlasStarted>0&&now-profileAtlasStarted<4000;
      if(awaitingProfileAtlas){
        if(el.dataset.profileMatterAtlas!=='baking')el.dataset.profileMatterAtlas='baking';
        continue;
      }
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
      const labPanel=id==='matter-lab'?el.closest<HTMLElement>('[data-matter-lab]'):null;
      const labInput=labPanel?readLabControls(labPanel.dataset):undefined;
      const refractionCompare=profileRoute&&labPanel?.id==='profile-matter-lab'&&labInput?.refraction;
      if(labInput?.refraction&&!refractionCompare)delete labInput.refraction;
      if(refractionCompare)refractionSeat=el;
      const dispersionSeat=id==='matter-lab'&&labPanel?.dataset.labPhase==='dispersion';
      const base = dispersionSeat?[-2.55,3.15,8.7]:artifacts[id].camera;
      const panel=el.closest<HTMLElement>('[data-observable-panel]');
      const spatialControls=id==='spatial'?readSpatialControls(el.dataset.observableView==='case'?panel?.dataset:undefined):undefined;
      const studio=studioRoute&&el.dataset.observableView==='case'&&arrival===undefined?spatialControls?.studio:undefined;
      if(spatialControls?.studio&&!studio)delete spatialControls.studio;
      const reflection=studioRoute&&el.dataset.observableView==='case'&&arrival===undefined&&!studio?spatialControls?.reflection:undefined;
      if(spatialControls?.reflection&&!reflection)delete spatialControls.reflection;
      const fixedSpatial=!!(studio||reflection);
      const spatialFrame=spatialControls?exhibit.setSpatialControls?.(spatialControls):undefined;
      const inspecting=spatialControls?.mode==='components';
      const goal = spatialControls?spatialModes.indexOf(spatialControls.mode):Number(panel?.dataset.stage ?? '0');
      exhibit.stage = damp(exhibit.stage, goal, 10.5, dtSec);
      const view = fixedSpatial?0:exhibit.stage;
      const opticalSeat=id==='spatial-optics';
      const cameraView = id === 'spatial' || id === 'matter-lab' || opticalSeat ? 0 : view;
      const phase = fixedSpatial||refractionCompare?0:bounded((h * .6 - r.top) / Math.max(h, r.height), -.7, 1.2);
      const camera = exhibit.camera;
      camera.aspect = r.width / r.height;
      camera.fov = r.width < r.height * 1.1 ? 36 : 30;
      const desktopHero = card && w > 800;
      const dist = (w < 680 ? (opticalSeat ? 1.10 : dispersionSeat ? .80 : card ? .86 : .96) : dispersionSeat ? .92 : 1.0) * (reflection ? .84 : fixedSpatial ? 1 : pose.dolly);
      camera.position.set(
        (base[0] + .95 * cameraView) * dist,
        (base[1] - .65 * phase + (fixedSpatial?0:pose.lift) + .35 * Math.sin(cameraView * 1.15)) * dist,
        (base[2] - .68 * cameraView) * dist,
      );
      if(inspecting&&spatialFrame){
        const scale=spatialFrame.isolated ? .52 : 1;
        const distance=Math.max(camera.position.length()*scale,spatialFitDistance(spatialFrame.radius*exhibit.baseScale,camera.fov,camera.aspect));
        camera.position.setLength(distance);
      }
      camera.lookAt(0, inspecting?0:dispersionSeat?-.12:desktopHero?0:.13, 0);
      if (desktopHero) {
        const targetX = w >= 1200 ? .67 : .65;
        const targetY = .49;
        camera.setViewOffset(r.width, r.height, (0.5 - targetX) * r.width, (0.5 - targetY) * r.height, r.width, r.height);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
      const stageYaw = cameraView * .42;
      const stagePitch = Math.min(cameraView, 3) * .06;
      const goalAngle = filteredX * .112 + phase * .32 + pose.turn + stageYaw;
      exhibit.angle = damp(exhibit.angle, goalAngle, arrival !== undefined ? 28 : 9.2, dtSec);
      exhibit.key.intensity = fixedSpatial?3.35:3.35 * Math.max(.95, pose.key);
      if(id==='spatial'){const pos=studio?studioKeyPosition(camera.position.x,camera.position.z,studio):STUDIO_ORIGINAL_KEY;exhibit.key.position.set(pos[0],pos[1],pos[2]);exhibit.cursorLight.intensity=fixedSpatial?0:3.8;}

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
      if(fixedSpatial||refractionCompare)ent=1;
      exhibit.model.scale.setScalar(exhibit.baseScale * mix(0.78, 1.0, ent));

      // Weightless levitation & micro-tilt
      const seed = id.charCodeAt(0) * 0.73 + id.length * 0.31;
      const profileSculpture=id==='identity'&&el.dataset.observableView==='profile';
      const homeSculpture=card&&id==='identity';
      const profileGalleryPhase=el.closest<HTMLElement>('#profile-matter-lab')?.dataset.labPhase;
      if(id==='matter-lab'&&(profileGalleryPhase==='liquid'||profileGalleryPhase==='crystal'))
        exhibit.model.scale.setScalar(exhibit.baseScale * (w<680?1.26:1.17) * mix(.78,1,ent));
      // The profile uses the same current analytic matter pipeline, with its own seat.
      if(profileSculpture) exhibit.model.scale.setScalar(exhibit.baseScale * (w<680?1.48:.80) * mix(.78,1,ent));
      exhibit.orbit.position.y = (fixedSpatial||refractionCompare||homeSculpture||profileSculpture||dispersionSeat||opticalSeat?0:Math.sin(tSec*1.15+seed)*.085)+(1-ent)*-.35;
      const microTiltZ=fixedSpatial||refractionCompare||dispersionSeat||opticalSeat?0:(homeSculpture?0:Math.cos(tSec*.85+seed)*.025)+filteredX*.03;

      // Cursor-tracking dynamic specular sweep light & hover telemetry
      const isHovered = hasPointer && clientX >= r.left && clientX <= r.left + r.width && clientY >= r.top && clientY <= r.top + r.height;
      const localX = hasPointer ? bounded(((clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1.35, 1.35) : filteredX;
      const localY = hasPointer ? bounded(((clientY - r.top) / Math.max(1, r.height)) * 2 - 1, -1.35, 1.35) : filteredY;
      exhibit.cursorLight.position.set(localX * 4.5, 1.4 - localY * 3.2, 4.2);

      const prevHover = hoverLevel.get(el) ?? 0;
      const hoverGoal = isHovered || controls.isDragging(el) ? 1 : 0;
      const nextHover = prevHover + (hoverGoal - prevHover) * (1 - Math.exp(-bounded(dt, 1, 64) * 0.01));
      hoverLevel.set(el, nextHover);

      if(id==='spatial' && spatialSeat!==el){
        spatialSeat=el;
        if(flight?.landing!==el){
          if(spatialRotation)controls.set(el,spatialRotation);
          else controls.clear(el);
        }
      }
      if(studio&&studioSeat!==el){studioSeat=el;controls.clear(el);controls.set(el,{yaw:0,pitch:0});}
      if(reflection&&reflectionSeat!==el){reflectionSeat=el;controls.clear(el);controls.set(el,{yaw:0,pitch:0});}
      const manual = refractionCompare?undefined:controls.step(el, dt);
      if(id==='spatial'&&!fixedSpatial)spatialRotation=manual;
      const entranceYaw = (1 - ent) * 0.65;
      exhibit.orbit.rotation.set(
        (manual?.pitch ?? (fixedSpatial||refractionCompare?0:.045 * filteredY)) + stagePitch,
        (refractionCompare?0:fixedSpatial?(manual?.yaw??0):manual ? pose.turn + manual.yaw + stageYaw : exhibit.angle) + entranceYaw,
        microTiltZ,
      );
      if (manual) {
        el.dataset.objectYaw = manual.yaw.toFixed(4);
        el.dataset.objectPitch = manual.pitch.toFixed(4);
      } else {
        delete el.dataset.objectYaw;
        delete el.dataset.objectPitch;
      }
      exhibit.halo.visible = !(card && id === 'identity') && !profileSculpture && id !== 'matter-lab' && !opticalSeat && !inspecting;
      const haloUniforms = exhibit.halo.material.uniforms;
      haloUniforms.uTime.value = fixedSpatial?0:tSec;
      haloUniforms.uActivity.value = view * 1.35;
      haloUniforms.uHover.value = fixedSpatial?0:nextHover;
      haloUniforms.uEntrance.value = ent;
      if (id === 'identity') {
        const prismControl = el.querySelector<HTMLButtonElement>('[data-prism-pause]');
        if(profileSculpture){
          exhibit.setMatterAtlas?.(atlas?.ready?atlas:labAtlas?.ready?labAtlas:undefined);
          const atlasStatus=atlas?.ready||labAtlas?.ready?'ready':'analytic';
          if(el.dataset.profileMatterAtlas!==atlasStatus)el.dataset.profileMatterAtlas=atlasStatus;
        }
        exhibit.update(tSec, view, {
          pause: prismControl?.getAttribute('aria-pressed') === 'true' || controls.isDragging(el),
          quality: prismQuality,
          engagement: nextHover,
          viewport: r.height*dpr, pixelRatio:dpr,
          header:card||profileSculpture, profile:profileSculpture, compact:w<680, lightX:filteredX, lightY:filteredY, experiment:card?matterExperiment:undefined,
        });
        const state=exhibit.matterStage?.();
        if(card){
          canvas.dataset.matterHeader="cloud-liquid-sculpture";
          if(matterExperiment.mode==='off')delete canvas.dataset.matterExperiment;
          else if(canvas.dataset.matterExperiment!==matterExperiment.mode)canvas.dataset.matterExperiment=matterExperiment.mode;
          const schlieren=matterExperiment.schlierenGain>0?(w>=680&&prismQuality===1?'active':'quality-fallback'):undefined;
          if(!schlieren)delete canvas.dataset.matterSchlieren;
          else if(canvas.dataset.matterSchlieren!==schlieren)canvas.dataset.matterSchlieren=schlieren;
          delete canvas.dataset.matterBackdrop;
          const genome=exhibit.matterGenome?.();
          if(genome&&canvas.dataset.matterGenome!==genome.id)canvas.dataset.matterGenome=genome.id;
          if(genome&&canvas.dataset.matterSpecies!==genome.species)canvas.dataset.matterSpecies=genome.species;
          const beat=String(exhibit.matterBeat?.()??0);
          if(canvas.dataset.matterBeat!==beat)canvas.dataset.matterBeat=beat;
        }else{delete canvas.dataset.matterHeader;delete canvas.dataset.matterBeat;delete canvas.dataset.matterBackdrop;delete canvas.dataset.matterGenome;delete canvas.dataset.matterSpecies;delete canvas.dataset.matterExperiment;delete canvas.dataset.matterSchlieren;}
        if(state && canvas.dataset.matterStage!==state)canvas.dataset.matterStage=state;
        if(profileSculpture&&state&&el.dataset.profileMatterState!==state)el.dataset.profileMatterState=state;
      } else if(id==='matter-lab') {
        const lab=labPanel;
        if(lab&&labInput){
          const number=(value:string|undefined,fallback:number)=>Number.isFinite(Number(value))?bounded(Number(value),-1,1):fallback;
          exhibit.cursorLight.position.set(number(lab.dataset.labLightX,0)*5,1.6-number(lab.dataset.labLightY,0)*3,4.1);
          exhibit.setMatterAtlas?.(atlas?.ready?atlas:labAtlas?.ready?labAtlas:undefined);
          const labAtlasStatus=atlas?.ready||labAtlas?.ready?'ready':labAtlasController?'baking':'analytic';
          if(el.dataset.labAtlas!==labAtlasStatus)el.dataset.labAtlas=labAtlasStatus;
          exhibit.update(tSec,0,{lab:labInput,quality:w<680?0:prismQuality,compact:w<680,pixelRatio:dpr,
            pause:controls.isDragging(el),lightX:number(lab.dataset.labLightX,0),lightY:number(lab.dataset.labLightY,0)});
          const state=exhibit.matterStage?.(),genome=exhibit.matterGenome?.();
          if(state&&el.dataset.labState!==state)el.dataset.labState=state;
          if(genome&&el.dataset.labGenome!==genome.id){el.dataset.labGenome=genome.id;el.dataset.labSpecies=genome.species;}
          if(labInput.phase==='dispersion'){const exact=String(labInput.incidence??48);if(el.dataset.labIncidenceRendered!==exact)el.dataset.labIncidenceRendered=exact;}else delete el.dataset.labIncidenceRendered;
          const reading=refractionCompare?exhibit.refractionReading?.():undefined;
          if(reading){
            const set=(k:string,v:number|string|boolean)=>{const next=String(v);if(el.dataset[k]!==next)el.dataset[k]=next;};
            set('labRefractionIor',reading.ior);set('labRefractionDropletIor',reading.dropletIor);set('labRefractionTime',reading.time);set('labRefractionGrid',reading.grid);set('labRefractionAmplitude',reading.amplitude);set('labRefractionScale',reading.scale);
            set('labRefractionPose',[...camera.position.toArray(),...exhibit.orbit.position.toArray(),exhibit.orbit.rotation.x,exhibit.orbit.rotation.y,exhibit.orbit.rotation.z,exhibit.model.scale.x,...exhibit.key.position.toArray(),exhibit.key.intensity,...exhibit.cursorLight.position.toArray(),exhibit.cursorLight.intensity].join(','));
          }else {delete el.dataset.labRefractionIor;delete el.dataset.labRefractionDropletIor;delete el.dataset.labRefractionTime;delete el.dataset.labRefractionGrid;delete el.dataset.labRefractionAmplitude;delete el.dataset.labRefractionScale;delete el.dataset.labRefractionPose;}
        }
      } else if(opticalSeat){
        const lens=el.closest<HTMLElement>('[data-lens-bench]');
        if(lens){exhibit.setLensControls?.(readLensControls(lens.dataset));el.dataset.lensState='ready';}
      } else if(spatialControls&&spatialFrame){
        el.dataset.spatialScanMode=String(spatialModes.indexOf(spatialControls.mode));
        if(studio){el.dataset.spatialStudio='active';el.dataset.spatialStudioKey=exhibit.key.position.toArray().map(v=>v.toFixed(6)).join(',');el.dataset.spatialStudioRoughness=String(spatialFrame.studioRoughness??'');}
        else {delete el.dataset.spatialStudio;delete el.dataset.spatialStudioKey;delete el.dataset.spatialStudioRoughness;}
        if(reflection&&spatialFrame.reflection){const a=spatialFrame.reflection;el.dataset.spatialReflection='active';el.dataset.spatialReflectionBands=String(a.bands);el.dataset.spatialReflectionAxis=a.axis.map(v=>v.toFixed(6)).join(',');el.dataset.spatialReflectionNormal=a.normal;el.dataset.spatialReflectionMeshes=String(a.assigned);}
        else{delete el.dataset.spatialReflection;delete el.dataset.spatialReflectionBands;delete el.dataset.spatialReflectionAxis;delete el.dataset.spatialReflectionNormal;delete el.dataset.spatialReflectionMeshes;}
      } else {
        exhibit.update(tSec, view);
      }
      exhibit.shadow.visible=!(card&&id==="identity")&&!profileSculpture&&id!=='matter-lab'&&!opticalSeat&&!inspecting;
      const shadowUniforms = exhibit.shadow.material.uniforms;
      shadowUniforms.uEntrance.value = ent;
      shadowUniforms.uLift.value = bounded((exhibit.orbit.position.y + 0.085) * 4.2, 0, 1);
      for (const [index, part] of exhibit.parts.entries()) {
        const active = Math.min(1, view);
        const focus = Math.max(0, 1 - Math.abs(view - index) * .68) * active;
        part.node.position.copy(part.base).addScaledVector(part.delta, .42 * active + .95 * focus);
      }
      renderer.render(exhibit.scene, camera);
      if(spatialFrame){
        el.dataset.spatialVisible=spatialFrame.visible.join(',');
        el.dataset.spatialTriangles=String(spatialFrame.triangles);
        el.dataset.spatialSeparation=String(Math.round(spatialFrame.separation*100));
        el.dataset.spatialIsolated=spatialFrame.isolated??'all';
      }
      calls += renderer.info.render.calls;
      triangles += renderer.info.render.triangles;
      el.dataset.observableReady = 'true';
      if (card && id === 'identity' && isHome(url)) reportFirstPaint(url);
    }
    if(showNebula)canvas.dataset.matterBackdrop="procedural-nebula";else delete canvas.dataset.matterBackdrop;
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
    delete canvas.dataset.spatialHandoff;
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
    if(id==='spatial')canvas.dataset.spatialHandoff='pending';
    // Never intercept, await, or rewrite the native link.
    wake();
  };
  const pausePrism = (event: MouseEvent) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-prism-pause]') : null;
    if (!button) return;
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    wake();
  };
  const cancelHandoff = () => { flight = null; delete canvas.dataset.spatialHandoff; wake(); };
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
    const fullscreen = document.fullscreenElement ??
      (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement ?? null;
    const reason = fieldSuspension(document.hidden, fullscreen, canvas, Boolean(nativeFullscreenVideo?.isConnected));
    sleeping = Boolean(reason);
    if (reason) canvas.dataset.renderSuspended = reason;
    else delete canvas.dataset.renderSuspended;
    if (sleeping) { flight = null; controls.cancel(); labAtlasController?.abort();labAtlasController=undefined; }
    last = 0;
    if (sleeping && frame) { cancelAnimationFrame(frame); frame = 0; }
    if (!sleeping) wake();
  };
  const nativeFullscreenStart = (event: Event) => {
    if (!(event.target instanceof HTMLVideoElement)) return;
    nativeFullscreenVideo = event.target;
    visibility();
  };
  const nativeFullscreenEnd = (event: Event) => {
    if (event.target !== nativeFullscreenVideo) return;
    nativeFullscreenVideo = null;
    visibility();
  };
  const mutation = new MutationObserver((records) => {
    if (nativeFullscreenVideo && !nativeFullscreenVideo.isConnected) {
      nativeFullscreenVideo = null;
      visibility();
    }
    if(studioSeat&&!studioStillActive())restoreStudio();
    if(reflectionSeat&&!reflectionStillActive())restoreReflection();
    if(refractionSeat&&!refractionStillActive())resetRefraction();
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
  mutation.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-stage','data-lab-phase','data-lab-seed','data-lab-time','data-lab-playing','data-lab-light-x','data-lab-light-y','data-lab-incidence','data-lab-refraction-compare','data-lab-ior','data-lens-aperture','data-lens-sensor','data-assembly-separation','data-assembly-isolated','data-studio-enabled','data-studio-azimuth','data-studio-elevation','data-studio-roughness','data-reflection-enabled','data-reflection-bands','data-reflection-axis','data-reflection-normal'] });
  function restorePosters() {
    for (const { el } of slots) {
      delete el.dataset.observableReady;
      delete el.dataset.spatialStudio;delete el.dataset.spatialStudioKey;delete el.dataset.spatialStudioRoughness;
      delete el.dataset.spatialReflection;delete el.dataset.spatialReflectionBands;delete el.dataset.spatialReflectionAxis;delete el.dataset.spatialReflectionNormal;delete el.dataset.spatialReflectionMeshes;
      delete el.dataset.spatialVisible;delete el.dataset.spatialTriangles;delete el.dataset.spatialSeparation;delete el.dataset.spatialIsolated;
      delete el.dataset.objectYaw;
      delete el.dataset.objectPitch;
      delete el.dataset.labIncidenceRendered;
    }
  }
  const lost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    restoreStudio();
    restoreReflection();
    resetRefraction();
    labAtlasController?.abort();labAtlasController=undefined;labAtlas?.dispose();labAtlas=undefined;labAtlasFallback=false;
    homeReady = false;
    atlasRebakeRequired = !!atlas;
    atlasFallback = false;
    bootController?.abort();
    bootController = undefined;
    cancelFirstPaint();
    delete canvas.dataset.matterAtlas;
    controls.cancel();
    flight = null;
    delete canvas.dataset.routeFlight;
    delete canvas.dataset.flightProgress;
    restorePosters();
  };
  const restored = () => {
    contextLost = false;
    last = 0;
    if (atlasRebakeRequired || isHome(location.pathname)) prepareHome();
    wake();
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  document.addEventListener('click',startHandoff,true);
  document.addEventListener('click',pausePrism);
  window.addEventListener('popstate',cancelHandoff);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', resize, { passive: true });
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('fullscreenchange', visibility);
  document.addEventListener('webkitfullscreenchange', visibility);
  document.addEventListener('webkitbeginfullscreen', nativeFullscreenStart, true);
  document.addEventListener('webkitendfullscreen', nativeFullscreenEnd, true);
  visibility();
  return () => {
    disposed = true;
    restoreReflection();
    resetRefraction();
    labAtlasController?.abort();labAtlasController=undefined;labAtlas?.dispose();labAtlas=undefined;
    bootController?.abort();
    bootController = undefined;
    cancelFirstPaint();
    delete canvas.dataset.matterAtlas;
    if (frame) cancelAnimationFrame(frame);
    mutation.disconnect();
    controls.dispose();
    document.removeEventListener('click',startHandoff,true);
    document.removeEventListener('click',pausePrism);
    window.removeEventListener('popstate',cancelHandoff);
    window.removeEventListener('resize', resize);
    window.removeEventListener('scroll', resize);
    window.removeEventListener('pointermove', onPointer);
    document.removeEventListener('visibilitychange', visibility);
    document.removeEventListener('fullscreenchange', visibility);
    document.removeEventListener('webkitfullscreenchange', visibility);
    document.removeEventListener('webkitbeginfullscreen', nativeFullscreenStart, true);
    document.removeEventListener('webkitendfullscreen', nativeFullscreenEnd, true);
    delete canvas.dataset.renderSuspended;
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
    restorePosters();
    scenes.forEach(scene => {
      scene.dispose();
      scene.halo.geometry.dispose();
      scene.halo.material.dispose();
      scene.shadow.geometry.dispose();
      scene.shadow.material.dispose();
    });
    scenes.clear();
    atlas?.dispose();
    atlas = undefined;
    monument?.dispose();monument=null;
    envRT.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
