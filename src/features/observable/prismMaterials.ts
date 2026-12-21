import { Color, ShaderMaterial, Vector4 } from 'three';

export const PRISM_MATERIAL_NAMES = [
  'Glacier crystal', 'Brushed titanium', 'Black obsidian', 'Opal nacre',
  'Copper patina', 'Porcelain glaze', 'Carbon weave', 'Amber resin',
  'Heat-anodized steel', 'Azure enamel', 'Rose quartz', 'Dragon-scale alloy',
  'Sandstone laminate', 'Liquid mercury', 'Moss jade', 'Silver halide',
  'Fluorite banding', 'Volcanic basalt', 'Solar gold leaf', 'Phosphor glass',
] as const;

// Pattern is discrete; evaluate each endpoint with its own pattern and blend its
// response, rather than interpolating a numeric pattern id. Everything else is
// surface data in linear working color space. No maps, transmission pass or FBO.
type Preset = readonly [
  base: string, accent: string, rim: string, roughness: number, metalness: number,
  optical: number, coat: number, patternOpacity: number, frequency: number,
  relief: number, emission: number,
];

const PRESETS: readonly Preset[] = [
  ['#2a7cb5', '#c1f7ff', '#a6ddff', .17, .12, .83, .61, .87, 8, .18, .04],
  ['#838f9e', '#d9e6ec', '#f0f5ff', .37, .91, .00, .20, .56, 51, .58, .00],
  ['#120f23', '#453449', '#b26bbb', .10, .43, .06, .88, .33, 13, .12, .00],
  ['#bfc4ad', '#95d7da', '#ffecd0', .45, .15, .28, .44, .92, 11, .15, .03],
  ['#c06b38', '#307a70', '#f4b17e', .51, .66, .00, .11, .94, 5, .77, .00],
  ['#c5d3d1', '#375b99', '#ecfff6', .28, .02, .00, .81, .92, 7, .02, .00],
  ['#1c2933', '#586572', '#94bfd7', .39, .56, .00, .42, .78, 26, .63, .00],
  ['#9e320b', '#ffb341', '#ffdb80', .30, .02, .68, .45, .94, 4, .22, .05],
  ['#323f87', '#be6c76', '#88adff', .22, .79, .14, .59, 1.0, 6, .31, .06],
  ['#1548aa', '#3488fc', '#afecff', .20, .17, .00, .94, .88, 17, .35, .00],
  ['#943663', '#ffc1d5', '#ffdcef', .40, .00, .57, .20, .93, 12, .20, .02],
  ['#572761', '#bd577c', '#f6b49a', .27, .78, .00, .53, .97, 9, .81, .00],
  ['#776f59', '#ddd1a8', '#fff1ce', .70, .05, .00, .07, 1.0, 22, .63, .00],
  ['#bcced7', '#eaf6ff', '#f5fdff', .07, .98, .22, .66, .85, 8, .22, .00],
  ['#114f49', '#92c597', '#dbffb9', .43, .00, .45, .24, .94, 5, .40, .02],
  ['#405668', '#dceaf0', '#b1e1f1', .56, .58, .00, .20, 1.0, 35, .57, .00],
  ['#2b5375', '#a250c2', '#c6aaff', .26, .06, .58, .46, .98, 11, .21, .07],
  ['#14252b', '#327085', '#a0d5de', .81, .09, .00, .06, .91, 10, .98, .00],
  ['#946525', '#f6d980', '#fff5c5', .25, .91, .00, .48, .94, 16, .59, .00],
  ['#09405d', '#3acdfc', '#b4f7ff', .14, .13, .72, .49, .98, 12, .17, .39],
];

const VERTEX = `
  varying vec3 vLocal;
  varying vec3 vNormalView;
  varying vec3 vView;

  void main() {
    vec4 v = modelViewMatrix * vec4(position, 1.0);
    vLocal = position;
    vNormalView = normalMatrix * normal;
    vView = -v.xyz;
    gl_Position = projectionMatrix * v;
  }
`;

const FRAGMENT = `
  precision highp float;
  varying vec3 vLocal;
  varying vec3 vNormalView;
  varying vec3 vView;
  uniform float uMix, uTime, uActivity;
  uniform vec4 uSurface[2];
  uniform vec4 uDetail[2];
  uniform vec3 uBase[2];
  uniform vec3 uAccent[2];
  uniform vec3 uRim[2];
  uniform vec2 uIds;

  float hashCell(vec3 p) {
    vec3 f = fract(p * 0.1031);
    f += dot(f, f.yzx + 33.33);
    return fract((f.x + f.y) * f.z);
  }
  float bands(float x) { return .5 + .5 * sin(x); }
  float middle(float x) { return 1.0 - abs(2.0*x - 1.0); }
  vec3 spectra(float w) {
    return .63 + .37 * cos(6.28318 * (w + vec3(.00,.31,.65)));
  }
  float noise3(vec3 p) {
    vec3 k = floor(p);
    vec3 f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hashCell(k),hashCell(k+vec3(1,0,0)),f.x),
                   mix(hashCell(k+vec3(0,1,0)),hashCell(k+vec3(1,1,0)),f.x),f.y),
               mix(mix(hashCell(k+vec3(0,0,1)),hashCell(k+vec3(1,0,1)),f.x),
                   mix(hashCell(k+vec3(0,1,1)),hashCell(k+vec3(1,1,1)),f.x),f.y),f.z);
  }
  // Frequency moderates pattern density, not screen-space grain. Antialias
  // procedural cores independently of material or mesh resolution.
  float atLine(float d, float halfWidth) {
    float aa = max(.006, min(.1, .64 * fwidth(d)));
    return 1.0 - smoothstep(halfWidth-aa,halfWidth+aa,d);
  }
  float contour(float phase, float width) {
    return atLine(abs(fract(phase)-.5),width);
  }

  vec3 shade(float id, vec4 surf, vec4 det, vec3 C0, vec3 C1, vec3 C2,
             vec3 p, vec3 N, vec3 V) {
    float nv = max(0.0,dot(N,V));
    float fresnel = pow(1.0-nv,2.6);
    float n = 0.0;
    float flake = 0.0;
    vec3 spectral = vec3(1.0);
    float phase = det.y;
    float r = length(p.xz);
    float g = p.x*.72+p.z*.46+p.y*.2;

    if (id < .5) { // icy internal caustics
      n = .65*pow(bands(phase*(g+.30*p.y*p.y)),7.0)
        + .35*pow(bands(phase*(p.z-.36*p.y)+1.3),6.0);
      spectral = spectra(nv*.65+p.y*.17);
    } else if (id < 1.5) { // anisotropic brushed strokes
      n = .2*bands(p.x*phase) + .8*bands((p.y+.045*p.z)*phase);
      flake = .75*pow(n,5.0);
    } else if (id < 2.5) { // conchoidal fracture curves
      n = pow(bands(phase*length(vec2(p.y+.39,g-.11))),12.0);
      flake = n*fresnel;
    } else if (id < 3.5) { // mother-of-pearl growth arcs
      n = .35+.65*bands(phase*(p.y+.24*p.x*p.x)+1.3*sin(4.0*g));
      spectral = spectra(n*.53+nv*.35+p.z*.28);
    } else if (id < 4.5) { // spots in copper patina
      n = smoothstep(.23,.68,noise3(p*phase));
      flake = pow(1.0-n,2.5);
    } else if (id < 5.5) { // porcelain cobalt inlay
      n = max(contour(p.y*.75,.06),.85*contour(1.4*p.y+.48*p.x*p.z,.09));
      n *= .70+.30*bands(g*phase);
    } else if (id < 6.5) { // over-under weave
      vec2 uv = vec2(g,p.y-.12*p.z)*phase*.45;
      vec2 f = fract(uv);
      float parity = mod(floor(uv.x)+floor(uv.y),2.0);
      n = mix(bands(f.x*6.28318),bands(f.y*6.28318),parity);
      n *= .6+.4*middle(bands((f.x+f.y)*6.28318));
      flake = n*n;
    } else if (id < 7.5) { // deep resin swirls
      n = pow(bands(phase*(g+.35*sin(4.5*p.y+p.z)+r)),2.2);
      flake = .5*pow(bands(phase*(r-.4*p.y)),10.0);
    } else if (id < 8.5) { // heat tint / interference
      n = bands(phase*(p.y+.4*r)+2.0*nv);
      spectral = spectra(.51*n+.7*nv+.22*g);
    } else if (id < 9.5) { // enamel concentric ripple
      n = pow(bands(phase*length(vec2(g-.17,p.y+.08))),7.0);
      flake = smoothstep(.7,1.0,n);
    } else if (id < 10.5) { // rose quartz fracture network
      n = max(pow(bands(phase*(g+.7*p.y)+1.8*sin(5.0*p.x)),14.0),
              .55*pow(bands(phase*(p.z-.48*p.y)+sin(7.0*p.y)),12.0));
      spectral = vec3(1.0,.82,.95);
    } else if (id < 11.5) { // overlapping scale facets
      vec2 uv=vec2(g,p.y)*phase*.55;
      float rows=floor(uv.y);
      vec2 scaleUV=vec2(fract(uv.x+mod(rows,2.0)*.5)-.5,fract(uv.y)-.33);
      n=.8*atLine(abs(length(scaleUV)-.43),.035)+.2*bands(fract(uv.y)*5.0);
      flake=n;
    } else if (id < 12.5) { // visibly bedded sandstone
      n = smoothstep(.36,.83,bands(phase*(p.y+.06*sin(6.0*g)-.09*p.x)));
      n *= .55+.45*noise3(p*phase*.6);
    } else if (id < 13.5) { // mercury surface ripples
      float ripple = phase*(r+.26*p.y)+.8*sin(5.0*g-uTime*.45);
      n = .5 + .5*sin(ripple);
      flake = pow(n,5.0);
    } else if (id < 14.5) { // jade's diffuse mineral clouds
      n = smoothstep(.27,.77,.7*noise3(p*phase)+.3*noise3(p*phase*1.9));
    } else if (id < 15.5) { // speckled salt crystals
      n = smoothstep(.63,.95,hashCell(floor(p*phase)));
      float aa = clamp(fwidth(g)*phase,0.0,1.0);
      n = mix(n,.16,aa);
      flake = n*.8;
    } else if (id < 16.5) { // fluorite bands with offsets
      n = smoothstep(.20,.65,bands(phase*(p.y+.64*p.x-.26*p.z) + sin(3.0*r)));
      spectral = spectra(.26+n*.23+nv*.14);
    } else if (id < 17.5) { // vesicular basalt
      vec3 v = fract(p*phase)-.5;
      float pits = hashCell(floor(p*phase));
      n = smoothstep(.14,.43,length(v))*(.25+.75*pits);
    } else if (id < 18.5) { // gold-leaf joints
      vec2 v = vec2(g,p.y+.11*sin(g*8.0))*phase*.29;
      float seam = max(contour(v.x,.06),contour(v.y,.05));
      n = .70*(1.0-seam)+.30*hashCell(vec3(floor(v),.47));
      flake = .7*n;
    } else { // luminous phosphor tracks
      float a = contour(p.y*phase*.65+sin(g*6.0)*.13-uTime*.32,.08);
      float b = contour((p.y*.34+g)*phase*.40+uTime*.12,.06);
      n = max(a,.63*b);
      spectral = spectra(.1+.5*nv+.25*n);
    }
    n = clamp(n,0.0,1.0);
    float signedN = n-.5;
    float relief = det.z*signedN;
    float rough = clamp(surf.x+relief*.31,.077,.91);
    float metal = surf.y;
    float optical = surf.z;
    float coat = surf.w;
    vec3 key = normalize(vec3(-.52,.78,.63));
    vec3 fill = normalize(vec3(.72,-.18,.42));
    vec3 H = normalize(key+V);
    vec3 refl = reflect(-V,N);
    float diff = max(.0,dot(N,key));
    float low = max(.0,dot(N,fill));
    float nh = max(.0,dot(N,H));
    float lobe = pow(nh,mix(108.0,4.0,rough));
    float strip = exp(-7.0*abs(refl.x+.39+relief*.34)) *
                  smoothstep(-.23,.78,refl.y+.24);
    float second = exp(-8.8*abs(refl.y-.32+relief*.17)) *
                    smoothstep(-.37,.86,refl.x+.29);
    vec3 skin = mix(C0,C1,det.x*n) * spectral;
    vec3 diffuse = skin*(.19+.66*diff+.26*low)*(1.0-.66*metal);
    vec3 bright = mix(vec3(.83,.93,1.0),skin*.65+C2*.35,metal);
    float spec = (.22+.42*metal)*lobe + (.10+.32*metal)*strip +
                 (.13+.22*coat)*second + .31*coat*pow(nh,56.0);
    vec3 rim = C2*fresnel*(.16+.35*coat+.35*optical) * (.52+.48*low);
    vec3 optics = optical*(C1*n*n*(.20+.36*(1.0-nv))+C2*pow(low,3.0)*.21);
    return diffuse + bright*spec + rim + optics*spectral + C2*(.17*flake+det.w*n);
  }

  void main() {
    vec3 N=normalize(vNormalView);
    vec3 V=normalize(vView);
    vec3 a=shade(uIds.x,uSurface[0],uDetail[0],uBase[0],uAccent[0],uRim[0],vLocal,N,V);
    vec3 c=a;
    if (uMix > .0001) {
      vec3 b=shade(uIds.y,uSurface[1],uDetail[1],uBase[1],uAccent[1],uRim[1],vLocal,N,V);
      c=mix(a,b,uMix);
    }
    c *= 1.0 + .17*clamp(uActivity,0.0,1.0);
    c = c / (vec3(1.0)+c*.46);
    gl_FragColor = vec4(c,1.0);
    #include <colorspace_fragment>
  }
`;

export function createPrismMaterials() {
  const ids = new Float32Array(2);
  const surface = [new Vector4(), new Vector4()];
  const details = [new Vector4(), new Vector4()];
  const base = [new Color(), new Color()];
  const accent = [new Color(), new Color()];
  const rim = [new Color(), new Color()];
  const material = new ShaderMaterial({
    name: 'Procedural Prism / single optical shell',
    uniforms: {
      uMix: { value: 0 }, uTime: { value: 0 }, uActivity: { value: 0 },
      uSurface: { value: surface }, uDetail: { value: details },
      uBase: { value: base }, uAccent: { value: accent }, uRim: { value: rim },
      uIds: { value: ids },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    toneMapped: false,
  });
  const previous = [-1,-1];
  function assign(slot: 0 | 1, id: number) {
    if (previous[slot] === id) return;
    const state = PRESETS[id];
    const [c0,c1,c2,r,m,o,c,p,f,b,e] = state;
    base[slot].set(c0);
    accent[slot].set(c1);
    rim[slot].set(c2);
    surface[slot].set(r,m,o,c);
    details[slot].set(p,f,b,e);
    ids[slot] = id;
    previous[slot] = id;
  }
  function update(from: number,to: number,mix: number,tSec: number,activity: number) {
    assign(0,from);
    assign(1,to);
    material.uniforms.uMix.value = mix;
    material.uniforms.uTime.value = tSec;
    material.uniforms.uActivity.value = activity;
  }
  update(0,1,0,0,0);
  return { material, update };
}
