import { DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, type Object3D } from 'three';

const vertex = /* glsl */ `
  uniform float uTime;
  varying vec2 vSheet;
  varying vec3 vView, vNormal;

  float fold(vec2 p) {
    float t = uTime;
    float hinge = p.x * .72 + p.y * .49;
    return .37 * sin(2.64 * hinge + .69 * sin(.53 * t))
      + .165 * sin(3.42 * p.y - 1.51 * p.x - .84 * t)
      + .078 * sin(6.7 * (p.y + .12 * p.x) + .84 * t)
      + .026 * sin(9.3 * p.x + 6.1 * p.y - 1.36 * t);
  }

  vec3 surface(vec2 p) {
    float curl = 1.04 * sin(2.35 * p.y + .52 + .28 * sin(uTime * .44));
    float x = .40 + (p.x - .40) * cos(curl * .72) + .11 * (p.y - .06) * sin(3.4 * p.x + .2);
    float z = .66 * (fold(p) - fold(vec2(.40, .06))) + .52 * (p.x - .40) * sin(curl);
    return vec3(x, p.y + .064 * sin(4. * p.x) * (p.y - .06), z);
  }

  void main() {
    vec2 p = position.xy;
    vSheet = p;
    vec3 local = surface(p);
    vec3 du = surface(p+vec2(.003,0.)) - local;
    vec3 dv = surface(p+vec2(0.,.003)) - local;
    vNormal = normalize(normalMatrix * cross(du,dv));
    vec4 mv = modelViewMatrix * vec4(local, 1.);
    vView = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform float uTime;
  uniform float uTear;
  uniform float uAmount;
  uniform float uQuality;
  varying vec2 vSheet;
  varying vec3 vView, vNormal;

  // Phase offsets approximate the colour families of thin-film interference.
  // This is an illustrative spectrum, not a calibrated optical simulation.
  vec3 spectrum(float phase) {
    vec3 s = .50 + .50 * cos(phase + vec3(0., 2.04, 3.25));
    return mix(s, vec3(.82, .88, 1.) * dot(s, vec3(.30, .46, .24)), .17);
  }

  void main() {
    vec2 p = vSheet;
    vec2 q = mat2(.976, .218, -.218, .976) * p;
    // Sculpt an irregular open cloth outline, not an iris or a closed bubble.
    q.x += .105 * sin(2.82 * q.y + .4);
    q.y += .170 * q.x + .098 * sin(q.x * 3.10 - .34);
    float sides = abs(q.x) / 1.17 + .23 * abs(q.y);
    float hem = abs(q.y + .033) / .81 + .25 * abs(q.x) + .038 * sin(q.x * 9.5);
    float corner = abs(q.x + .25 * q.y) * .57 + abs(q.y - .27 * q.x) * .70;
    float foldNotch = .065 * exp(-12. * dot(p - vec2(-.68,.67), p - vec2(-.68,.67)));
    float edgeD = 1. - max(max(sides, hem), corner) - foldNotch;
    float aa = max(fwidth(edgeD), .0012);
    if (edgeD < -aa || uAmount < .001) discard;

    vec2 tearXY = (p - vec2(.40, .06)) / vec2(1.11, .83);
    float tearD = 1.;
    float torn = 0.;
    if (uTear > 0.) {
      float theta = atan(tearXY.y, tearXY.x + .00001);
      float radius = .020 + 1.48 * smoothstep(0., 1., uTear);
      float jag = (.035 * sin(7. * theta + .8) + .020 * sin(13. * theta + 2.0)
                  + .010 * sin(23. * theta + uTime * 2.4)) * smoothstep(.04,.22,radius);
      tearD = length(tearXY) - radius - jag;
      torn = 1.;
    }
    float tearAA = max(fwidth(tearD), .0016);
    if (tearD < -tearAA) discard;
    float live = smoothstep(-aa, aa, edgeD) * smoothstep(-tearAA, tearAA, tearD);

    vec3 N = normalize(vNormal);
    vec3 V = normalize(-vView);
    if (dot(N, V) < 0.) N = -N;
    float facing = clamp(dot(N, V), 0., 1.);
    float glancing = pow(1. - facing, 2.);
    float sideFold = .50 + .50 * sin(8.25 * p.x - 4.10 * p.y
                         + .75 * sin(4. * p.y + uTime * .55));
    float fine = 0.;
    if (uQuality > .5) {
      fine = .52 * sin(13. * p.x + 8. * p.y + .65 * sin(7. * p.x - uTime))
           + .25 * sin(25. * p.y - 9. * p.x + .62 * uTime);
    }
    float phase = 8.9 * p.y + 3.15 * sin(3.57 * p.x + .61 * uTime)
                + 1.94 * sin(5.11 * p.y + 2.77 * p.x - .62 * uTime)
                + 2.8 * (1. - facing) + fine;
    vec3 chroma = spectrum(phase);

    float nearHem = exp(-18. * max(edgeD, 0.));
    float hairline = 1. - smoothstep(max(aa, .004), max(2.6 * aa, .009), edgeD);
    float retreat = torn * exp(-24. * max(tearD,0.));
    float crispRetreat = torn * (1. - smoothstep(max(tearAA,.003), max(2.8 * tearAA,.010), tearD));
    float shine = pow(clamp(dot(reflect(-V, N), normalize(vec3(-.23,.52,.82))), 0., 1.), 22.);
    float crease = pow(sideFold, 9.) * (.061 + glancing * .30) + shine * .15;
    float alpha = .035 + glancing * .44 + crease + nearHem * .24
                + hairline * .51 + retreat * .30 + crispRetreat * .60 + .18 * pow(sideFold,6.);
    vec3 cold = vec3(.20, .34, .59);
    vec3 silver = vec3(.83, .89, 1.);
    vec3 tint = mix(cold, chroma, clamp(.60 + .27 * nearHem + .50 * retreat + .51 * glancing, 0., .94));
    tint = mix(tint, silver, clamp(.39 * hairline + .52 * crispRetreat + .42 * shine, 0., .85));
    gl_FragColor = vec4(tint, clamp(alpha * live * uAmount, 0., .92));
    #include <colorspace_fragment>
  }
`;

export type MatterMembrane = {
  root: Object3D;
  update: (t: number, tear: number, amount: number, quality: 0 | 1) => void;
  dispose: () => void;
};

function amount01(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

export function createMatterMembrane(): MatterMembrane {
  const root = new Group();
  root.name = 'MatterMembrane';
  const geometry = new PlaneGeometry(2.6, 2.0, 40, 30);
  const uniforms = {
    uTime: { value: 0 },
    uTear: { value: 0 },
    uAmount: { value: 1 },
    uQuality: { value: 1 },
  };
  const material = new ShaderMaterial({
    name: 'Thin film interference with advancing rupture',
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
  const film = new Mesh(geometry, material);
  // Shader depth deformation is not known to Three's default thin-plane bounds.
  film.frustumCulled = false;
  root.add(film);

  return {
    root,
    update(t, tear, amount, quality) {
      uniforms.uTime.value = Number.isFinite(t) ? t % 1000 : 0;
      uniforms.uTear.value = amount01(tear);
      uniforms.uAmount.value = amount01(amount);
      uniforms.uQuality.value = quality === 1 ? 1 : 0;
      film.visible = uniforms.uAmount.value > .001;
    },
    dispose() {
      root.remove(film);
      geometry.dispose();
      material.dispose();
    },
  };
}
