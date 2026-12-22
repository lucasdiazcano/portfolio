import {
  BufferAttribute,
  BufferGeometry,
  GLSL3,
  NormalBlending,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import type { MatterAtlas } from './matterAtlas';
import type { MatterChromophore } from './optics/materials/chromophore';

const DESKTOP_GRAINS = 65_536;
const COMPACT_GRAINS = 24_576;
const TAU = Math.PI * 2;

// A fixed point set, uploaded once. All displacement, lighting and life
// happen in the shader; the CPU updates only scalar uniforms.
const VERTEX = /* glsl */ `
  uniform highp sampler3D uCurl3D;
  uniform highp sampler3D uVolumeNoise3D;
  uniform float uSeconds, uLayerAlpha, uPixelRatio, uPaletteMix;
  uniform vec4 uFlow;
  uniform vec2 uLightShift;
  uniform vec3 uGrainHotA, uGrainColdA, uGrainHotB, uGrainColdB;
  in vec4 aAttr;
  out vec3 vGrainColor;
  out float vGrainAlpha;

  vec4 grainCurl(vec3 p) {
    return texture(uCurl3D, p*.28 + uFlow.xyz*.055 + vec3(.37,.11,.82));
  }

  void main() {
    // Speed has an integer number of revolutions per 1024 seconds so CPU
    // clock reduction does not visibly restart the particle set.
    float speed=(104. + floor(aAttr.x*213.))/1024.;
    float age=fract(uSeconds*speed+aAttr.y);
    float gust=sin(3.14159265*age);
    float life=gust*gust;
    float trail=aAttr.z;
    if(aAttr.w<=.42 || uLayerAlpha*life*(.24+.54*trail)<.009) {
      vGrainAlpha=0.;
      vGrainColor=vec3(0.);
      gl_Position=vec4(2.,2.,2.,1.);
      gl_PointSize=1.;
      return;
    }
    vec3 p=position;
    p.x += .31*(age-.42);
    p.y += (.32+.29*trail)*(age-.19);
    float h=(.35+.65*age)*(.58+.40*aAttr.x);
    vec4 k0=grainCurl(p);
    vec3 v0=k0.rgb*2.-1.;
    vec3 pMid=p+.5*h*v0;
    vec4 k1=grainCurl(pMid);
    vec3 v1=k1.rgb*2.-1.;
    vec4 micro=grainCurl(pMid*1.86+vec3(.71,.19,-.34));
    vec3 q=p+h*v1+.15*gust*(micro.rgb*2.-1.);
    vec4 field=textureLod(uVolumeNoise3D,q*.46+vec3(.37,.1,.82),.45);
    vec3 key=normalize(vec3(-.48+.21*uLightShift.x,.68+.16*uLightShift.y,-.53));
    float shadow=textureLod(uVolumeNoise3D,(q+key*.21)*.46+vec3(.37,.1,.82),1.35).a;
    float flow=smoothstep(.53,.91,field.b + .17*k1.a);
    float lit=.22+.78*exp(-1.55*shadow)*smoothstep(-1.25,1.25,dot(q,key)+.35);
    bool hot=field.r+aAttr.w*.35>.60;
    vec3 c=mix(hot ? uGrainHotA : uGrainColdA, hot ? uGrainHotB : uGrainColdB, uPaletteMix);
    c*=.37+.95*lit;
    vGrainColor=mix(c,c+vec3(.23,.28,.36),smoothstep(.91,.997,aAttr.w)*.62);
    // Thin curled stream bands, with a rare brighter spray. This avoids a
    // flat fog of uniformly lit points layered over the volume.
    float envelope=1.-smoothstep(.76,1.05,length(q/vec3(2.0,1.32,1.21)));
    float filament=.13+.87*smoothstep(.61,.92,field.b + .15*k0.a);
    // Bright points belong to the stream ridges, not to the whole cloud shell.
    float sparse=smoothstep(.42,.87,aAttr.w)*smoothstep(.24,.66,field.g + .21*micro.a);
    vGrainAlpha=uLayerAlpha*life*flow*filament*sparse*envelope*(.24+.54*trail)*(.45+.55*lit);
    if(vGrainAlpha<.009) {
      gl_Position=vec4(2.,2.,2.,1.);
      gl_PointSize=1.;
      return;
    }
    vec4 v=modelViewMatrix*vec4(q,1.);
    gl_Position=projectionMatrix*v;
    float depth=clamp(5.2/max(1.,-v.z),.52,1.35);
    gl_PointSize=clamp((.75+2.5*pow(aAttr.w,4.7))*depth*clamp(uPixelRatio,.66,1.15),1.,3.5);
  }
`;

const FRAGMENT = /* glsl */ `
  in vec3 vGrainColor;
  in float vGrainAlpha;
  out vec4 grainOutput;
  #define gl_FragColor grainOutput
  void main() {
    float r=length(gl_PointCoord-.5);
    if(r>=.5) discard;
    float edge=1.-smoothstep(.22,.5,r);
    gl_FragColor=vec4(vGrainColor, vGrainAlpha*edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function geometryForGrains() {
  let seed = 0x6c82bb73;
  const rnd = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4_294_967_296;
  };
  const positions = new Float32Array(DESKTOP_GRAINS * 3);
  const attributes = new Float32Array(DESKTOP_GRAINS * 4);
  for (let i = 0; i < DESKTOP_GRAINS; i++) {
    // Interleaved populations, so reducing drawRange preserves the mix:
    // two broader dust plumes plus an off-axis thin curl.
    const a = rnd() * TAU;
    const radius = Math.sqrt(rnd());
    const t = rnd() * 2 - 1;
    const stream = i % 5;
    const narrow = stream === 0;
    const offset = stream < 3 ? -.31 : .41;
    positions[i * 3] = 1.33 * t + .23 * Math.cos(a) * radius;
    positions[i * 3 + 1] = offset + .33 * Math.sin(2.3 * t + stream * .51)
      + (narrow ? .12 : .37) * radius * Math.cos(a);
    positions[i * 3 + 2] = .26 * Math.cos(2.7 * t + stream * .55)
      + (narrow ? .16 : .59) * radius * Math.sin(a);
    const j = i * 4;
    attributes[j] = rnd();
    attributes[j + 1] = rnd();
    attributes[j + 2] = rnd();
    attributes[j + 3] = rnd();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aAttr', new BufferAttribute(attributes, 4));
  geometry.boundingSphere = null;
  return geometry;
}

export function createMatterGrains(atlas: MatterAtlas) {
  const geometry = geometryForGrains();
  const lightShift = new Vector2();
  const flow = new Vector4();
  const uniforms = {
    uCurl3D: {value: atlas.curl3D},
    uVolumeNoise3D: {value: atlas.volumeNoise3D},
    uSeconds: {value: 0},
    uFlow: {value: flow},
    uLightShift: {value: lightShift},
    uPixelRatio: {value: 1},
    uLayerAlpha: {value: 0},
    uGrainHotA: {value: new Vector3(.97, .13, .17)},
    uGrainColdA: {value: new Vector3(.025, .57, .92)},
    uGrainHotB: {value: new Vector3(.97, .13, .17)},
    uGrainColdB: {value: new Vector3(.025, .57, .92)},
    uPaletteMix: {value: 0},
  };
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
  });
  const root = new Points(geometry, material);
  root.name = 'Matter atlas dust';
  root.visible = false;
  root.frustumCulled = false;
  // A bounded dust accent over the shared volume. Surface-only states do
  // not submit the Points draw at all.
  root.renderOrder = 1;
  let disposed = false;
  return {
    root,
    update(
      seconds: number,
      states: readonly [number, number, number, number],
      current: MatterChromophore,
      compact: boolean,
      lightX = 0,
      lightY = 0,
      pixelRatio = 1,
      next: MatterChromophore = current,
      paletteMix = 0,
    ) {
      if (disposed) return;
      const cloud = Math.max(0, Math.min(1, states[0]));
      const sublimation = Math.max(0, Math.min(1, states[3]));
      // Grains represent the escaping front, not glitter over a pure cloud.
      root.visible = atlas.ready && cloud > .003 && sublimation > .003;
      if (!root.visible) return;
      const t = Number.isFinite(seconds) ? Math.max(0,seconds) : 0;
      geometry.setDrawRange(0, compact ? COMPACT_GRAINS : DESKTOP_GRAINS);
      uniforms.uCurl3D.value = atlas.curl3D;
      uniforms.uVolumeNoise3D.value = atlas.volumeNoise3D;
      uniforms.uSeconds.value = t % 1024;
      uniforms.uPixelRatio.value = pixelRatio;
      uniforms.uLayerAlpha.value = Math.min(.66, cloud * .54 * sublimation);
      uniforms.uGrainHotA.value.fromArray(current.grainHot);
      uniforms.uGrainColdA.value.fromArray(current.grainCold);
      uniforms.uGrainHotB.value.fromArray(next.grainHot);
      uniforms.uGrainColdB.value.fromArray(next.grainCold);
      uniforms.uPaletteMix.value = paletteMix;
      lightShift.set(lightX, lightY);
      flow.set(Math.sin(t*.31), Math.sin(t*.21), Math.cos(t*.27), Math.sin(t*.17));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.visible = false;
      root.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
