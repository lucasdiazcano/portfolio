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
  rebake(renderer: WebGLRenderer, onProgress?: (progress: number, stage: string) => void, signal?: AbortSignal): Promise<void>;
  dispose(): void;
}

export interface MatterAtlasOptions {
  compact?: boolean;
  signal?: AbortSignal;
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

  // A sum of transverse Fourier modes. k·v=0 by construction; integer
  // wavevectors make the cube tile exactly. Curl uses the analytic derivative
  // instead of repeated finite differences of an expensive noise potential.
  void spectralMode(vec3 p, vec3 k, vec3 axis, float phase, float amplitude, inout vec3 v, inout vec3 omega) {
    vec3 a=normalize(cross(k,axis))*amplitude;
    vec3 w=normalize(cross(k,a))*amplitude;
    float x=6.28318530718*dot(k,p)+phase;
    v+=a*sin(x)+w*cos(x);
    omega+=6.28318530718*(cross(k,a)*cos(x)-cross(k,w)*sin(x));
  }
  void spectralFlow(vec3 p, out vec3 v, out vec3 omega) {
    v=vec3(0);omega=vec3(0);
    spectralMode(p,vec3(2,1,2),vec3(0,1,0),.72,1.18,v,omega);
    spectralMode(p,vec3(-1,3,2),vec3(1,0,0),1.88,.88,v,omega);
    spectralMode(p,vec3(3,-2,1),vec3(0,1,0),3.19,.66,v,omega);
    spectralMode(p,vec3(4,1,-3),vec3(0,0,1),.33,.37,v,omega);
    spectralMode(p,vec3(-3,5,2),vec3(1,0,0),2.37,.23,v,omega);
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
    vec3 cVel,omega; spectralFlow(uvw,cVel,omega);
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
    vec3 v,omega;
    spectralFlow(uvw,v,omega);
    vec3 packedVel=clamp(.5+.145*v,0.,1.);
    float vort=clamp(length(omega)*.016,0.,1.);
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
  const slicesPerFrame = Math.max(1, Math.min(8, options.slicesPerFrame ?? (compact ? 4 : 3)));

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
  noiseRT.texture.generateMipmaps = false;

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
    signal?: AbortSignal,
  ): Promise<void> {
    if (disposed) return;
    ready = false;

    const totalSlices = noiseSize + curlSize;
    let completed = 0;

    function bakeSliceBatch(first:number,last:number,size:number,rt:WebGL3DRenderTarget,mat:ShaderMaterial,scene:Scene,mip:boolean){
      // Capture/restore on each synchronous batch, never across rAF. A live
      // portfolio frame can change its target and viewport between slices.
      const prevTarget=targetRenderer.getRenderTarget();
      const prevLayer=targetRenderer.getActiveCubeFace();
      const prevMip=targetRenderer.getActiveMipmapLevel();
      const prevAutoClear=targetRenderer.autoClear;
      const prevToneMapping=targetRenderer.toneMapping;
      try{
        targetRenderer.autoClear=false;
        targetRenderer.toneMapping=NoToneMapping;
        for(let z=first;z<last;z++){
          signal?.throwIfAborted();
          if(disposed)return;
          mat.uniforms.uSliceZ.value=(z+.5)/size;
          // Three regenerates mip levels after a render when this is true.
          // Only do that after the final layer, not after every 3D slice.
          rt.texture.generateMipmaps=mip&&z===size-1;
          targetRenderer.setRenderTarget(rt,z);
          targetRenderer.render(scene,quadCam);
          completed++;
        }
      }finally{
        targetRenderer.setRenderTarget(prevTarget,prevLayer,prevMip);
        targetRenderer.autoClear=prevAutoClear;
        targetRenderer.toneMapping=prevToneMapping;
      }
    }
    try {
      for(const [size,rt,mat,scene,stage,mip] of [
        [noiseSize,noiseRT,noiseMat,noiseScene,'volume-noise',true],
        [curlSize,curlRT,curlMat,curlScene,'curl-lut',false],
      ] as const){
        for(let z=0;z<size;z+=slicesPerFrame){
          signal?.throwIfAborted();
          if(disposed)return;
          if(targetRenderer.getContext().isContextLost())throw new Error('Matter atlas: WebGL context lost during bake');
          bakeSliceBatch(z,Math.min(size,z+slicesPerFrame),size,rt,mat,scene,mip);
          onProgress?.(completed/totalSlices,stage);
          await nextFrame();
        }
      }
      signal?.throwIfAborted();
      if(disposed)return;
      ready = true;
      onProgress?.(1, 'ready');
    } catch(error) {
      ready=false; throw error;
    }
  }

  const atlas:MatterAtlas = {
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
  try{
    await bakeAll(renderer, options.onProgress, options.signal);
    return atlas;
  }catch(error){
    atlas.dispose();
    throw error;
  }
}
