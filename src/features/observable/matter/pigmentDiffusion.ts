import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  LineSegments,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';

const TAU = Math.PI * 2;
const PHI = 0.618033988749895;
const fract = (x: number) => x - Math.floor(x);

const MAX_STRANDS = 320;
const MOBILE_STRANDS = 140;
const STRAND_SEGS = 28;

const MAX_MIST = 10500;
const MOBILE_MIST = 4200;

const MAX_FLANK_DROPS = 1400;
const MOBILE_FLANK_DROPS = 560;

/**
 * Shared analytical buoyant-plume advection GLSL (Kelvin-Helmholtz / Rayleigh-Taylor
 * inspired):
 *  - One dominant broad central column rising slightly off-axis
 *  - Two flanking asymmetric secondary plumes curling outward and upward
 *  - Toroidal vortex-ring fold-back at the crown (soft billowing ink caps, never flat disks)
 *  - Multi-frequency divergence-free-like trigonometric curl eddies along height
 */
const PLUME_FIELD_GLSL = /* glsl */ `
  vec3 plumeCurl(vec3 p, float t) {
    float x = sin(p.y * 3.1 + p.z * 2.2 - t * 0.72) + 0.45 * cos(p.z * 5.6 - p.x * 3.4 + t * 0.95);
    float y = sin(p.z * 2.8 + p.x * 2.5 + t * 0.58) + 0.40 * sin(p.x * 5.1 - p.y * 3.7 - t * 0.82);
    float z = cos(p.x * 3.0 + p.y * 2.4 - t * 0.66) + 0.45 * sin(p.y * 5.4 - p.z * 3.2 + t * 0.88);
    return vec3(x, y, z);
  }

  /**
   * Computes a point along one rising liquid pigment filament/plume.
   * h in [0..1] from glowing magenta pool (y = -0.68) to billowing crown (y ≈ +0.76).
   * family in [0..1]: <0.54 main broad column, 0.54..0.79 left sweeping wing, >0.79 right curling plume.
   */
  void evalPlumePoint(
    float h,
    float angle,
    float radSeed,
    float family,
    float phase,
    float t,
    out vec3 outPos,
    out float outCap,
    out float outEdge
  ) {
    float isMain = step(family, 0.54);
    float isLeft = step(0.54, family) * step(family, 0.79);
    float isRight = step(0.79, family);

    // Base origin tightly nestled inside the luminous magenta backlit pool
    float baseR = mix(0.05, 0.34, pow(radSeed, 0.78));
    vec2 centerOffset =
      isMain  * vec2(0.02, 0.0) +
      isLeft  * vec2(-0.18, 0.04) +
      isRight * vec2(0.20, -0.04);

    // Variable plume heights create an organic staggered skyline (no uniform ceiling)
    float maxH =
      isMain  * (1.16 + 0.34 * sin(phase * 3.1 + 0.6) + 0.16 * radSeed) +
      isLeft  * (0.78 + 0.24 * sin(phase * 2.7 + 1.9)) +
      isRight * (0.94 + 0.28 * cos(phase * 2.9 + 0.4));

    float y = -0.67 + h * maxH;

    // Classic fluid waist pinch near the pool followed by sweeping mushroom/wing flare
    float pinch = mix(0.92, 0.72, smoothstep(0.02, 0.24, h));
    float flare =
      isMain  * (0.28 * pow(h, 1.35) + 0.22 * smoothstep(0.58, 0.96, h)) +
      isLeft  * (0.42 * pow(h, 1.15) + 0.16 * smoothstep(0.52, 0.95, h)) +
      isRight * (0.38 * pow(h, 1.25) + 0.18 * smoothstep(0.55, 0.96, h));

    // Lateral sweeping curve (main column leans gently, flanks sweep outward like silk fins)
    vec2 drift =
      isMain  * vec2(0.11 * sin(h * 2.6 - t * 0.28 + 0.3) - 0.06 * h, 0.06 * cos(h * 2.2 + t * 0.24)) +
      isLeft  * vec2(-0.34 * pow(h, 1.08) + 0.07 * sin(h * 4.1 - t * 0.35), 0.10 * sin(h * 3.0)) +
      isRight * vec2(0.29 * pow(h, 1.12) - 0.06 * cos(h * 3.8 + t * 0.32), -0.09 * sin(h * 2.8));

    // Radial position with subtle azimuthal billowing
    float ripple = 0.075 * sin(angle * 4.0 + h * 6.5 - t * 0.65) + 0.045 * cos(angle * 7.0 - h * 9.0 + t * 0.5);
    float r = (baseR * pinch + flare * (0.48 + 0.52 * radSeed)) * (1.0 + ripple * smoothstep(0.10, 0.65, h));

    vec2 xz = centerOffset + drift + vec2(cos(angle), sin(angle)) * r;

    // Toroidal vortex-ring fold-back at the crown (soft curling billowing caps, NOT flat plates)
    float capMask = smoothstep(0.68, 1.0, h);
    float curlAng = capMask * (1.15 + 0.65 * radSeed) * (0.65 + 0.35 * sin(angle * 3.0 + phase));
    vec2 outDir = normalize(xz - (centerOffset + drift) + vec2(1e-4, 0.0));
    xz += outDir * sin(curlAng) * (0.14 + 0.10 * radSeed) * capMask;
    y -= (1.0 - cos(curlAng)) * (0.16 + 0.09 * radSeed) * capMask;

    // Fine Kelvin-Helmholtz liquid curl eddies (stronger higher up, anchored at pool base)
    vec3 pRaw = vec3(xz.x, y, xz.y);
    float eddyGain = smoothstep(0.03, 0.38, h) * (0.048 + 0.068 * h + 0.038 * capMask);
    vec3 eddy = plumeCurl(pRaw * 1.45 + vec3(phase * 0.37, 0.0, phase * 0.23), t);
    pRaw += eddy * eddyGain;

    // Soft wave-shear along filaments so neighboring strands interweave organically
    float weave = 0.032 * sin(h * 11.5 - t * 0.85 + phase * 6.2831);
    pRaw.x += weave;
    pRaw.z += 0.028 * cos(h * 9.5 + t * 0.72 + phase * 4.1);

    outPos = pRaw;
    outCap = capMask;
    outEdge = clamp(radSeed, 0.0, 1.0);
  }
`;

const POOL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const POOL_FRAG = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform float uAmount;
  varying vec2 vUv;

  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;

    // Luminous hot-magenta backlit surface pool inspired by macro ink photography
    float ring1 = exp(-pow((r - (0.34 + 0.015 * sin(uTime * 0.9))) / 0.055, 2.0));
    float ring2 = exp(-pow((r - (0.50 + 0.020 * cos(uTime * 0.7))) / 0.095, 2.0)) * 0.55;
    float core = exp(-r * r * 6.8);
    float wash = exp(-r * r * 2.35) * (1.0 - smoothstep(0.68, 0.99, r));

    // Subtle concentric thermal ripples radiating under the rising ink column
    float ripple = 0.5 + 0.5 * sin(r * 28.0 - uTime * 1.9);
    float rippleMask = smoothstep(0.08, 0.25, r) * (1.0 - smoothstep(0.45, 0.85, r));

    vec3 deepRose = vec3(0.48, 0.018, 0.22);
    vec3 hotMagenta = vec3(1.0, 0.14, 0.48);
    vec3 whitePink = vec3(1.0, 0.84, 0.93);

    vec3 col = deepRose * wash
             + hotMagenta * (core * 0.85 + ring1 * 0.95 + ring2 * 0.42 + ripple * rippleMask * 0.16)
             + whitePink * (pow(core, 2.2) * 0.92 + ring1 * 0.52);

    float alpha = clamp((wash * 0.78 + core * 0.92 + ring1 * 0.85 + ring2 * 0.35) * uAmount, 0.0, 0.96);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const BODY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BODY_FRAG = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform float uAmount;
  uniform float uPlaneBias;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.05 + vec2(13.7, 29.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Rising asymmetrical smoky violet silhouette inside the filament column
    float h = clamp((vUv.y + 1.0) * 0.5, 0.0, 1.0);
    float width = 0.36 + 0.30 * pow(h, 1.1) + 0.12 * sin(h * 4.5 + uPlaneBias);
    float center = 0.08 * sin(h * 3.1 - uTime * 0.25 + uPlaneBias);
    float dx = abs(vUv.x - center) / max(0.05, width);
    float envX = 1.0 - smoothstep(0.25, 1.0, dx);
    float envY = smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.76, 1.0, h));

    vec2 np = vec2(vUv.x * 3.1, vUv.y * 2.4 - uTime * 0.20) + uPlaneBias;
    float warp = fbm(np);
    float cloud = fbm(np * 1.35 + vec2(warp * 0.9, -warp * 0.5));
    float density = smoothstep(0.24, 0.84, cloud) * envX * envY;

    // Hot magenta bounce illumination strictly near the backlit pool base
    float baseBounce = exp(-h * h * 14.0);
    vec3 deepViolet = vec3(0.24, 0.12, 0.36);
    vec3 lilac = vec3(0.64, 0.50, 0.82);
    vec3 magenta = vec3(0.95, 0.24, 0.58);

    vec3 col = mix(deepViolet, lilac, smoothstep(0.32, 0.88, cloud));
    col = mix(col, magenta, baseBounce * 0.72);

    float alpha = clamp(density * 0.26 * uAmount, 0.0, 0.24);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const STRAND_VERT = /* glsl */ `
  precision highp float;

  attribute float aU;       // 0 at pool -> 1 at curling tip
  attribute vec4 aStrand;   // x: angle, y: radSeed, z: family, w: phase

  uniform float uTime;

  varying float vU;
  varying float vCap;
  varying float vEdge;
  varying float vPhase;
  varying float vDepth;

  ${PLUME_FIELD_GLSL}

  void main() {
    vec3 pos;
    float cap;
    float edge;
    evalPlumePoint(aU, aStrand.x, aStrand.y, aStrand.z, aStrand.w, uTime, pos, cap, edge);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vU = aU;
    vCap = cap;
    vEdge = edge;
    vPhase = aStrand.w;
    vDepth = smoothstep(5.5, 1.8, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const STRAND_FRAG = /* glsl */ `
  precision mediump float;

  uniform float uAmount;

  varying float vU;
  varying float vCap;
  varying float vEdge;
  varying float vPhase;
  varying float vDepth;

  void main() {
    // Smooth fade at the backlit pool root and delicate feathered vanish at curling tips
    float rootFade = smoothstep(0.0, 0.07, vU);
    float tipFade = 1.0 - smoothstep(0.76, 1.0, vU);
    // Subtle luminous pulse traveling up individual liquid strands
    float shimmer = 0.78 + 0.22 * sin(vU * 14.0 + vPhase * 12.0);

    vec3 poolRose = vec3(1.0, 0.28, 0.62);
    vec3 violetMid = vec3(0.56, 0.40, 0.72);
    vec3 pearlLilac = vec3(0.84, 0.76, 0.96);

    float bounce = exp(-vU * vU * 18.0);
    vec3 col = mix(violetMid, pearlLilac, smoothstep(0.35, 0.95, vEdge * 0.7 + vCap * 0.45));
    col = mix(col, poolRose, bounce * 0.85);
    col *= shimmer;

    // Fine translucent ink thread density (layered ribbons read silky, never neon sticks)
    float alpha = rootFade * tipFade * (0.14 + 0.14 * vEdge + 0.10 * vCap) * mix(0.62, 1.0, vDepth) * uAmount;
    alpha = clamp(alpha, 0.0, 0.36);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const MIST_VERT = /* glsl */ `
  precision highp float;

  attribute vec4 aMeta;  // x: angle, y: radSeed, z: family, w: phase
  attribute vec3 aExtra; // x: baseH, y: sizeMul, z: speed

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vH;
  varying float vCap;
  varying float vEdge;
  varying float vTint;
  varying float vLife;

  ${PLUME_FIELD_GLSL}

  void main() {
    // Continuous upward buoyant advection cycling seamlessly through the plume
    float h = fract(aExtra.x + uTime * aExtra.z);
    float life = smoothstep(0.0, 0.09, h) * (1.0 - smoothstep(0.80, 1.0, h));

    vec3 pos;
    float cap;
    float edge;
    evalPlumePoint(h, aMeta.x, aMeta.y, aMeta.z, aMeta.w, uTime, pos, cap, edge);

    // Extra billowing puffiness in the curling mushroom caps
    float puff = (0.015 + 0.045 * cap) * (aExtra.y - 0.5);
    pos.x += puff * cos(aMeta.w * 11.0 + uTime * 0.7);
    pos.z += puff * sin(aMeta.w * 11.0 + uTime * 0.7);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(0.8, -mv.z);
    float pt = (1.8 + aExtra.y * 5.2 + cap * 4.8) * uPixelRatio * (3.2 / dist);
    gl_PointSize = clamp(pt, 1.1 * uPixelRatio, 18.0 * uPixelRatio);

    vH = h;
    vCap = cap;
    vEdge = edge;
    vTint = fract(aMeta.w * 3.17);
    vLife = life;
    gl_Position = projectionMatrix * mv;
  }
`;

const MIST_FRAG = /* glsl */ `
  precision mediump float;

  uniform float uAmount;
  uniform float uDensityComp;

  varying float vH;
  varying float vCap;
  varying float vEdge;
  varying float vTint;
  varying float vLife;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float r2 = dot(uv, uv);
    if (r2 > 0.25) discard;

    float core = exp(-r2 * 18.0);
    float puff = exp(-r2 * 5.6);
    float shape = mix(core * 0.72 + puff * 0.42, puff * 0.78, vCap);

    vec3 deepPlum = vec3(0.32, 0.18, 0.46);
    vec3 softViolet = vec3(0.62, 0.48, 0.80);
    vec3 pearlMist = vec3(0.86, 0.79, 0.96);
    vec3 poolRose = vec3(1.0, 0.24, 0.56);

    float bounce = exp(-vH * vH * 15.0);
    vec3 col = mix(deepPlum, softViolet, smoothstep(0.18, 0.85, vEdge * 0.7 + vTint * 0.35));
    col = mix(col, pearlMist, vCap * 0.48 + smoothstep(0.68, 0.98, vTint) * 0.25);
    col = mix(col, poolRose, bounce * 0.82);

    float rawAlpha = shape * vLife * (0.048 + 0.055 * vCap + 0.035 * vEdge) * uDensityComp * uAmount;
    float alpha = rawAlpha / (1.0 + rawAlpha * 1.35);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createPigmentDiffusion() {
  const root = new Group();
  root.name = 'Matter / living violet pigment diffusion';
  root.visible = false;

  const disposables: { dispose: () => void }[] = [];

  // 1. Hot-magenta backlit pool
  const poolGeo = new PlaneGeometry(1.96, 1.96);
  const poolMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
    },
    vertexShader: POOL_VERT,
    fragmentShader: POOL_FRAG,
  });
  const poolMesh = new Mesh(poolGeo, poolMat);
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.y = -0.68;
  poolMesh.renderOrder = 12;
  root.add(poolMesh);
  disposables.push(poolGeo, poolMat);

  // 2. Subtle internal smoky violet volumetric mist body (crossed FBM planes)
  const bodyGeo = new PlaneGeometry(1.38, 1.56);
  const bodyUniformsA = {
    uTime: { value: 0 },
    uAmount: { value: 0 },
    uPlaneBias: { value: 0.0 },
  };
  const bodyMatA = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: DoubleSide,
    uniforms: bodyUniformsA,
    vertexShader: BODY_VERT,
    fragmentShader: BODY_FRAG,
  });
  const bodyA = new Mesh(bodyGeo, bodyMatA);
  bodyA.position.set(0, 0.08, 0);
  bodyA.renderOrder = 13;

  const bodyMatB = bodyMatA.clone();
  bodyMatB.uniforms = {
    uTime: { value: 0 },
    uAmount: { value: 0 },
    uPlaneBias: { value: 2.3 },
  };
  const bodyB = new Mesh(bodyGeo, bodyMatB);
  bodyB.position.set(0, 0.08, 0);
  bodyB.rotation.y = Math.PI * 0.42;
  bodyB.renderOrder = 13;
  root.add(bodyA, bodyB);
  disposables.push(bodyGeo, bodyMatA, bodyMatB);

  // 3. Continuous silky liquid filament ribbons (GPU-advected curves, zero sticks)
  const strandVerts = MAX_STRANDS * STRAND_SEGS * 2;
  const strandDummyPos = new Float32Array(strandVerts * 3);
  const strandU = new Float32Array(strandVerts);
  const strandData = new Float32Array(strandVerts * 4);

  for (let s = 0; s < MAX_STRANDS; s++) {
    const angle = fract(s * PHI + 0.09) * TAU;
    const radSeed = fract(s * 0.7548776662466927 + 0.17);
    const family = fract(s * 0.5698402909980532 + 0.31);
    const phase = fract(s * 0.276393202250021 + 0.47);
    for (let seg = 0; seg < STRAND_SEGS; seg++) {
      const u0 = seg / STRAND_SEGS;
      const u1 = (seg + 1) / STRAND_SEGS;
      const v0 = (s * STRAND_SEGS + seg) * 2;
      const v1 = v0 + 1;
      strandU[v0] = u0;
      strandU[v1] = u1;
      strandData[v0 * 4] = angle;
      strandData[v0 * 4 + 1] = radSeed;
      strandData[v0 * 4 + 2] = family;
      strandData[v0 * 4 + 3] = phase;
      strandData[v1 * 4] = angle;
      strandData[v1 * 4 + 1] = radSeed;
      strandData[v1 * 4 + 2] = family;
      strandData[v1 * 4 + 3] = phase;
    }
  }

  const strandGeo = new BufferGeometry();
  strandGeo.setAttribute('position', new BufferAttribute(strandDummyPos, 3));
  strandGeo.setAttribute('aU', new BufferAttribute(strandU, 1));
  strandGeo.setAttribute('aStrand', new BufferAttribute(strandData, 4));
  strandGeo.boundingSphere = new Sphere(new Vector3(0, 0.05, 0), 1.6);

  const strandMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
    },
    vertexShader: STRAND_VERT,
    fragmentShader: STRAND_FRAG,
  });
  const strands = new LineSegments(strandGeo, strandMat);
  strands.frustumCulled = false;
  strands.renderOrder = 14;
  root.add(strands);
  disposables.push(strandGeo, strandMat);

  // 4. Dense GPU-advected pigment mist & billowing vortex cap particles
  const mistPos = new Float32Array(MAX_MIST * 3);
  const mistMeta = new Float32Array(MAX_MIST * 4);
  const mistExtra = new Float32Array(MAX_MIST * 3);

  for (let i = 0; i < MAX_MIST; i++) {
    const angle = fract(i * PHI + 0.13) * TAU;
    const radSeed = fract(i * 0.7548776662466927 + 0.29);
    const family = fract(i * 0.5698402909980532 + 0.61);
    const phase = fract(i * 0.276393202250021 + 0.07);
    const baseH = fract(i * 0.38196601125 + 0.19);
    const sizeMul = 0.45 + Math.pow(fract(i * 0.67891), 1.3) * 1.15;
    const speed = 0.032 + fract(i * 0.41421356) * 0.048;

    mistMeta[i * 4] = angle;
    mistMeta[i * 4 + 1] = radSeed;
    mistMeta[i * 4 + 2] = family;
    mistMeta[i * 4 + 3] = phase;
    mistExtra[i * 3] = baseH;
    mistExtra[i * 3 + 1] = sizeMul;
    mistExtra[i * 3 + 2] = speed;
  }

  const mistGeo = new BufferGeometry();
  mistGeo.setAttribute('position', new BufferAttribute(mistPos, 3));
  mistGeo.setAttribute('aMeta', new BufferAttribute(mistMeta, 4));
  mistGeo.setAttribute('aExtra', new BufferAttribute(mistExtra, 3));
  mistGeo.boundingSphere = new Sphere(new Vector3(0, 0.05, 0), 1.6);

  const mistMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uPixelRatio: { value: 1 },
      uDensityComp: { value: 1 },
    },
    vertexShader: MIST_VERT,
    fragmentShader: MIST_FRAG,
  });
  const mist = new Points(mistGeo, mistMat);
  mist.frustumCulled = false;
  mist.renderOrder = 15;
  root.add(mist);
  disposables.push(mistGeo, mistMat);

  // 5. Detached delicate floating micro-droplets & flank curls
  const dropPos = new Float32Array(MAX_FLANK_DROPS * 3);
  const dropMeta = new Float32Array(MAX_FLANK_DROPS * 4);
  const dropExtra = new Float32Array(MAX_FLANK_DROPS * 3);

  for (let i = 0; i < MAX_FLANK_DROPS; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const angle = (side > 0 ? 0 : Math.PI) + (fract(i * PHI) - 0.5) * 1.45;
    const radSeed = 0.86 + fract(i * 0.7548776662466927) * 0.42;
    const family = i % 3 === 0 ? 0.65 : i % 3 === 1 ? 0.90 : 0.35;
    const phase = fract(i * 0.276393202250021 + 0.73);
    const baseH = 0.14 + fract(i * 0.38196601125) * 0.82;
    const sizeMul = 0.35 + fract(i * 0.67891) * 0.95;
    const speed = 0.022 + fract(i * 0.41421356) * 0.036;

    dropMeta[i * 4] = angle;
    dropMeta[i * 4 + 1] = radSeed;
    dropMeta[i * 4 + 2] = family;
    dropMeta[i * 4 + 3] = phase;
    dropExtra[i * 3] = baseH;
    dropExtra[i * 3 + 1] = sizeMul;
    dropExtra[i * 3 + 2] = speed;
  }

  const dropGeo = new BufferGeometry();
  dropGeo.setAttribute('position', new BufferAttribute(dropPos, 3));
  dropGeo.setAttribute('aMeta', new BufferAttribute(dropMeta, 4));
  dropGeo.setAttribute('aExtra', new BufferAttribute(dropExtra, 3));
  dropGeo.boundingSphere = new Sphere(new Vector3(0, 0.05, 0), 1.8);

  const dropMat = mistMat.clone();
  dropMat.uniforms = {
    uTime: { value: 0 },
    uAmount: { value: 0 },
    uPixelRatio: { value: 1 },
    uDensityComp: { value: 1.35 },
  };
  const flankDrops = new Points(dropGeo, dropMat);
  flankDrops.frustumCulled = false;
  flankDrops.renderOrder = 16;
  root.add(flankDrops);
  disposables.push(dropGeo, dropMat);

  let disposed = false;

  return {
    root,
    update(time: number, amount: number, quality: 0 | 1) {
      if (disposed) return;
      const amt = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
      root.visible = amt > 0.002;
      if (!root.visible) return;

      const t = Number.isFinite(time) ? time : 0;
      const hi = quality === 1;
      const dpr = Math.min(
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        hi ? 1.65 : 1.15,
      );

      strandGeo.setDrawRange(0, (hi ? MAX_STRANDS : MOBILE_STRANDS) * STRAND_SEGS * 2);
      mistGeo.setDrawRange(0, hi ? MAX_MIST : MOBILE_MIST);
      dropGeo.setDrawRange(0, hi ? MAX_FLANK_DROPS : MOBILE_FLANK_DROPS);

      poolMat.uniforms.uTime.value = t;
      poolMat.uniforms.uAmount.value = amt;

      bodyMatA.uniforms.uTime.value = t;
      bodyMatA.uniforms.uAmount.value = amt;
      bodyMatB.uniforms.uTime.value = t;
      bodyMatB.uniforms.uAmount.value = amt;

      strandMat.uniforms.uTime.value = t;
      strandMat.uniforms.uAmount.value = amt;

      mistMat.uniforms.uTime.value = t;
      mistMat.uniforms.uAmount.value = amt;
      mistMat.uniforms.uPixelRatio.value = dpr;
      mistMat.uniforms.uDensityComp.value = hi ? 1.0 : 1.48;

      dropMat.uniforms.uTime.value = t;
      dropMat.uniforms.uAmount.value = amt;
      dropMat.uniforms.uPixelRatio.value = dpr;
      dropMat.uniforms.uDensityComp.value = hi ? 1.35 : 1.75;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.visible = false;
      root.clear();
      for (const d of disposables) d.dispose();
      disposables.length = 0;
    },
  };
}
