import { BackSide, BoxGeometry, Color, Mesh, ShaderMaterial } from 'three';

const vertexShader = `
varying vec3 vLocal, vEye;
void main() {
  vLocal = position;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

const fragmentShader = `
varying vec3 vLocal, vEye;
uniform float uTime, uAmount, uCharge;
uniform int uSteps, uDetail, uDebug;
uniform vec3 uDark, uViolet, uBlue, uCyan, uRust, uAmber, uCream;
const vec3 limit = vec3(1.37, 1.17, .87);
const vec3 sun = vec3(.515, .721, .464);
float hash3(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 q = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  float a = mix(hash3(q), hash3(q+vec3(1,0,0)), f.x);
  float b = mix(hash3(q+vec3(0,1,0)), hash3(q+vec3(1,1,0)), f.x);
  float c = mix(hash3(q+vec3(0,0,1)), hash3(q+vec3(1,0,1)), f.x);
  float d = mix(hash3(q+vec3(0,1,1)), hash3(q+vec3(1,1,1)), f.x);
  return mix(mix(a,b,f.y), mix(c,d,f.y), f.z);
}
// A discontinuous looking shell with a deeply scooped near wall and a thinner,
// staggered, far sheet. The cavity axis curves with depth instead of forming a torus.
vec4 profile(vec3 p, float t) {
  float cx = -.14 + .26*p.z + .066*sin(5.*p.y + t);
  float cy = .025 - .15*p.z + .07*sin(5.*p.x - t);
  vec2 xy = (p.xy - vec2(cx,cy)) * vec2(1.04,1.21);
  float r = length(xy);
  vec2 a = xy / max(.12,r);
  float lobes = .103*(a.x*a.x-a.y*a.y) +
                .078*(4.*a.x*a.x*a.x-3.*a.x) +
                .091*sin(11.*p.y+3.6*p.z+1.7*t) + .028*sin(26.*p.x-11.*p.z-t);
  float rim = r - (.49+lobes+.06*sin(5.*p.z-1.3*t));
  float flank = clamp(.54+.47*a.x+.40*a.y+.24*p.z,0.,1.);
  float sheetDepth = p.z - (.25*a.y - .19*a.x + .18*sin(4.*p.x-2.3*p.y+t));
  float shell = (1.-smoothstep(.04,.31,abs(rim))) *
                (1.-smoothstep(.08,.66,abs(sheetDepth))) *
                (.34+.66*smoothstep(.10,.80,.58+.46*a.x+.35*sin(5.*p.y+4.*p.z+t)));
  float opening = a.x+.42;
  shell *= 1.-.60*exp(-18.*opening*opening)*smoothstep(.12,.74,-a.y)*smoothstep(-.38,.14,p.z);
  float outer = smoothstep(.38,.65,r)*(1.-smoothstep(.67,1.26,r)) *
                (1.-smoothstep(.14,.84,abs(p.z+.27*p.y))) *
                (.42+.58*smoothstep(.08,.72,.57-.32*a.x+.29*sin(5.*p.x-3.*p.y-t)));
  vec3 edge = 1.-smoothstep(vec3(.72),vec3(.992),abs(p)/limit);
  return vec4(shell, outer, flank, edge.x*edge.y*edge.z);
}
void main() {
  if (uAmount <= .0001) discard;
  vec3 rd = normalize(vLocal-vEye), s = sign(rd);
  vec3 d = s*max(abs(rd),vec3(.0001)) + (1.-abs(s))*.0001;
  vec3 a = (-limit-vEye)/d, b = (limit-vEye)/d;
  vec3 near = min(a,b), far = max(a,b);
  float start = max(0.,max(max(near.x,near.y),near.z));
  float span = min(min(far.x,far.y),far.z)-start;
  if (span <= 0.) discard;
  float ds = span/float(uSteps), trans = 1., tick = uTime * .235;
  float meanDepth = 0., meanLight = 0.;
  // Both vectors point away from the scattering site (PBRT convention).
  const float g = .29;
  float anisotropy = (1.-g*g)/(4.*3.14159265 * pow(1.+g*g+2.*g*dot(-rd,sun),1.5));
  vec3 color = vec3(0.);
  for (int i=0;i<36;i++) {
    if (i >= uSteps || trans < .018) break;
    float along = (float(i)+.5)*ds;
    vec3 p = vEye + rd*(start+along);
    vec4 shape = profile(p,tick);
    if ((shape.x+shape.y)*shape.w < .004) continue;
    vec3 q = p;
    q.x += .12*sin(4.0*p.y-2.8*p.z+tick) + .08*sin(10.3*p.y+8.3*p.z-tick*.72);
    q.y += .17*sin(3.1*p.x+3.4*p.z-tick*.82);
    q.z += .15*sin(5.2*p.x-2.9*p.y+tick*.63);
    float coarse = noise3(q*vec3(5.3,5.7,6.1)+tick*vec3(.27,-.32,.21));
    float fine = noise3(q*vec3(13.1,17.2,15.8)+vec3(-.34*tick,.22*tick,1.7));
    float vein = 1.-abs(2.*fine-1.);
    float lace = fine;
    if (uDetail > 0) {
      float cells = noise3(q*vec3(23.7,28.5,27.9)+vec3(3.1,-.22*tick,.18*tick));
      lace = cells;
      vein *= .55+.45*cells;
    }
    float erosion = smoothstep(.32,.68,coarse+.24*(fine-.5)+.10*(lace-.5));
    float strings = smoothstep(.51,.71,vein)*smoothstep(.21,.57,coarse);
    float wall = shape.x * (.78*erosion+.28*strings);
    float halo = shape.y * smoothstep(.29,.71,.55*coarse+.32*fine+.13*lace) * (.62+.38*strings);
    float lane = shape.x * smoothstep(.57,.75,coarse) * smoothstep(.42,.65,1.-fine) *
                 smoothstep(.03,.46,-p.z);
    float sigma = (4.6*wall+3.15*halo+2.10*lane) * shape.w*uAmount;
    if (sigma < .001) continue;
    float tl = 1.;
    if (uDetail > 0) {
      // Single scattering shadow estimate: integrate a coarse density envelope
      // along the key direction. It deliberately does not march the fine noise.
      float tau = 0.;
      for (int j=0; j<3; j++) {
        float lj = float(j);
        vec4 lightShape = profile(p+sun*(.13+.155*lj),tick);
        tau += (.77*lightShape.x + .30*lightShape.y) * lightShape.w;
      }
      tl = exp(-tau * .74 * uAmount);
    } else {
      tl = exp(-.91*uAmount*(shape.x+.5*shape.y));
    }
    float warm = smoothstep(.39,.72,shape.z);
    vec3 cool = mix(mix(uViolet,uBlue,.18+.62*coarse),uCyan,smoothstep(.15,.60,wall));
    vec3 hot = mix(mix(uRust,uAmber,.35+.52*coarse),uCream,
                   smoothstep(.33,.76,wall)*smoothstep(.29,.87,tl)*(.35+.65*strings));
    float wallWeight = wall/(wall+halo+.008);
    vec3 albedo = mix(mix(uBlue,cool,wallWeight),hot,warm*wallWeight);
    albedo = mix(albedo,uDark,clamp(lane*.98,0.,.65));
    vec3 scattered = albedo * (.19 + (2.0 + anisotropy*3.0)*tl);
    float excited = strings * smoothstep(.20,.54,wall) * (.54+.47*uCharge);
    vec3 emittedByWall = mix(uCyan*.34,uAmber*1.05,warm)*excited;
    vec3 emittedByHalo = uBlue * halo * (.46 + .52 * lace);
    // Source function q/sigma: scatter plus emission proportional to local material.
    // Midpoint integration uses the exact homogeneous-segment attenuation.
    float aa = 1.-exp(-sigma*ds);
    float w = trans*aa;
    color += w*(scattered+emittedByWall+emittedByHalo);
    meanDepth += w*along/span;
    meanLight += w*tl;
    trans *= 1.-aa;
  }
  float opacity = 1.-trans;
  if (opacity < .002) discard;
  vec3 outputColor = color/max(opacity,.002);
  if (uDebug == 1) outputColor = vec3(opacity);
  if (uDebug == 2) outputColor = vec3(meanLight/opacity);
  if (uDebug == 3) outputColor = vec3(meanDepth/opacity);
  gl_FragColor = vec4(outputColor,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export type NebulaView = 'beauty' | 'density' | 'shadow' | 'depth';

export function createMatterNebula() {
  const geometry = new BoxGeometry(2.74, 2.34, 1.74);
  const uniforms = {
    uTime: { value: 0 }, uAmount: { value: 0 }, uCharge: { value: 0 },
    uSteps: { value: 18 }, uDetail: { value: 0 }, uDebug: { value: 0 },
    uDark: { value: new Color('#080d23') }, uViolet: { value: new Color('#4c21a0') },
    uBlue: { value: new Color('#0e57ec') }, uCyan: { value: new Color('#51e3ef') },
    uRust: { value: new Color('#963521') }, uAmber: { value: new Color('#f47c28') },
    uCream: { value: new Color('#ffe2ad') },
  };
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    side: BackSide, transparent: true, depthWrite: false, toneMapped: true,
  });
  const root = new Mesh(geometry, material);
  root.name = 'Matter / nebula hollow shell';
  root.renderOrder = 12;
  root.visible = false;
  let disposed = false;
  return {
    root,
    update(t: number, amount: number, charge: number, quality: 0 | 1) {
      if (disposed) return;
      uniforms.uTime.value = Number.isFinite(t) ? t : 0;
      uniforms.uAmount.value = Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
      uniforms.uCharge.value = Number.isFinite(charge) ? Math.min(1, Math.max(0, charge)) : 0;
      uniforms.uSteps.value = quality ? 36 : 18;
      uniforms.uDetail.value = quality ? 1 : 0;
      root.visible = uniforms.uAmount.value > .002;
    },
    setView(view: NebulaView) {
      uniforms.uDebug.value = { beauty: 0, density: 1, shadow: 2, depth: 3 }[view];
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.visible = false;
      geometry.dispose();
      material.dispose();
    },
  };
}
