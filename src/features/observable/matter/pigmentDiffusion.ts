import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  Data3DTexture,
  GLSL3,
  Group,
  LinearFilter,
  LineSegments,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  RGBAFormat,
  ShaderMaterial,
  Sphere,
  UnsignedByteType,
  Vector3,
} from 'three';
import { createFluidSolver, type FluidSolver } from './fluidSolver';

const TAU = Math.PI * 2;
const PHI = 0.618033988749895;
const fract = (x: number) => x - Math.floor(x);

const MAX_STRANDS = 420;
const MOBILE_STRANDS = 180;
const FILAMENT_STEPS = 6;

const MAX_MIST = 6400;
const MOBILE_MIST = 2400;

interface VolumeResources {
  hi: boolean;
  n: number;
  solver: FluidSolver;
  fieldBytes: Uint8Array;
  velBytes: Uint8Array;
  fieldTex: Data3DTexture;
  velTex: Data3DTexture;
}

function createVolumeResources(hi: boolean): VolumeResources {
  const n = hi ? 18 : 12;
  const solver = createFluidSolver({
    n,
    pressureIterations: hi ? 14 : 8,
    vorticityEpsilon: hi ? 2.6 : 2.1,
  });

  const byteLength = n * n * n * 4;
  const fieldBytes = new Uint8Array(byteLength);
  const velBytes = new Uint8Array(byteLength);

  solver.packField(fieldBytes);
  solver.packVelocity(velBytes);

  const makeTex = (data: Uint8Array) => {
    const tex = new Data3DTexture(data, n, n, n);
    tex.format = RGBAFormat;
    tex.type = UnsignedByteType;
    tex.minFilter = LinearFilter;
    tex.magFilter = LinearFilter;
    tex.wrapS = ClampToEdgeWrapping;
    tex.wrapT = ClampToEdgeWrapping;
    tex.wrapR = ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    hi,
    n,
    solver,
    fieldBytes,
    velBytes,
    fieldTex: makeTex(fieldBytes),
    velTex: makeTex(velBytes),
  };
}

const GLSL_TONE_HELPERS = /* glsl */ `
  vec3 toDisplay(vec3 linearColor) {
    vec3 mapped = linearColor / (linearColor + vec3(0.88));
    mapped *= 1.12;
    return pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));
  }
`;

// Layer 1: Volumetric raymarched fluid body inside [-1, 1]^3
const VOLUME_VERT = /* glsl */ `
  precision highp float;

  out vec3 vObjPos;
  out vec3 vRayOrigin;

  void main() {
    vObjPos = position;
    vRayOrigin = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VOLUME_FRAG = /* glsl */ `
  precision highp float;
  precision highp sampler3D;

  uniform sampler3D uFieldTex;
  uniform float uAmount;
  uniform float uPhase;
  uniform float uTime;
  uniform int uSteps;

  in vec3 vObjPos;
  in vec3 vRayOrigin;

  out vec4 fragColor;

  ${GLSL_TONE_HELPERS}

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash3(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 q = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mix(hash3(q), hash3(q + vec3(1.0, 0.0, 0.0)), f.x);
    float b = mix(hash3(q + vec3(0.0, 1.0, 0.0)), hash3(q + vec3(1.0, 1.0, 0.0)), f.x);
    float c = mix(hash3(q + vec3(0.0, 0.0, 1.0)), hash3(q + vec3(1.0, 0.0, 1.0)), f.x);
    float d = mix(hash3(q + vec3(0.0, 1.0, 1.0)), hash3(q + vec3(1.0, 1.0, 1.0)), f.x);
    return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
  }

  float henyeyGreenstein(float cosTheta, float g) {
    float g2 = g * g;
    float denom = max(0.001, 1.0 + g2 - 2.0 * g * cosTheta);
    return (1.0 - g2) / (4.0 * 3.14159265 * denom * sqrt(denom));
  }

  float sampleConc(vec3 p) {
    return texture(uFieldTex, clamp(p * 0.5 + 0.5, 0.0, 1.0)).r;
  }

  void main() {
    vec3 rd = normalize(vObjPos - vRayOrigin);
    vec3 ro = vRayOrigin;

    vec3 safeRd = vec3(
      abs(rd.x) < 1e-6 ? (rd.x < 0.0 ? -1e-6 : 1e-6) : rd.x,
      abs(rd.y) < 1e-6 ? (rd.y < 0.0 ? -1e-6 : 1e-6) : rd.y,
      abs(rd.z) < 1e-6 ? (rd.z < 0.0 ? -1e-6 : 1e-6) : rd.z
    );
    vec3 invD = 1.0 / safeRd;
    vec3 t0 = (-vec3(1.0) - ro) * invD;
    vec3 t1 = (vec3(1.0) - ro) * invD;
    vec3 tMinV = min(t0, t1);
    vec3 tMaxV = max(t0, t1);
    float tNear = max(max(tMinV.x, tMinV.y), max(tMinV.z, 0.0));
    float tFar = min(min(tMaxV.x, tMaxV.y), tMaxV.z);
    if (tFar <= tNear) discard;

    int steps = max(uSteps, 1);
    float dt = (tFar - tNear) / float(steps);
    float jitter = hash12(gl_FragCoord.xy);
    float t = tNear + dt * jitter;

    float gPhase = clamp(uPhase, 0.0, 1.0);
    vec3 lightDir = normalize(vec3(0.28, 0.76, -0.52));
    vec3 rimDir = normalize(vec3(-0.65, 0.25, 0.72));
    float hgG = mix(0.44, 0.22, gPhase);
    float phase = henyeyGreenstein(dot(rd, lightDir), hgG);
    float scatterGain = mix(0.76, 1.85, clamp(phase * 2.1, 0.0, 1.0));
    float tick = uTime * 0.28;

    // Liquid palette: deep plum, lavender mid, pearlescent lilac, hot magenta, ice cyan
    vec3 deepPlum = vec3(0.068, 0.012, 0.147);
    vec3 lavenderMid = vec3(0.397, 0.275, 0.638);
    vec3 pearlLilac = vec3(0.807, 0.694, 0.956);
    vec3 hotMagenta = vec3(1.000, 0.027, 0.205);
    vec3 iceCyan = vec3(0.242, 0.708, 1.000);

    // Gaseous cloud palette (harmonizes with nebula.ts + home ink looks)
    vec3 cloudShadow = vec3(0.045, 0.058, 0.185);
    vec3 cloudViolet = vec3(0.295, 0.215, 0.625);
    vec3 cloudCyan = vec3(0.320, 0.785, 0.960);
    vec3 cloudWarm = vec3(0.980, 0.620, 0.440);
    vec3 cloudCream = vec3(0.945, 0.915, 0.985);

    vec3 accum = vec3(0.0);
    float transmittance = 1.0;

    for (int i = 0; i < 32; i++) {
      if (i >= steps) break;

      vec3 p = ro + rd * t;
      float radial = length(p);
      float edgeFade = 1.0 - smoothstep(mix(0.66, 0.72, gPhase), mix(0.95, 0.99, gPhase), radial);

      if (edgeFade > 0.001) {
        vec3 uvw = clamp(p * 0.5 + 0.5, 0.0, 1.0);
        vec4 field = texture(uFieldTex, uvw);
        float c = field.r;
        float w = field.g;
        float temp = field.b * 2.0 - 1.0;
        float spd = field.a;

        // Clausius-Clapeyron inspired differential phase:
        // hotter, higher-vorticity, and lower-density regions vaporize first.
        float localPhase = clamp(
          gPhase * 1.42 - 0.20 + temp * 0.26 + w * 0.16 - c * 0.24,
          0.0,
          1.0
        );
        float boiling = exp(-pow((localPhase - 0.5) / 0.24, 2.0));

        // 3D cloud erosion field with gentle domain warp (active in transition & gas phase)
        float cloudCoarse = 0.5;
        float cloudFine = 0.5;
        float cloudVein = 0.5;
        if (localPhase > 0.08) {
          vec3 q = p * 2.25;
          q.x += 0.34 * sin(2.7 * p.y - 2.1 * p.z + tick);
          q.y += 0.38 * sin(2.3 * p.x + 2.5 * p.z - tick * 0.85);
          q.z += 0.32 * sin(3.1 * p.x - 1.9 * p.y + tick * 0.72);
          cloudCoarse = noise3(q + vec3(tick * 0.45, -tick * 0.38, tick * 0.29));
          cloudFine = noise3(q * 2.35 + vec3(-tick * 0.55, tick * 0.41, 1.7));
          cloudVein = 1.0 - abs(2.0 * cloudFine - 1.0);
        }

        // Liquid density: tighter, cohesive surface; Gas density: expanded, billowy cloud
        float liquidDens = smoothstep(0.055, 0.58, c) * edgeFade;
        float gasErosion = smoothstep(0.20, 0.74, cloudCoarse + 0.26 * (cloudFine - 0.5));
        float gasFilaments = smoothstep(0.42, 0.78, cloudVein) * 0.45;
        float gasEnvelope = max(c * 1.32, (1.0 - smoothstep(0.18, 0.90, radial)) * 0.36);
        float gasDens = smoothstep(0.02, 0.64, gasEnvelope) * (0.48 * gasErosion + gasFilaments + 0.14) * edgeFade;
        float density = mix(liquidDens, gasDens, localPhase);

        if (density > 0.003) {
          // Single fast directional shadow tap toward the upper-rear key light
          vec3 sp = p + lightDir * mix(0.18, 0.26, localPhase);
          float sFade = 1.0 - smoothstep(0.68, 0.98, length(sp));
          float sDens = sampleConc(sp) * sFade;
          float lightTrans = exp(-sDens * mix(2.65, 1.55, localPhase));

          // Liquid base color
          vec3 liqCol = mix(deepPlum, lavenderMid, smoothstep(0.08, 0.56, c));
          liqCol = mix(liqCol, pearlLilac, smoothstep(0.50, 0.92, c) * 0.72 + lightTrans * 0.22);
          float hot = smoothstep(0.25, 0.85, temp);
          liqCol = mix(liqCol, hotMagenta, hot * 0.68);
          float shearRim = smoothstep(0.55, 0.92, w);
          liqCol = mix(liqCol, iceCyan, shearRim * 0.52);

          // Gaseous nebula color
          float gasMix = smoothstep(0.12, 0.78, cloudCoarse * 0.65 + lightTrans * 0.45);
          vec3 gasCol = mix(cloudShadow, cloudViolet, smoothstep(0.05, 0.58, gasEnvelope + cloudCoarse * 0.3));
          gasCol = mix(gasCol, cloudCyan, smoothstep(0.45, 0.88, cloudVein + w * 0.35) * 0.55);
          gasCol = mix(gasCol, cloudWarm, smoothstep(0.55, 0.95, lightTrans * (0.6 + 0.4 * max(0.0, temp))) * 0.48);
          gasCol = mix(gasCol, cloudCream, gasMix * smoothstep(0.35, 0.9, lightTrans) * 0.42);

          vec3 col = mix(liqCol, gasCol, localPhase);

          // Pearlescent vapor/boiling crest right on the liquid <-> gas phase front
          col += mix(pearlLilac, cloudCyan, 0.5) * boiling * (0.28 + 0.24 * cloudVein);

          // Liquid surface Fresnel + Blinn-Phong specular from 3D concentration gradient
          float specTerm = 0.0;
          float fresnelTerm = 0.0;
          if (localPhase < 0.78 && liquidDens > 0.04) {
            float eps = 0.055;
            vec3 grad = vec3(
              sampleConc(p + vec3(eps, 0.0, 0.0)) - sampleConc(p - vec3(eps, 0.0, 0.0)),
              sampleConc(p + vec3(0.0, eps, 0.0)) - sampleConc(p - vec3(0.0, eps, 0.0)),
              sampleConc(p + vec3(0.0, 0.0, eps)) - sampleConc(p - vec3(0.0, 0.0, eps))
            );
            float gLen = length(grad);
            if (gLen > 0.004) {
              vec3 n = -grad / gLen;
              vec3 v = -rd;
              vec3 h = normalize(lightDir + v);
              float ndv = clamp(dot(n, v), 0.0, 1.0);
              float fres = pow(1.0 - ndv, 3.0);
              float spec = pow(max(dot(n, h), 0.0), 26.0);
              float rimSpec = pow(max(dot(n, normalize(rimDir + v)), 0.0), 12.0);
              float liqWeight = (1.0 - smoothstep(0.18, 0.78, localPhase)) * smoothstep(0.04, 0.28, liquidDens);
              fresnelTerm = fres * liqWeight;
              specTerm = (spec * 1.15 + rimSpec * 0.42) * liqWeight;
            }
          }

          float extinction = mix(3.45, 1.95, localPhase);
          vec3 lit = col * (mix(0.38, 0.52, localPhase) + mix(0.95, 1.12, localPhase) * lightTrans * scatterGain + 0.28 * spd);
          lit += mix(pearlLilac, iceCyan, 0.35) * fresnelTerm * 0.65;
          lit += vec3(0.95, 0.90, 1.0) * specTerm * 0.85;

          float stepAlpha = 1.0 - exp(-density * extinction * dt);

          accum += transmittance * lit * stepAlpha;
          transmittance *= 1.0 - stepAlpha;
          if (transmittance < 0.015) break;
        }
      }

      t += dt;
    }

    float coverage = 1.0 - transmittance;
    float alpha = clamp(coverage * uAmount, 0.0, 0.96);
    if (alpha < 0.003) discard;

    vec3 linearCol = accum / max(coverage, 0.001);
    fragColor = vec4(toDisplay(linearCol), alpha);
  }
`;

// Layer 2: Floating camera-facing radial energy halo (replaces flat puddle)
const HALO_VERT = /* glsl */ `
  precision highp float;

  out vec2 vUv;

  void main() {
    vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mvCenter.xy += position.xy;
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

const HALO_FRAG = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uAmount;
  uniform float uPhase;

  in vec2 vUv;
  out vec4 fragColor;

  ${GLSL_TONE_HELPERS}

  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;

    float gPhase = clamp(uPhase, 0.0, 1.0);
    float pulse = 0.92 + 0.08 * sin(uTime * 0.85);
    float core = exp(-r * r * mix(5.6, 3.2, gPhase)) * pulse;
    float aura = exp(-r * r * mix(2.35, 1.45, gPhase)) * (1.0 - smoothstep(0.55, 0.99, r));

    vec3 plum = vec3(0.095, 0.024, 0.210);
    vec3 violet = vec3(0.420, 0.250, 0.720);
    vec3 magentaBreath = vec3(0.880, 0.060, 0.340);
    vec3 gasCyan = vec3(0.240, 0.680, 0.920);
    vec3 gasWarm = vec3(0.920, 0.560, 0.380);

    vec3 liqCol = plum * aura + violet * core * 0.75 + magentaBreath * pow(core, 2.2) * 0.42;
    vec3 gasCol = mix(plum, gasCyan, 0.48) * aura + mix(violet, gasWarm, 0.32) * core * 0.65;
    vec3 col = mix(liqCol, gasCol, gPhase);
    float alpha = clamp((aura * mix(0.12, 0.17, gPhase) + core * mix(0.13, 0.08, gPhase)) * uAmount, 0.0, 0.26);
    if (alpha < 0.002) discard;

    fragColor = vec4(toDisplay(col), alpha);
  }
`;

// Layer 3: Silky continuous filaments via GPU RK2 integration in uVelTex
const STRAND_VERT = /* glsl */ `
  precision highp float;
  precision highp sampler3D;

  in vec3 aSeed;    // initial anchor inside r < 0.55
  in float aStep;   // 0..FILAMENT_STEPS
  in float aPhase;  // per-strand phase

  uniform sampler3D uFieldTex;
  uniform sampler3D uVelTex;
  uniform float uTime;
  uniform float uUScale;

  out float vT;
  out float vDensity;
  out float vVort;
  out float vStrain;
  out float vEdge;
  out float vPhase;

  vec3 rotateY(vec3 v, float a) {
    float s = sin(a);
    float c = cos(a);
    return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
  }

  vec3 rotateX(vec3 v, float a) {
    float s = sin(a);
    float c = cos(a);
    return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z);
  }

  vec3 sampleVel(vec3 p) {
    vec3 uvw = clamp(p * 0.5 + 0.5, 0.0, 1.0);
    return (texture(uVelTex, uvw).rgb * 2.0 - 1.0) * uUScale;
  }

  void main() {
    float drift = uTime * 0.16 + aPhase * 6.2831853;
    vec3 p = rotateY(aSeed, uTime * 0.13 + sin(drift * 0.35) * 0.22);
    p = rotateX(p, 0.18 * sin(uTime * 0.11 + aPhase * 4.0));

    float stepLen = 0.078;
    int targetStep = int(aStep + 0.5);

    for (int i = 0; i < ${FILAMENT_STEPS}; i++) {
      if (i >= targetStep) break;
      vec3 k1 = sampleVel(p);
      float k1Len = length(k1);
      if (k1Len > 1.8) k1 *= 1.8 / k1Len;

      vec3 mid = p + k1 * (stepLen * 0.5);
      vec3 k2 = sampleVel(mid);
      float k2Len = length(k2);
      if (k2Len > 1.8) k2 *= 1.8 / k2Len;

      p += k2 * stepLen;
    }

    vec3 uvw = clamp(p * 0.5 + 0.5, 0.0, 1.0);
    vec4 field = texture(uFieldTex, uvw);
    vec4 velData = texture(uVelTex, uvw);

    vT = aStep / float(${FILAMENT_STEPS});
    vDensity = field.r;
    vVort = field.g;
    vStrain = velData.a;
    vEdge = 1.0 - smoothstep(0.68, 0.96, length(p));
    vPhase = aPhase;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const STRAND_FRAG = /* glsl */ `
  precision highp float;

  uniform float uAmount;
  uniform float uPhase;

  in float vT;
  in float vDensity;
  in float vVort;
  in float vStrain;
  in float vEdge;
  in float vPhase;

  out vec4 fragColor;

  ${GLSL_TONE_HELPERS}

  void main() {
    float gPhase = clamp(uPhase, 0.0, 1.0);
    float ends = smoothstep(0.0, 0.18, vT) * (1.0 - smoothstep(0.72, 1.0, vT));
    float energy = smoothstep(0.04, 0.65, vDensity) * 0.72 + vVort * 0.42 + vStrain * 0.36;
    float phaseFade = mix(1.0, 0.34, gPhase);
    float alpha = ends * vEdge * energy * (0.15 + 0.17 * vVort + 0.10 * vStrain) * phaseFade * uAmount;
    alpha = clamp(alpha, 0.0, 0.36);
    if (alpha < 0.003) discard;

    vec3 lavender = vec3(0.397, 0.275, 0.638);
    vec3 pearl = vec3(0.807, 0.694, 0.956);
    vec3 hotMagenta = vec3(1.000, 0.027, 0.205);
    vec3 iceCyan = vec3(0.242, 0.708, 1.000);
    vec3 gasWarm = vec3(0.980, 0.620, 0.440);

    vec3 col = mix(lavender, pearl, smoothstep(0.18, 0.85, vDensity * 0.65 + vStrain * 0.45));
    col = mix(col, hotMagenta, smoothstep(0.45, 0.90, vDensity * (0.5 + 0.5 * sin(vPhase * 12.56))) * 0.32 * (1.0 - gPhase));
    col = mix(col, iceCyan, smoothstep(0.50, 0.92, vVort) * mix(0.55, 0.75, gPhase));
    col = mix(col, gasWarm, gPhase * 0.24);

    fragColor = vec4(toDisplay(col), alpha);
  }
`;

// Layer 4: Mist & micro-droplets advected by uVelTex over cyclic life
const MIST_VERT = /* glsl */ `
  precision highp float;
  precision highp sampler3D;

  in vec3 aSeed;   // seed inside r < 0.65
  in vec3 aExtra;  // x: baseLife, y: sizeMul, z: speed

  uniform sampler3D uFieldTex;
  uniform sampler3D uVelTex;
  uniform float uTime;
  uniform float uPhase;
  uniform float uUScale;
  uniform float uPixelRatio;

  out float vLife;
  out float vDensity;
  out float vVort;
  out float vTemp;
  out float vEdge;

  vec3 sampleVel(vec3 p) {
    vec3 uvw = clamp(p * 0.5 + 0.5, 0.0, 1.0);
    return (texture(uVelTex, uvw).rgb * 2.0 - 1.0) * uUScale;
  }

  void main() {
    float gPhase = clamp(uPhase, 0.0, 1.0);
    float life = fract(aExtra.x + uTime * aExtra.z);
    float lifeEnv = smoothstep(0.0, 0.14, life) * (1.0 - smoothstep(0.76, 1.0, life));

    // Gentle swirl on spawn anchor so the cloud stays volumetric
    float ang = uTime * 0.08 + aExtra.x * 6.2831853;
    float cs = cos(ang);
    float sn = sin(ang);
    float radialExpand = mix(0.92, 1.48, gPhase);
    vec3 p = vec3(cs * aSeed.x + sn * aSeed.z, aSeed.y, -sn * aSeed.x + cs * aSeed.z) * radialExpand;

    // Lightweight 3-step midpoint advection along fluid velocity
    float dt = mix(0.075, 0.125, gPhase) * life;
    for (int i = 0; i < 3; i++) {
      vec3 k1 = sampleVel(p);
      vec3 mid = p + k1 * (dt * 0.5);
      vec3 k2 = sampleVel(mid);
      p += k2 * dt;
    }

    vec3 uvw = clamp(p * 0.5 + 0.5, 0.0, 1.0);
    vec4 field = texture(uFieldTex, uvw);

    // Curl puffing amplifies as liquid evaporates into turbulent vapor
    float vort = field.g;
    p += normalize(aSeed + vec3(1e-4)) * (vort * mix(0.04, 0.14, gPhase) * sin(life * 6.2831853));

    float edge = 1.0 - smoothstep(mix(0.68, 0.78, gPhase), mix(0.96, 1.24, gPhase), length(p));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(0.8, -mv.z);
    float pt = (mix(1.5, 3.8, gPhase) + aExtra.y * mix(4.0, 8.6, gPhase) + vort * mix(4.0, 6.2, gPhase)) * uPixelRatio * (3.1 / dist);
    gl_PointSize = clamp(pt, 1.1 * uPixelRatio, mix(14.0, 26.0, gPhase) * uPixelRatio);

    vLife = lifeEnv;
    vDensity = field.r;
    vVort = vort;
    vTemp = field.b * 2.0 - 1.0;
    vEdge = edge;

    gl_Position = projectionMatrix * mv;
  }
`;

const MIST_FRAG = /* glsl */ `
  precision highp float;

  uniform float uAmount;
  uniform float uPhase;
  uniform float uDensityComp;

  in float vLife;
  in float vDensity;
  in float vVort;
  in float vTemp;
  in float vEdge;

  out vec4 fragColor;

  ${GLSL_TONE_HELPERS}

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float r2 = dot(uv, uv);
    if (r2 > 0.25) discard;

    float gPhase = clamp(uPhase, 0.0, 1.0);
    float densityMask = smoothstep(mix(0.04, 0.01, gPhase), mix(0.45, 0.28, gPhase), vDensity);
    float shapeFalloff = exp(-r2 * mix(12.5, 7.2, gPhase));
    float rawAlpha =
      shapeFalloff * vLife * vEdge * (densityMask * 0.72 + vVort * 0.38 + gPhase * 0.20) *
      mix(0.082, 0.105, gPhase) * uDensityComp * uAmount;
    float alpha = rawAlpha / (1.0 + rawAlpha * 1.25);
    if (alpha < 0.002) discard;

    vec3 deepPlum = vec3(0.068, 0.012, 0.147);
    vec3 lavender = vec3(0.397, 0.275, 0.638);
    vec3 pearl = vec3(0.807, 0.694, 0.956);
    vec3 hotMagenta = vec3(1.000, 0.027, 0.205);
    vec3 iceCyan = vec3(0.242, 0.708, 1.000);
    vec3 gasWarm = vec3(0.980, 0.620, 0.440);

    vec3 col = mix(deepPlum, lavender, smoothstep(0.08, 0.65, vDensity));
    col = mix(col, pearl, vVort * 0.42 + smoothstep(0.55, 0.92, vDensity) * 0.25);
    col = mix(col, hotMagenta, smoothstep(0.25, 0.85, vTemp) * 0.55 * (1.0 - gPhase));
    col = mix(col, gasWarm, smoothstep(0.15, 0.85, vTemp) * 0.42 * gPhase);
    col = mix(col, iceCyan, smoothstep(0.55, 0.92, vVort) * mix(0.48, 0.68, gPhase));

    fragColor = vec4(toDisplay(col), alpha);
  }
`;

export function createPigmentDiffusion(): {
  root: Group;
  update: (time: number, amount: number, quality: 0 | 1, phase?: number) => void;
  dispose: () => void;
} {
  const root = new Group();
  root.name = 'Matter / living liquid-gas pigment fluid';
  root.visible = false;

  const disposables: { dispose: () => void }[] = [];

  // Layer 1: Volumetric raymarched fluid body (liquid <-> gas phase transition)
  const volumeGeo = new BoxGeometry(2, 2, 2);
  const volumeMat = new ShaderMaterial({
    glslVersion: GLSL3,
    side: BackSide,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    uniforms: {
      uFieldTex: { value: null },
      uAmount: { value: 0 },
      uPhase: { value: 0 },
      uTime: { value: 0 },
      uSteps: { value: 24 },
    },
    vertexShader: VOLUME_VERT,
    fragmentShader: VOLUME_FRAG,
  });
  const volumeMesh = new Mesh(volumeGeo, volumeMat);
  volumeMesh.renderOrder = 13;
  root.add(volumeMesh);
  disposables.push(volumeGeo, volumeMat);

  // Layer 2: Subtle camera-facing radial energy halo (no flat puddle)
  const haloGeo = new PlaneGeometry(2.35, 2.35);
  const haloMat = new ShaderMaterial({
    glslVersion: GLSL3,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uPhase: { value: 0 },
    },
    vertexShader: HALO_VERT,
    fragmentShader: HALO_FRAG,
  });
  const haloMesh = new Mesh(haloGeo, haloMat);
  haloMesh.frustumCulled = false;
  haloMesh.renderOrder = 12;
  root.add(haloMesh);
  disposables.push(haloGeo, haloMat);

  // Layer 3: Silky continuous filaments (GPU RK2 integration in uVelTex)
  const strandVerts = MAX_STRANDS * FILAMENT_STEPS * 2;
  const strandPos = new Float32Array(strandVerts * 3);
  const strandSeed = new Float32Array(strandVerts * 3);
  const strandStep = new Float32Array(strandVerts);
  const strandPhase = new Float32Array(strandVerts);

  for (let s = 0; s < MAX_STRANDS; s++) {
    const u = fract(s * 0.7548776662466927 + 0.13);
    const theta = fract(s * PHI + 0.07) * TAU;
    const cosPhi = 1 - 2 * fract(s * 0.5698402909980532 + 0.29);
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const r = Math.cbrt(u) * 0.54;
    const sx = r * sinPhi * Math.cos(theta);
    const sy = r * cosPhi;
    const sz = r * sinPhi * Math.sin(theta);
    const phase = fract(s * 0.276393202250021 + 0.41);

    for (let seg = 0; seg < FILAMENT_STEPS; seg++) {
      const v0 = (s * FILAMENT_STEPS + seg) * 2;
      const v1 = v0 + 1;
      strandSeed[v0 * 3] = sx;
      strandSeed[v0 * 3 + 1] = sy;
      strandSeed[v0 * 3 + 2] = sz;
      strandSeed[v1 * 3] = sx;
      strandSeed[v1 * 3 + 1] = sy;
      strandSeed[v1 * 3 + 2] = sz;
      strandStep[v0] = seg;
      strandStep[v1] = seg + 1;
      strandPhase[v0] = phase;
      strandPhase[v1] = phase;
    }
  }

  const strandGeo = new BufferGeometry();
  strandGeo.setAttribute('position', new BufferAttribute(strandPos, 3));
  strandGeo.setAttribute('aSeed', new BufferAttribute(strandSeed, 3));
  strandGeo.setAttribute('aStep', new BufferAttribute(strandStep, 1));
  strandGeo.setAttribute('aPhase', new BufferAttribute(strandPhase, 1));
  strandGeo.boundingSphere = new Sphere(new Vector3(0, 0, 0), 1.5);

  const strandMat = new ShaderMaterial({
    glslVersion: GLSL3,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uFieldTex: { value: null },
      uVelTex: { value: null },
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uPhase: { value: 0 },
      uUScale: { value: 1 },
    },
    vertexShader: STRAND_VERT,
    fragmentShader: STRAND_FRAG,
  });
  const strands = new LineSegments(strandGeo, strandMat);
  strands.frustumCulled = false;
  strands.renderOrder = 14;
  root.add(strands);
  disposables.push(strandGeo, strandMat);

  // Layer 4: Mist & micro-droplets advected by uVelTex
  const mistPos = new Float32Array(MAX_MIST * 3);
  const mistSeed = new Float32Array(MAX_MIST * 3);
  const mistExtra = new Float32Array(MAX_MIST * 3);

  for (let i = 0; i < MAX_MIST; i++) {
    const u = fract(i * 0.7548776662466927 + 0.37);
    const theta = fract(i * PHI + 0.19) * TAU;
    const cosPhi = 1 - 2 * fract(i * 0.5698402909980532 + 0.53);
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const r = Math.cbrt(u) * 0.64;

    mistSeed[i * 3] = r * sinPhi * Math.cos(theta);
    mistSeed[i * 3 + 1] = r * cosPhi;
    mistSeed[i * 3 + 2] = r * sinPhi * Math.sin(theta);

    mistExtra[i * 3] = fract(i * 0.38196601125 + 0.11);
    mistExtra[i * 3 + 1] = 0.4 + Math.pow(fract(i * 0.67891), 1.3) * 1.1;
    mistExtra[i * 3 + 2] = 0.12 + fract(i * 0.41421356) * 0.22;
  }

  const mistGeo = new BufferGeometry();
  mistGeo.setAttribute('position', new BufferAttribute(mistPos, 3));
  mistGeo.setAttribute('aSeed', new BufferAttribute(mistSeed, 3));
  mistGeo.setAttribute('aExtra', new BufferAttribute(mistExtra, 3));
  mistGeo.boundingSphere = new Sphere(new Vector3(0, 0, 0), 1.6);

  const mistMat = new ShaderMaterial({
    glslVersion: GLSL3,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uFieldTex: { value: null },
      uVelTex: { value: null },
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uPhase: { value: 0 },
      uUScale: { value: 1 },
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

  let volume: VolumeResources | null = null;
  let lastTime: number | null = null;
  let disposed = false;

  function ensureVolume(hi: boolean): VolumeResources {
    if (volume && volume.hi === hi) return volume;
    if (volume) {
      volume.fieldTex.dispose();
      volume.velTex.dispose();
    }
    volume = createVolumeResources(hi);
    volumeMat.uniforms.uFieldTex.value = volume.fieldTex;
    volumeMat.uniforms.uSteps.value = hi ? 24 : 12;

    strandMat.uniforms.uFieldTex.value = volume.fieldTex;
    strandMat.uniforms.uVelTex.value = volume.velTex;
    strandMat.uniforms.uUScale.value = volume.solver.uScale;

    mistMat.uniforms.uFieldTex.value = volume.fieldTex;
    mistMat.uniforms.uVelTex.value = volume.velTex;
    mistMat.uniforms.uUScale.value = volume.solver.uScale;

    return volume;
  }

  return {
    root,
    update(time: number, amount: number, quality: 0 | 1, phase = 0) {
      if (disposed) return;
      const amt = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
      root.visible = amt > 0.002;
      if (!root.visible) return;

      const t = Number.isFinite(time) ? time : 0;
      const ph = Number.isFinite(phase) ? Math.max(0, Math.min(1, phase)) : 0;
      const hi = quality >= 0.5;
      const vol = ensureVolume(hi);

      let dt = 1 / 60;
      if (lastTime !== null) {
        const delta = t - lastTime;
        if (delta > 0 && delta <= 0.25) dt = delta;
      }
      lastTime = t;

      vol.solver.step(dt);
      vol.solver.packField(vol.fieldBytes);
      vol.solver.packVelocity(vol.velBytes);
      vol.fieldTex.needsUpdate = true;
      vol.velTex.needsUpdate = true;

      const dpr = Math.min(
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        hi ? 1.65 : 1.15,
      );

      strandGeo.setDrawRange(0, (hi ? MAX_STRANDS : MOBILE_STRANDS) * FILAMENT_STEPS * 2);
      mistGeo.setDrawRange(0, hi ? MAX_MIST : MOBILE_MIST);

      volumeMat.uniforms.uAmount.value = amt;
      volumeMat.uniforms.uPhase.value = ph;
      volumeMat.uniforms.uTime.value = t;

      haloMat.uniforms.uTime.value = t;
      haloMat.uniforms.uAmount.value = amt;
      haloMat.uniforms.uPhase.value = ph;

      strandMat.uniforms.uTime.value = t;
      strandMat.uniforms.uAmount.value = amt;
      strandMat.uniforms.uPhase.value = ph;

      mistMat.uniforms.uTime.value = t;
      mistMat.uniforms.uAmount.value = amt;
      mistMat.uniforms.uPhase.value = ph;
      mistMat.uniforms.uPixelRatio.value = dpr;
      mistMat.uniforms.uDensityComp.value = hi ? 1.0 : 1.48;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.visible = false;
      root.clear();
      if (volume) {
        volume.fieldTex.dispose();
        volume.velTex.dispose();
        volume = null;
      }
      for (const d of disposables) d.dispose();
      disposables.length = 0;
    },
  };
}
