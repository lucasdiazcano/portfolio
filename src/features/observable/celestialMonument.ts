import {
  AdditiveBlending, AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, Color,
  DirectionalLight, DodecahedronGeometry, DoubleSide, EdgesGeometry, Group, HemisphereLight,
  IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh,
  MeshStandardMaterial, Object3D, OctahedronGeometry, PerspectiveCamera, PlaneGeometry,
  PointLight, Points, Quaternion, Scene, ShaderMaterial, TorusGeometry, Vector3,
} from 'three';
import { ease, mix } from './choreography';

export type CelestialMonument = {
  scene: Scene;
  camera: PerspectiveCamera;
  root: Group;
  update: (params: {
    tSec: number;
    w: number;
    h: number;
    scrollProgress: number;
    filteredX: number;
    filteredY: number;
    url: string;
  }) => void;
  dispose: () => void;
};

type RingSpec = {
  r: number;
  tube: number;
  color: string;
  opacity: number;
  tiltX: number;
  tiltY: number;
  tiltZ: number;
  speedX: number;
  speedY: number;
  speedZ: number;
  wobbleAmp: number;
  wobbleFreq: number;
};

type SatelliteSpec = {
  a: number;
  b: number;
  incX: number;
  incZ: number;
  speed: number;
  phase: number;
  spin: number;
  scale: number;
  color: string;
};

const TAU = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);

export function createCelestialMonument(): CelestialMonument {
  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 15.5);

  const root = new Group();
  scene.add(root);

  const disposables: { dispose: () => void }[] = [];

  // ---------------------------------------------------------------------------
  // Lighting — cool starlight key, champagne-brass rim, and inner singularity glow
  // ---------------------------------------------------------------------------
  const ambient = new AmbientLight('#7ea8c4', 0.52);
  const hemi = new HemisphereLight('#d8f2ff', '#162638', 0.65);
  const keyLight = new DirectionalLight('#dcefff', 2.15);
  keyLight.position.set(6, 7, 9);
  const rimLight = new DirectionalLight('#e8c48b', 1.65);
  rimLight.position.set(-7, -4, -5);
  const coreLight = new PointLight('#87dbff', 3.4, 22, 1.5);
  coreLight.position.set(0, 0, 0);
  scene.add(ambient, hemi, keyLight, rimLight);
  root.add(coreLight);

  // ---------------------------------------------------------------------------
  // Layer 1 — Multi-Shell Crystalline Singularity Core (5 draw calls)
  // ---------------------------------------------------------------------------
  const coreGeo = new OctahedronGeometry(1.05, 1);
  const coreMat = new MeshStandardMaterial({
    color: '#0c1f32',
    emissive: '#4da8e8',
    emissiveIntensity: 0.48,
    metalness: 0.72,
    roughness: 0.22,
    flatShading: true,
    transparent: true,
    opacity: 0.72,
  });
  const coreMesh = new Mesh(coreGeo, coreMat);
  const coreEdgesGeo = new EdgesGeometry(coreGeo, 1);
  const coreEdgesMat = new LineBasicMaterial({
    color: '#e8c48b',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const coreEdges = new LineSegments(coreEdgesGeo, coreEdgesMat);
  coreMesh.add(coreEdges);
  root.add(coreMesh);
  disposables.push(coreGeo, coreMat, coreEdgesGeo, coreEdgesMat);

  // Mid dodecahedral geodesic cage
  const midCageSourceGeo = new DodecahedronGeometry(2.15, 1);
  const midCageGeo = new EdgesGeometry(midCageSourceGeo, 1);
  midCageSourceGeo.dispose();
  const midCageMat = new LineBasicMaterial({
    color: '#7fd3ff',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const midCage = new LineSegments(midCageGeo, midCageMat);
  root.add(midCage);
  disposables.push(midCageGeo, midCageMat);

  // Outer sculpted Fresnel energy shell
  const shellGeo = new IcosahedronGeometry(3.45, 2);
  const shellMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uCyan: { value: new Color('#7fd3ff') },
      uBrass: { value: new Color('#e8c48b') },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      void main() {
        float harmonic = sin(uTime * 0.62 + position.y * 0.95) * 0.011
                       + cos(uTime * 0.43 + position.x * 0.8 - position.z * 0.6) * 0.007;
        vec3 displaced = position * (1.0 + harmonic);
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

        // Chromatic cyan / starlight / brass Fresnel dispersion
        float fCyan = pow(ndv, 2.2);
        float fStar = pow(ndv, 2.85);
        float fBrass = pow(ndv, 3.6);
        vec3 fresnelCol = uCyan * fCyan * 0.28
                        + vec3(0.90, 0.96, 1.0) * fStar * 0.16
                        + uBrass * fBrass * 0.22;

        // Moving latitude & longitude plasma scanlines
        float lonAngle = atan(vObjPos.z, vObjPos.x);
        float latScan = 1.0 - smoothstep(0.0, 0.075, abs(fract(vObjPos.y * 1.25 - uTime * 0.075) - 0.5));
        float lonScan = 1.0 - smoothstep(0.0, 0.052, abs(fract(lonAngle * 2.546479 + uTime * 0.025) - 0.5));
        float latPulse = smoothstep(0.90, 1.0, sin(vObjPos.y * 2.6 - uTime * 1.15));
        float lonPulse = smoothstep(0.93, 1.0, sin(lonAngle * 4.0 + uTime * 0.82));
        float bandSweep = 0.5 + 0.5 * sin(vObjPos.y * 0.85 - uTime * 0.52);

        vec3 gridCol = mix(uCyan, uBrass, smoothstep(0.52, 1.0, bandSweep) * 0.5);
        float gridAlpha = (latScan * 0.095 + lonScan * 0.055) * (0.35 + fCyan * 0.9);
        vec3 plasmaCol = mix(uCyan, uBrass, 0.52) * (latPulse * 0.30 + lonPulse * 0.18) * (0.42 + fCyan * 0.85);

        vec3 col = fresnelCol + gridCol * gridAlpha + plasmaCol;
        float alpha = clamp(length(col) * 0.78, 0.0, 0.92) * uFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const shellMesh = new Mesh(shellGeo, shellMat);
  root.add(shellMesh);
  disposables.push(shellGeo, shellMat);

  // Outer precision geodesic wireframe
  const outerWireSourceGeo = new IcosahedronGeometry(3.58, 2);
  const outerWireGeo = new EdgesGeometry(outerWireSourceGeo, 8);
  outerWireSourceGeo.dispose();
  const outerWireMat = new LineBasicMaterial({
    color: '#8fd8ff',
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const outerWire = new LineSegments(outerWireGeo, outerWireMat);
  root.add(outerWire);
  disposables.push(outerWireGeo, outerWireMat);

  // ---------------------------------------------------------------------------
  // Layer 2 — 7 Concentric Armillary & Vernier Rings (7 draw calls)
  // ---------------------------------------------------------------------------
  const ringSpecs: RingSpec[] = [
    { r: 3.90, tube: 0.022, color: '#87dbff', opacity: 0.34, tiltX: 0.58, tiltY: 0.12, tiltZ: -0.44, speedX: 0.00, speedY: -0.16, speedZ: 0.04, wobbleAmp: 0.08, wobbleFreq: 0.24 },
    { r: 4.55, tube: 0.036, color: '#e8c48b', opacity: 0.42, tiltX: 1.24, tiltY: 0.00, tiltZ: 0.20, speedX: 0.00, speedY: 0.11, speedZ: 0.00, wobbleAmp: 0.06, wobbleFreq: 0.21 },
    { r: 5.20, tube: 0.017, color: '#d9f0ff', opacity: 0.28, tiltX: -0.74, tiltY: 0.35, tiltZ: 0.68, speedX: 0.14, speedY: 0.07, speedZ: -0.05, wobbleAmp: 0.09, wobbleFreq: 0.19 },
    { r: 5.85, tube: 0.030, color: '#e8c48b', opacity: 0.36, tiltX: 0.22, tiltY: -0.25, tiltZ: 1.32, speedX: -0.06, speedY: -0.09, speedZ: 0.08, wobbleAmp: 0.07, wobbleFreq: 0.16 },
    { r: 6.60, tube: 0.020, color: '#87dbff', opacity: 0.30, tiltX: 1.05, tiltY: 0.48, tiltZ: -0.82, speedX: 0.05, speedY: 0.075, speedZ: -0.04, wobbleAmp: 0.08, wobbleFreq: 0.14 },
    { r: 7.45, tube: 0.015, color: '#d9f0ff', opacity: 0.24, tiltX: -0.42, tiltY: -0.60, tiltZ: 0.32, speedX: -0.04, speedY: -0.055, speedZ: 0.06, wobbleAmp: 0.06, wobbleFreq: 0.12 },
    { r: 8.40, tube: 0.024, color: '#e8c48b', opacity: 0.28, tiltX: 1.38, tiltY: 0.18, tiltZ: -0.18, speedX: 0.00, speedY: 0.042, speedZ: 0.02, wobbleAmp: 0.05, wobbleFreq: 0.10 },
  ];

  const rings = ringSpecs.map((spec) => {
    const geo = new TorusGeometry(spec.r, spec.tube, 10, 112);
    const mat = new MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.28,
      metalness: 0.78,
      roughness: 0.22,
      transparent: true,
      opacity: spec.opacity,
      depthWrite: false,
    });
    const mesh = new Mesh(geo, mat);
    mesh.rotation.set(spec.tiltX, spec.tiltY, spec.tiltZ);
    root.add(mesh);
    disposables.push(geo, mat);
    return { mesh, mat, spec };
  });

  // ---------------------------------------------------------------------------
  // Layer 3 — Instanced Precision Vernier Degree Ticks & Radial Struts (1 draw call)
  // 72 ticks on equatorial ring (r=4.55) + 72 ticks on inclined meridian ring (r=5.85)
  // ---------------------------------------------------------------------------
  const TICKS_PER_RING = 72;
  const TOTAL_TICKS = TICKS_PER_RING * 2;
  const tickGeo = new BoxGeometry(1, 1, 1);
  const tickMat = new MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#e8c48b',
    emissiveIntensity: 0.42,
    metalness: 0.75,
    roughness: 0.24,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const vernierTicks = new InstancedMesh(tickGeo, tickMat, TOTAL_TICKS);
  const vernierGroup = new Group();
  vernierGroup.add(vernierTicks);
  root.add(vernierGroup);
  disposables.push(tickGeo, tickMat, vernierTicks);

  {
    const dummy = new Object3D();
    const color = new Color();
    const ringMatrix = new Matrix4();
    const localMatrix = new Matrix4();
    const finalMatrix = new Matrix4();
    const qRot = new Quaternion();

    const vernierRings = [
      { r: 4.55, tiltX: 1.24, tiltY: 0.0, tiltZ: 0.20, majorColor: '#f7dca4', minorColor: '#cfa96e' },
      { r: 5.85, tiltX: 0.22, tiltY: -0.25, tiltZ: 1.32, majorColor: '#b8ecff', minorColor: '#7fd3ff' },
    ];

    let idx = 0;
    for (const vr of vernierRings) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(vr.tiltX, vr.tiltY, vr.tiltZ);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ringMatrix.copy(dummy.matrix);

      for (let i = 0; i < TICKS_PER_RING; i++) {
        const theta = (i / TICKS_PER_RING) * TAU;
        const isMajor = i % 6 === 0;
        const isMid = !isMajor && i % 3 === 0;
        const radialLen = isMajor ? 0.44 : isMid ? 0.26 : 0.16;
        const thickness = isMajor ? 0.028 : 0.015;
        const depth = isMajor ? 0.032 : 0.016;
        const offsetR = vr.r + (isMajor ? 0.05 : 0.02);

        const cx = Math.cos(theta) * offsetR;
        const cy = Math.sin(theta) * offsetR;

        qRot.setFromAxisAngle(new Vector3(0, 0, 1), theta);
        localMatrix.compose(
          new Vector3(cx, cy, 0),
          qRot,
          new Vector3(radialLen, thickness, depth),
        );
        finalMatrix.multiplyMatrices(ringMatrix, localMatrix);
        vernierTicks.setMatrixAt(idx, finalMatrix);
        vernierTicks.setColorAt(idx, color.set(isMajor ? vr.majorColor : vr.minorColor));
        idx++;
      }
    }
    vernierTicks.instanceMatrix.needsUpdate = true;
    if (vernierTicks.instanceColor) vernierTicks.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------
  // Layer 4 — Instanced Floating Orbital Satellites & Geometric Nodes (1 draw call)
  // 48 faceted octahedra orbiting along 4 inclined elliptical paths
  // ---------------------------------------------------------------------------
  const orbitDefs = [
    { a: 4.35, b: 3.95, incX: 0.95, incZ: 0.24, speedBase: 0.36, palette: ['#87dbff', '#f2cf97', '#d9f0ff'] },
    { a: 5.55, b: 4.95, incX: -0.68, incZ: 0.72, speedBase: -0.28, palette: ['#e8c48b', '#87dbff', '#ffffff'] },
    { a: 6.75, b: 6.10, incX: 0.44, incZ: -1.05, speedBase: 0.21, palette: ['#b6ebff', '#e8c48b', '#87dbff'] },
    { a: 8.05, b: 7.25, incX: 1.28, incZ: -0.36, speedBase: -0.15, palette: ['#f7dca4', '#d9f0ff', '#7fd3ff'] },
  ];

  const satSpecs: SatelliteSpec[] = [];
  for (let p = 0; p < orbitDefs.length; p++) {
    const def = orbitDefs[p];
    const perPath = 12;
    for (let j = 0; j < perPath; j++) {
      const idx = p * perPath + j;
      satSpecs.push({
        a: def.a + ((idx % 3) - 1) * 0.14,
        b: def.b + (((idx + 1) % 3) - 1) * 0.12,
        incX: def.incX + ((j % 2 === 0 ? 1 : -1) * 0.045),
        incZ: def.incZ + ((j % 3 - 1) * 0.035),
        speed: def.speedBase * (0.86 + (j % 4) * 0.09),
        phase: (j / perPath) * TAU + p * 0.65,
        spin: 0.7 + (idx % 5) * 0.35,
        scale: j % 4 === 0 ? 1.32 : 0.72 + (j % 3) * 0.18,
        color: def.palette[idx % def.palette.length],
      });
    }
  }

  const satGeo = new OctahedronGeometry(0.088, 0);
  const satMat = new MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#9fe2ff',
    emissiveIntensity: 0.88,
    metalness: 0.42,
    roughness: 0.18,
    flatShading: true,
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
  });
  const satellites = new InstancedMesh(satGeo, satMat, satSpecs.length);
  {
    const c = new Color();
    for (let i = 0; i < satSpecs.length; i++) {
      satellites.setColorAt(i, c.set(satSpecs[i].color));
    }
    if (satellites.instanceColor) satellites.instanceColor.needsUpdate = true;
  }
  root.add(satellites);
  disposables.push(satGeo, satMat, satellites);

  const satDummy = new Object3D();
  const satVec = new Vector3();

  // ---------------------------------------------------------------------------
  // Layer 5 — Architectural Geodesic Arcs & Constellation Filaments (1 draw call)
  // ---------------------------------------------------------------------------
  const filamentPos: number[] = [];
  const filamentCol: number[] = [];
  {
    const cCyan = new Color('#7fd3ff');
    const cBrass = new Color('#e8c48b');
    const cStar = new Color('#d9f0ff');
    const pushSeg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, colA: Color, colB: Color) => {
      filamentPos.push(ax, ay, az, bx, by, bz);
      filamentCol.push(colA.r, colA.g, colA.b, colB.r, colB.g, colB.b);
    };

    // 6 sweeping 3D helical meridian ribs around r = 4.65 .. 6.25
    const ribCount = 6;
    const ribSteps = 44;
    for (let k = 0; k < ribCount; k++) {
      const baseLon = (k / ribCount) * TAU;
      const baseR = 4.75 + (k % 2) * 1.15;
      const col = k % 2 === 0 ? cCyan : cBrass;
      let prevX = 0;
      let prevY = 0;
      let prevZ = 0;
      for (let s = 0; s <= ribSteps; s++) {
        const u = s / ribSteps;
        const lat = (u - 0.5) * Math.PI * 0.86;
        const lon = baseLon + u * Math.PI * 0.95;
        const r = baseR + Math.sin(u * Math.PI) * 0.55;
        const x = r * Math.cos(lat) * Math.cos(lon);
        const y = r * Math.sin(lat);
        const z = r * Math.cos(lat) * Math.sin(lon);
        if (s > 0) pushSeg(prevX, prevY, prevZ, x, y, z, col, col);
        prevX = x;
        prevY = y;
        prevZ = z;
      }
    }

    // 4 architectural equatorial / ecliptic bracket arcs (r = 5.4 .. 7.6)
    const arcCount = 4;
    const arcSteps = 28;
    for (let k = 0; k < arcCount; k++) {
      const r = 5.45 + k * 0.72;
      const tilt = 0.45 + k * 0.38;
      const startAngle = k * 1.45;
      const span = Math.PI * 0.68;
      const col = k % 2 === 0 ? cStar : cBrass;
      let px = 0;
      let py = 0;
      let pz = 0;
      for (let s = 0; s <= arcSteps; s++) {
        const a = startAngle + (s / arcSteps) * span;
        const lx = Math.cos(a) * r;
        const ly = Math.sin(a) * r;
        const x = lx;
        const y = ly * Math.cos(tilt);
        const z = ly * Math.sin(tilt);
        if (s > 0) pushSeg(px, py, pz, x, y, z, col, col);
        px = x;
        py = y;
        pz = z;
      }
    }

    // Constellation chords linking 36 deterministic orbital anchor points (r = 4.4 .. 7.8)
    const anchors: Vector3[] = [];
    const anchorCount = 36;
    for (let i = 0; i < anchorCount; i++) {
      const u = fract(i * 0.61803398875);
      const v = fract(i * 0.38196601125 + 0.17);
      const theta = u * TAU;
      const phi = Math.acos(2 * v - 1);
      const r = 4.45 + fract(i * 0.754877666) * 3.35;
      anchors.push(new Vector3(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) * 0.85,
        r * Math.sin(phi) * Math.sin(theta),
      ));
    }
    for (let i = 0; i < anchorCount; i++) {
      const a = anchors[i];
      for (let j = i + 1; j < anchorCount; j++) {
        const b = anchors[j];
        const dist = a.distanceTo(b);
        if (dist > 2.2 && dist < 3.45) {
          const colA = i % 3 === 0 ? cBrass : cCyan;
          const colB = j % 3 === 0 ? cStar : cCyan;
          pushSeg(a.x, a.y, a.z, b.x, b.y, b.z, colA, colB);
        }
      }
    }
  }

  const filamentGeo = new BufferGeometry();
  filamentGeo.setAttribute('position', new BufferAttribute(new Float32Array(filamentPos), 3));
  filamentGeo.setAttribute('color', new BufferAttribute(new Float32Array(filamentCol), 3));
  const filamentMat = new LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const filaments = new LineSegments(filamentGeo, filamentMat);
  root.add(filaments);
  disposables.push(filamentGeo, filamentMat);

  // ---------------------------------------------------------------------------
  // Layer 6 — Custom GLSL Volumetric Equatorial Disc / Telemetry Plane (1 draw call)
  // ---------------------------------------------------------------------------
  const discGeo = new PlaneGeometry(16, 16);
  const discMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uCyan: { value: new Color('#7fd3ff') },
      uBrass: { value: new Color('#e8c48b') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFade;
      uniform vec3 uCyan;
      uniform vec3 uBrass;
      varying vec2 vUv;

      void main() {
        float d = length(vUv);
        if (d > 1.0) discard;

        float angle = atan(vUv.y, vUv.x);

        // Concentric logarithmic astrolabe rings
        float logR = log(max(d, 0.035)) * 4.2;
        float logRings = 1.0 - smoothstep(0.0, 0.075, abs(fract(logR - uTime * 0.035) - 0.5));
        float innerMask = smoothstep(0.14, 0.26, d);

        // Precision structural rings (primary & dashed vernier tracks)
        float rPrimary = 1.0 - smoothstep(0.002, 0.009, abs(d - 0.56));
        float dash = smoothstep(-0.12, 0.12, sin(angle * 36.0 + uTime * 0.22));
        float rDashed = (1.0 - smoothstep(0.002, 0.008, abs(d - 0.74))) * dash;
        float rOuter = 1.0 - smoothstep(0.002, 0.010, abs(d - 0.88));

        // Subtle radial degree ticks & cardinal crosshairs
        float tickBand = smoothstep(0.54, 0.56, d) * (1.0 - smoothstep(0.61, 0.63, d));
        float ticks = smoothstep(0.86, 0.97, cos(angle * 72.0 - uTime * 0.14)) * tickBand;
        float crossBand = smoothstep(0.24, 0.28, d) * (1.0 - smoothstep(0.86, 0.90, d));
        float crossHair = smoothstep(0.996, 0.9995, abs(cos(angle * 2.0 + uTime * 0.05))) * crossBand;

        // Rotating dual radar interference sweeps
        float sweepA = mod(angle + uTime * 0.42, 6.2831853);
        float sweepB = mod(angle - uTime * 0.24 + 3.1415926, 6.2831853);
        float wedgeA = (1.0 - smoothstep(0.0, 1.15, sweepA)) * innerMask * 0.14;
        float leadA = (1.0 - smoothstep(0.0, 0.025, sweepA)) * innerMask * 0.34;
        float interference = (0.5 + 0.5 * sin(d * 48.0 - uTime * 1.4 + angle * 2.0))
                           * (1.0 - smoothstep(0.0, 0.85, sweepB)) * innerMask * 0.065;

        // Soft core ambient nebula + clean radial edge falloff (0 at edge -> never clips)
        float coreHaze = exp(-d * d * 6.5) * 0.16;
        float edgeFalloff = 1.0 - smoothstep(0.56, 0.98, d);

        vec3 cyanLayer = uCyan * (
          logRings * innerMask * 0.15 +
          rPrimary * 0.24 +
          rDashed * 0.20 +
          ticks * 0.24 +
          wedgeA +
          interference +
          coreHaze
        );
        vec3 brassLayer = uBrass * (
          rOuter * 0.22 +
          crossHair * 0.28 +
          leadA * 0.30 +
          wedgeA * 0.38
        );

        vec3 col = cyanLayer + brassLayer;
        float alpha = clamp(length(col) * 0.85, 0.0, 0.85) * edgeFalloff * uFade;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const equatorialDisc = new Mesh(discGeo, discMat);
  equatorialDisc.rotation.set(1.24, 0.0, 0.20);
  root.add(equatorialDisc);
  disposables.push(discGeo, discMat);

  // ---------------------------------------------------------------------------
  // Layer 7 — 450-Star Custom-Shader Twinkling Depth Starfield (1 draw call)
  // Wide 3D volume: x: -22..22, y: -15..15, z: -18..2
  // ---------------------------------------------------------------------------
  const STAR_COUNT = 450;
  const starPositions = new Float32Array(STAR_COUNT * 3);
  const starScales = new Float32Array(STAR_COUNT);
  const starPhases = new Float32Array(STAR_COUNT);

  for (let i = 0; i < STAR_COUNT; i++) {
    const ux = fract(i * 0.7548776662466927 + 0.13);
    const uy = fract(i * 0.5698402909980532 + 0.47);
    const uz = fract(i * 0.4301597090019468 + 0.29);
    starPositions[i * 3] = (ux * 2 - 1) * 22;
    starPositions[i * 3 + 1] = (uy * 2 - 1) * 15;
    starPositions[i * 3 + 2] = -18 + uz * 20;
    starScales[i] = 0.55 + Math.pow(fract(i * 0.61803398875), 2.0) * 1.85;
    starPhases[i] = fract(i * 0.38196601125) * TAU;
  }

  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aScale', new BufferAttribute(starScales, 1));
  starGeo.setAttribute('aPhase', new BufferAttribute(starPhases, 1));

  const starMat = new ShaderMaterial({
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
        float s1 = sin(uTime * (0.95 + fract(aPhase) * 1.45) + aPhase * 3.1);
        float s2 = cos(uTime * (0.55 + fract(aPhase * 2.3) * 0.85) - aPhase * 1.7);
        float scint = 0.52 + 0.32 * s1 + 0.16 * s2;
        vTwinkle = clamp(scint, 0.0, 1.0);
        vTint = fract(aPhase * 1.73205);
        vDepth = smoothstep(38.0, 9.0, dist);
        gl_PointSize = clamp(aScale * uPixelRatio * (56.0 / dist) * (0.82 + vTwinkle * 0.34), 1.4, 14.0);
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
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float disc = smoothstep(0.5, 0.04, d);
        float core = smoothstep(0.20, 0.0, d);
        float crossSpike = exp(-abs(uv.x) * 18.0) * exp(-abs(uv.y) * 5.0)
                         + exp(-abs(uv.y) * 18.0) * exp(-abs(uv.x) * 5.0);
        vec3 col = mix(uCyan, uGold, smoothstep(0.56, 0.94, vTint));
        col += vec3(0.42) * core + col * crossSpike * 0.18;
        float alpha = (disc * 0.85 + crossSpike * 0.15) * (0.26 + 0.56 * vTwinkle) * vDepth * 0.72 * uFade;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const starfield = new Points(starGeo, starMat);
  scene.add(starfield);
  disposables.push(starGeo, starMat);

  // ---------------------------------------------------------------------------
  // Smooth choreography state
  // ---------------------------------------------------------------------------
  let bgX = 2.35;
  let bgY = 0.0;
  let bgScale = 1.06;
  let bgFade = 1.0;

  function update({
    tSec,
    w,
    h,
    scrollProgress,
    filteredX,
    filteredY,
    url,
  }: {
    tSec: number;
    w: number;
    h: number;
    scrollProgress: number;
    filteredX: number;
    filteredY: number;
    url: string;
  }) {
    const isMobile = w < 680;
    const isProjects = url.includes('/projects');
    const isProfile = url.includes('/profile');
    const isBlog = url.includes('/blog');

    const targetBgX = isMobile ? 0 : isProjects ? -2.3 : isProfile ? 2.15 : isBlog ? -1.45 : 2.4;
    const targetBgY = (scrollProgress - 0.35) * -1.85 + Math.sin(tSec * 0.34) * 0.16;
    const targetBgScale = (isMobile ? 0.82 : 1.06) + Math.sin(tSec * 0.40) * 0.016 - scrollProgress * 0.12;
    const targetBgFade = scrollProgress <= 0.08
      ? 1.0
      : mix(1.0, 0.34, ease((scrollProgress - 0.08) / 0.18));

    bgX += (targetBgX + filteredX * 0.55 - bgX) * 0.045;
    bgY += (targetBgY - filteredY * 0.35 - bgY) * 0.045;
    bgScale += (targetBgScale - bgScale) * 0.045;
    bgFade += (targetBgFade - bgFade) * 0.08;

    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();

    root.position.set(bgX, bgY, -1.6 - scrollProgress * 1.6);
    root.scale.setScalar(bgScale);
    root.rotation.set(
      0.16 + Math.sin(tSec * 0.21) * 0.08 + filteredY * 0.14 + scrollProgress * 0.45,
      tSec * 0.075 + filteredX * 0.18 + scrollProgress * 1.15,
      Math.cos(tSec * 0.16) * 0.05,
    );

    // Layer 1 choreography
    coreMesh.rotation.set(-tSec * 0.18, -tSec * 0.24, tSec * 0.11);
    midCage.rotation.set(tSec * 0.09, -tSec * 0.12, tSec * 0.05);
    outerWire.rotation.set(-tSec * 0.025, -tSec * 0.045, 0);
    shellMat.uniforms.uTime.value = tSec;
    shellMat.uniforms.uFade.value = bgFade;
    coreMat.opacity = 0.72 * bgFade;
    coreMat.emissiveIntensity = 0.48 * bgFade;
    coreEdgesMat.opacity = 0.42 * bgFade;
    midCageMat.opacity = 0.28 * bgFade;
    outerWireMat.opacity = 0.19 * bgFade;
    coreLight.intensity = 3.4 * bgFade;

    // Layer 2 choreography — 7 counter-rotating armillary rings
    for (let i = 0; i < rings.length; i++) {
      const { mesh, mat, spec } = rings[i];
      mesh.rotation.set(
        spec.tiltX + tSec * spec.speedX + Math.sin(tSec * spec.wobbleFreq + i) * spec.wobbleAmp,
        spec.tiltY + tSec * spec.speedY,
        spec.tiltZ + tSec * spec.speedZ + Math.cos(tSec * spec.wobbleFreq * 0.85 + i) * spec.wobbleAmp * 0.75,
      );
      mat.opacity = spec.opacity * bgFade;
      mat.emissiveIntensity = 0.28 * bgFade;
    }

    // Layer 3 choreography — vernier ticks slow precession
    vernierGroup.rotation.set(
      Math.sin(tSec * 0.18) * 0.04,
      tSec * 0.055,
      Math.cos(tSec * 0.14) * 0.03,
    );
    tickMat.opacity = 0.76 * bgFade;
    tickMat.emissiveIntensity = 0.42 * bgFade;

    // Layer 4 choreography — 48 instanced elliptical orbital satellites
    for (let i = 0; i < satSpecs.length; i++) {
      const s = satSpecs[i];
      const theta = tSec * s.speed + s.phase;
      const lx = Math.cos(theta) * s.a;
      const ly = Math.sin(theta) * s.b;
      const cosX = Math.cos(s.incX);
      const sinX = Math.sin(s.incX);
      const cosZ = Math.cos(s.incZ);
      const sinZ = Math.sin(s.incZ);
      // Apply X inclination then Z inclination
      const y1 = ly * cosX;
      const z1 = ly * sinX;
      const rx = lx * cosZ - y1 * sinZ;
      const ry = lx * sinZ + y1 * cosZ;
      satVec.set(rx, ry, z1);

      satDummy.position.copy(satVec);
      satDummy.rotation.set(tSec * s.spin + s.phase, tSec * s.spin * 1.3, s.phase);
      satDummy.scale.setScalar(s.scale * (0.86 + 0.22 * Math.sin(tSec * 2.1 + s.phase)));
      satDummy.updateMatrix();
      satellites.setMatrixAt(i, satDummy.matrix);
    }
    satellites.instanceMatrix.needsUpdate = true;
    satMat.opacity = 0.90 * bgFade;
    satMat.emissiveIntensity = 0.88 * bgFade;

    // Layer 5 choreography — architectural geodesic arcs & constellation filaments
    filaments.rotation.set(
      Math.sin(tSec * 0.12) * 0.06,
      -tSec * 0.032,
      Math.cos(tSec * 0.10) * 0.04,
    );
    filamentMat.opacity = 0.22 * bgFade;

    // Layer 6 choreography — volumetric equatorial telemetry disc
    equatorialDisc.rotation.set(
      1.24 + Math.sin(tSec * 0.19) * 0.05,
      tSec * 0.03,
      0.20 + Math.cos(tSec * 0.15) * 0.04,
    );
    discMat.uniforms.uTime.value = tSec;
    discMat.uniforms.uFade.value = bgFade;

    // Layer 7 choreography — 450-star depth starfield with scroll parallax
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, isMobile ? 1.15 : 1.65);
    starfield.position.set(
      -filteredX * 0.65,
      scrollProgress * 2.8 + filteredY * 0.45,
      -scrollProgress * 1.4,
    );
    starfield.rotation.set(
      tSec * 0.012 + scrollProgress * 0.18,
      -tSec * 0.020 + filteredX * 0.05,
      0,
    );
    starMat.uniforms.uTime.value = tSec;
    starMat.uniforms.uFade.value = mix(0.65, 1.0, bgFade);
    starMat.uniforms.uPixelRatio.value = dpr;
  }

  function dispose() {
    for (const item of disposables) {
      item.dispose();
    }
    disposables.length = 0;
  }

  return { scene, camera, root, update, dispose };
}
