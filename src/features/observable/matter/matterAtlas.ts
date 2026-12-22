import {
  ClampToEdgeWrapping,
  DataTexture,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Texture,
  UnsignedByteType,
  WebGL3DRenderTarget,
  type WebGLRenderer,
} from 'three';

export interface MatterAtlas {
  readonly volumeNoise3D: Texture;
  readonly curl3D: Texture;
  readonly thinFilmLUT: DataTexture;
  readonly noiseSize: number;
  readonly curlSize: number;
  readonly ready: boolean;
  rebake(renderer: WebGLRenderer, onProgress?: (progress: number, stage: string) => void): Promise<void>;
  dispose(): void;
}

export interface MatterAtlasOptions {
  compact?: boolean;
  slicesPerFrame?: number;
  onProgress?: (progress: number, stage: string) => void;
}

const BAKE_VERT = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const PERIODIC_NOISE_GLSL = /* glsl */ `
  vec3 hash33Periodic(vec3 p, float period) {
    vec3 q = mod(p, period);
    q = fract(q * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yxz + 33.33);
    return fract((q.xxy + q.yxx) * q.zyx);
  }

  float hash13Periodic(vec3 p, float period) {
    vec3 q = mod(p, period);
    q = fract(q * 0.1031);
    q += dot(q, q.zyx + 31.32);
    return fract((q.x + q.y) * q.z);
  }

  float gradNoisePeriodic(vec3 uvw, float period) {
    vec3 p = uvw * period;
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

    float n000 = dot(hash33Periodic(i + vec3(0.0, 0.0, 0.0), period) * 2.0 - 1.0, f - vec3(0.0, 0.0, 0.0));
    float n100 = dot(hash33Periodic(i + vec3(1.0, 0.0, 0.0), period) * 2.0 - 1.0, f - vec3(1.0, 0.0, 0.0));
    float n010 = dot(hash33Periodic(i + vec3(0.0, 1.0, 0.0), period) * 2.0 - 1.0, f - vec3(0.0, 1.0, 0.0));
    float n110 = dot(hash33Periodic(i + vec3(1.0, 1.0, 0.0), period) * 2.0 - 1.0, f - vec3(1.0, 1.0, 0.0));
    float n001 = dot(hash33Periodic(i + vec3(0.0, 0.0, 1.0), period) * 2.0 - 1.0, f - vec3(0.0, 0.0, 1.0));
    float n101 = dot(hash33Periodic(i + vec3(1.0, 0.0, 1.0), period) * 2.0 - 1.0, f - vec3(1.0, 0.0, 1.0));
    float n011 = dot(hash33Periodic(i + vec3(0.0, 1.0, 1.0), period) * 2.0 - 1.0, f - vec3(0.0, 1.0, 1.0));
    float n111 = dot(hash33Periodic(i + vec3(1.0, 1.0, 1.0), period) * 2.0 - 1.0, f - vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, u.x);
    float nx10 = mix(n010, n110, u.x);
    float nx01 = mix(n001, n101, u.x);
    float nx11 = mix(n011, n111, u.x);
    float nxy0 = mix(nx00, nx10, u.y);
    float nxy1 = mix(nx01, nx11, u.y);
    return clamp(mix(nxy0, nxy1, u.z) * 0.86 + 0.5, 0.0, 1.0);
  }

  float worleyPeriodic(vec3 uvw, float period) {
    vec3 p = uvw * period;
    vec3 cell = floor(p);
    vec3 frac = fract(p);
    float minD2 = 8.0;
    for (int z = -1; z <= 1; z++) {
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec3 off = vec3(float(x), float(y), float(z));
          vec3 jitter = hash33Periodic(cell + off, period);
          vec3 d = off + jitter - frac;
          minD2 = min(minD2, dot(d, d));
        }
      }
    }
    return clamp(1.0 - sqrt(minD2), 0.0, 1.0);
  }

  vec3 vectorPotentialPeriodic(vec3 uvw) {
    float p1 = gradNoisePeriodic(uvw + vec3(0.00, 0.13, 0.27), 2.0) * 0.54
             + gradNoisePeriodic(uvw + vec3(0.19, 0.07, 0.41), 4.0) * 0.30
             + gradNoisePeriodic(uvw + vec3(0.37, 0.53, 0.11), 8.0) * 0.16;
    float p2 = gradNoisePeriodic(uvw + vec3(0.41, 0.67, 0.19), 2.0) * 0.54
             + gradNoisePeriodic(uvw + vec3(0.23, 0.83, 0.59), 4.0) * 0.30
             + gradNoisePeriodic(uvw + vec3(0.71, 0.29, 0.31), 8.0) * 0.16;
    float p3 = gradNoisePeriodic(uvw + vec3(0.79, 0.31, 0.61), 2.0) * 0.54
             + gradNoisePeriodic(uvw + vec3(0.61, 0.47, 0.89), 4.0) * 0.30
             + gradNoisePeriodic(uvw + vec3(0.13, 0.91, 0.73), 8.0) * 0.16;
    return vec3(p1, p2, p3);
  }

  vec3 curlPeriodic(vec3 uvw, float eps) {
    vec3 px1 = vectorPotentialPeriodic(uvw + vec3(eps, 0.0, 0.0));
    vec3 px0 = vectorPotentialPeriodic(uvw - vec3(eps, 0.0, 0.0));
    vec3 py1 = vectorPotentialPeriodic(uvw + vec3(0.0, eps, 0.0));
    vec3 py0 = vectorPotentialPeriodic(uvw - vec3(0.0, eps, 0.0));
    vec3 pz1 = vectorPotentialPeriodic(uvw + vec3(0.0, 0.0, eps));
    vec3 pz0 = vectorPotentialPeriodic(uvw - vec3(0.0, 0.0, eps));
    float inv2e = 0.5 / eps;
    float dPz_dy = (py1.z - py0.z) * inv2e;
    float dPy_dz = (pz1.y - pz0.y) * inv2e;
    float dPx_dz = (pz1.x - pz0.x) * inv2e;
    float dPz_dx = (px1.z - px0.z) * inv2e;
    float dPy_dx = (px1.y - px0.y) * inv2e;
    float dPx_dy = (py1.x - py0.x) * inv2e;
    return vec3(dPz_dy - dPy_dz, dPx_dz - dPz_dx, dPy_dx - dPx_dy);
  }
`;

// R: 4-octave Perlin-Worley FBM (cumulus macro erosion)
// G: 3-octave high-freq inverted Worley-FBM (wispy ink tendrils & lace)
// B: 4-octave curl-warped ridged silk multifractal (photographic smoke/ink striations)
// A: 3-octave cellular/dendritic micro-detail (dark dust lanes & frost veins)
const VOLUME_NOISE_FRAG = /* glsl */ `
  precision highp float;
  in vec2 vUv;
  uniform float uSliceZ;
  out vec4 fragColor;

  ${PERIODIC_NOISE_GLSL}

  float remap(float v, float lo, float hi) {
    return clamp((v - lo) / max(1e-4, hi - lo), 0.0, 1.0);
  }

  void main() {
    vec3 uvw = vec3(vUv, uSliceZ);

    // R: Perlin-Worley FBM (Nubis-style macro cumulus/plume sculpting)
    float pFbm = gradNoisePeriodic(uvw, 4.0) * 0.52
               + gradNoisePeriodic(uvw, 8.0) * 0.27
               + gradNoisePeriodic(uvw, 16.0) * 0.14
               + gradNoisePeriodic(uvw, 32.0) * 0.07;
    float wBase = worleyPeriodic(uvw, 4.0) * 0.625
                + worleyPeriodic(uvw, 8.0) * 0.250
                + worleyPeriodic(uvw, 16.0) * 0.125;
    float perlinWorley = remap(pFbm, (1.0 - wBase) * 0.58, 1.0);

    // G: High-frequency inverted Worley wisps for crisp ink lace
    float wHigh = worleyPeriodic(uvw, 8.0) * 0.56
                + worleyPeriodic(uvw, 16.0) * 0.29
                + worleyPeriodic(uvw, 32.0) * 0.15;

    // B: Curl-warped ridged multifractal silk filaments
    vec3 cVel = curlPeriodic(uvw, 1.0 / 48.0);
    vec3 silkCoord = fract(uvw + cVel * 0.022);
    float r1 = 1.0 - abs(gradNoisePeriodic(silkCoord, 4.0) * 2.0 - 1.0);
    float r2 = 1.0 - abs(gradNoisePeriodic(silkCoord, 8.0) * 2.0 - 1.0);
    float r3 = 1.0 - abs(gradNoisePeriodic(silkCoord, 16.0) * 2.0 - 1.0);
    float r4 = 1.0 - abs(gradNoisePeriodic(silkCoord, 32.0) * 2.0 - 1.0);
    float silk = pow(clamp(r1 * 0.44 + r2 * 0.30 + r3 * 0.17 + r4 * 0.09, 0.0, 1.0), 2.15);

    // A: Fine cellular/dendritic micro-detail for dark dust lanes & frost
    float cell1 = worleyPeriodic(fract(uvw + vec3(0.31, 0.17, 0.53)), 12.0);
    float cell2 = worleyPeriodic(fract(uvw + vec3(0.11, 0.67, 0.23)), 24.0);
    float fine = hash13Periodic(floor(uvw * 48.0), 48.0);
    float micro = clamp(cell1 * 0.52 + cell2 * 0.34 + fine * 0.14, 0.0, 1.0);

    fragColor = vec4(perlinWorley, wHigh, silk, micro);
  }
`;

// RGB: Divergence-free 3D curl velocity packed to [0, 1]
// A: Normalized vorticity magnitude |curl(v)|
const CURL_LUT_FRAG = /* glsl */ `
  precision highp float;
  in vec2 vUv;
  uniform float uSliceZ;
  out vec4 fragColor;

  ${PERIODIC_NOISE_GLSL}

  void main() {
    vec3 uvw = vec3(vUv, uSliceZ);
    float eps = 1.0 / 64.0;
    vec3 v = curlPeriodic(uvw, eps);

    // Approximate vorticity magnitude via finite differences of velocity
    float dv = 1.0 / 32.0;
    vec3 vx = curlPeriodic(uvw + vec3(dv, 0.0, 0.0), eps) - curlPeriodic(uvw - vec3(dv, 0.0, 0.0), eps);
    vec3 vy = curlPeriodic(uvw + vec3(0.0, dv, 0.0), eps) - curlPeriodic(uvw - vec3(0.0, dv, 0.0), eps);
    vec3 vz = curlPeriodic(uvw + vec3(0.0, 0.0, dv), eps) - curlPeriodic(uvw - vec3(0.0, 0.0, dv), eps);
    vec3 omega = vec3(vy.z - vz.y, vz.x - vx.z, vx.y - vy.x) * (0.5 / dv);

    vec3 packedVel = clamp(v * 0.18 + 0.5, 0.0, 1.0);
    float vort = clamp(length(omega) * 0.032, 0.0, 1.0);
    fragColor = vec4(packedVel, vort);
  }
`;

// Analytic Wyman-Sloan-Shirley CIE-1931 2-degree color matching functions
function cieX(lambdaNm: number): number {
  const t1 = (lambdaNm - 442.0) * (lambdaNm < 442.0 ? 0.0624 : 0.0374);
  const t2 = (lambdaNm - 599.8) * (lambdaNm < 599.8 ? 0.0264 : 0.0323);
  const t3 = (lambdaNm - 501.1) * (lambdaNm < 501.1 ? 0.0490 : 0.0382);
  return 0.362 * Math.exp(-0.5 * t1 * t1) + 1.056 * Math.exp(-0.5 * t2 * t2) - 0.065 * Math.exp(-0.5 * t3 * t3);
}

function cieY(lambdaNm: number): number {
  const t1 = (lambdaNm - 568.8) * (lambdaNm < 568.8 ? 0.0213 : 0.0247);
  const t2 = (lambdaNm - 530.9) * (lambdaNm < 530.9 ? 0.0613 : 0.0322);
  return 0.821 * Math.exp(-0.5 * t1 * t1) + 0.286 * Math.exp(-0.5 * t2 * t2);
}

function cieZ(lambdaNm: number): number {
  const t1 = (lambdaNm - 437.0) * (lambdaNm < 437.0 ? 0.0845 : 0.0278);
  const t2 = (lambdaNm - 459.0) * (lambdaNm < 459.0 ? 0.0385 : 0.0725);
  return 1.217 * Math.exp(-0.5 * t1 * t1) + 0.681 * Math.exp(-0.5 * t2 * t2);
}

/**
 * Bakes a 256x64 physical multi-bounce Airy thin-film interference LUT in <2ms.
 * U = cos(theta_i) in [0, 1], V = film thickness in [100nm, 1400nm].
 * RGB = linear Rec.709 spectral reflectance tint, A = Fresnel envelope gain.
 */
function buildThinFilmLUT(): DataTexture {
  const width = 256;
  const height = 64;
  const data = new Uint8Array(width * height * 4);
  const n0 = 1.0;
  const nf = 1.35;
  const samples = 20;
  const lambdaMin = 380;
  const lambdaMax = 740;
  const dLambda = (lambdaMax - lambdaMin) / (samples - 1);

  const lambdas = new Float32Array(samples);
  const xBar = new Float32Array(samples);
  const yBar = new Float32Array(samples);
  const zBar = new Float32Array(samples);
  let ySum = 0;
  for (let s = 0; s < samples; s++) {
    const l = lambdaMin + s * dLambda;
    lambdas[s] = l;
    xBar[s] = cieX(l);
    yBar[s] = cieY(l);
    zBar[s] = cieZ(l);
    ySum += yBar[s];
  }
  const norm = 1 / Math.max(1e-5, ySum);

  for (let y = 0; y < height; y++) {
    const thicknessNm = 100 + (y / (height - 1)) * 1300;
    for (let x = 0; x < width; x++) {
      const cosI = x / (width - 1);
      const sinI2 = Math.max(0, 1 - cosI * cosI);
      const sinT2 = (n0 / nf) * (n0 / nf) * sinI2;
      const cosT = Math.sqrt(Math.max(0, 1 - sinT2));

      // Unpolarized Fresnel reflectance at air->film boundary
      const rs = (n0 * cosI - nf * cosT) / Math.max(1e-5, n0 * cosI + nf * cosT);
      const rp = (nf * cosI - n0 * cosT) / Math.max(1e-5, nf * cosI + n0 * cosT);
      const R1 = 0.5 * (rs * rs + rp * rp);
      const F = (4 * R1) / Math.max(1e-5, (1 - R1) * (1 - R1));

      let X = 0;
      let Y = 0;
      let Z = 0;
      const opd = 2 * nf * thicknessNm * cosT;
      for (let s = 0; s < samples; s++) {
        const delta = (2 * Math.PI * opd) / lambdas[s] + Math.PI;
        const sinHalf = Math.sin(0.5 * delta);
        // Multi-bounce Airy reflectance normalized to highlight chromatic fringes
        const airy = (F * sinHalf * sinHalf) / (1 + F * sinHalf * sinHalf);
        const weight = 0.18 + 0.82 * Math.min(1, airy / Math.max(0.08, 4 * R1));
        X += xBar[s] * weight;
        Y += yBar[s] * weight;
        Z += zBar[s] * weight;
      }

      X *= norm;
      Y *= norm;
      Z *= norm;

      // XYZ -> Linear Rec.709 (sRGB primaries)
      let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
      let g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
      let b = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
      const maxC = Math.max(1, r, g, b);
      r = Math.max(0, r / maxC);
      g = Math.max(0, g / maxC);
      b = Math.max(0, b / maxC);

      const fresnelGain = Math.min(1, Math.pow(1 - cosI, 2.2) * 0.85 + R1 * 2.5);
      const idx = (y * width + x) * 4;
      data[idx] = Math.round(r * 255);
      data[idx + 1] = Math.round(g * 255);
      data[idx + 2] = Math.round(b * 255);
      data[idx + 3] = Math.round(fresnelGain * 255);
    }
  }

  const tex = new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Precomputes seamless 3D volumetric micro-detail textures and spectral thin-film LUTs
 * incrementally across animation frames so the Kukino loader stays smooth at 60fps.
 */
export async function createMatterAtlas(
  renderer: WebGLRenderer,
  options: MatterAtlasOptions = {},
): Promise<MatterAtlas> {
  const compact = options.compact === true;
  const noiseSize = compact ? 64 : 128;
  const curlSize = compact ? 32 : 64;
  const slicesPerFrame = Math.max(4, options.slicesPerFrame ?? (compact ? 16 : 16));

  const noiseRT = new WebGL3DRenderTarget(noiseSize, noiseSize, noiseSize, {
    format: RGBAFormat,
    type: UnsignedByteType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
  noiseRT.texture.wrapS = RepeatWrapping;
  noiseRT.texture.wrapT = RepeatWrapping;
  noiseRT.texture.wrapR = RepeatWrapping;
  noiseRT.texture.generateMipmaps = true;

  const curlRT = new WebGL3DRenderTarget(curlSize, curlSize, curlSize, {
    format: RGBAFormat,
    type: UnsignedByteType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
  curlRT.texture.wrapS = RepeatWrapping;
  curlRT.texture.wrapT = RepeatWrapping;
  curlRT.texture.wrapR = RepeatWrapping;
  curlRT.texture.generateMipmaps = false;

  const thinFilmLUT = buildThinFilmLUT();

  const quadGeo = new PlaneGeometry(2, 2);
  const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const noiseMat = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { uSliceZ: { value: 0 } },
    vertexShader: BAKE_VERT,
    fragmentShader: VOLUME_NOISE_FRAG,
    depthTest: false,
    depthWrite: false,
  });

  const curlMat = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { uSliceZ: { value: 0 } },
    vertexShader: BAKE_VERT,
    fragmentShader: CURL_LUT_FRAG,
    depthTest: false,
    depthWrite: false,
  });

  const noiseScene = new Scene();
  noiseScene.add(new Mesh(quadGeo, noiseMat));

  const curlScene = new Scene();
  curlScene.add(new Mesh(quadGeo, curlMat));

  let ready = false;
  let disposed = false;

  async function bakeAll(
    targetRenderer: WebGLRenderer,
    onProgress?: (progress: number, stage: string) => void,
  ): Promise<void> {
    if (disposed) return;
    ready = false;

    const totalSlices = noiseSize + curlSize;
    let completed = 0;

    const prevTarget = targetRenderer.getRenderTarget();
    const prevAutoClear = targetRenderer.autoClear;
    const prevToneMapping = targetRenderer.toneMapping;

    const restore = () => {
      targetRenderer.setRenderTarget(prevTarget);
      targetRenderer.autoClear = prevAutoClear;
      targetRenderer.toneMapping = prevToneMapping;
    };

    try {
      // Pass 1: 3D Volume Noise + Silk Filaments
      for (let z = 0; z < noiseSize; z++) {
        if (disposed) return;
        targetRenderer.autoClear = false;
        targetRenderer.toneMapping = NoToneMapping;
        noiseMat.uniforms.uSliceZ.value = (z + 0.5) / noiseSize;
        targetRenderer.setRenderTarget(noiseRT, z);
        targetRenderer.render(noiseScene, quadCam);
        completed++;

        if ((z + 1) % slicesPerFrame === 0 || z === noiseSize - 1) {
          restore();
          onProgress?.(completed / totalSlices, 'volume-noise');
          await nextFrame();
        }
      }

      // Generate hardware 3D mipmaps for cone-marched self-shadowing
      const gl = targetRenderer.getContext();
      const texProps = targetRenderer.properties.get(noiseRT.texture) as { __webglTexture?: WebGLTexture };
      if (texProps.__webglTexture && 'TEXTURE_3D' in gl) {
        gl.bindTexture(gl.TEXTURE_3D, texProps.__webglTexture);
        gl.generateMipmap(gl.TEXTURE_3D);
        gl.bindTexture(gl.TEXTURE_3D, null);
      }

      // Pass 2: Divergence-free 3D Curl Velocity + Vorticity LUT
      for (let z = 0; z < curlSize; z++) {
        if (disposed) return;
        targetRenderer.autoClear = false;
        targetRenderer.toneMapping = NoToneMapping;
        curlMat.uniforms.uSliceZ.value = (z + 0.5) / curlSize;
        targetRenderer.setRenderTarget(curlRT, z);
        targetRenderer.render(curlScene, quadCam);
        completed++;

        if ((z + 1) % slicesPerFrame === 0 || z === curlSize - 1) {
          restore();
          onProgress?.(completed / totalSlices, 'curl-lut');
          await nextFrame();
        }
      }

      ready = true;
      onProgress?.(1, 'ready');
    } finally {
      restore();
    }
  }

  await bakeAll(renderer, options.onProgress);

  return {
    volumeNoise3D: noiseRT.texture,
    curl3D: curlRT.texture,
    thinFilmLUT,
    noiseSize,
    curlSize,
    get ready() {
      return ready;
    },
    rebake: bakeAll,
    dispose() {
      if (disposed) return;
      disposed = true;
      ready = false;
      noiseRT.dispose();
      curlRT.dispose();
      thinFilmLUT.dispose();
      quadGeo.dispose();
      noiseMat.dispose();
      curlMat.dispose();
    },
  };
}
