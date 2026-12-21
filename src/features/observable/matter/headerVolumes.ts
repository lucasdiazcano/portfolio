import { BackSide, BoxGeometry, Color, Group, Mesh, ShaderMaterial } from 'three';

const vertexShader = `
varying vec3 vLocal, vEye;
void main() {
  vLocal = position;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = `
varying vec3 vLocal, vEye;
uniform float uTime, uAmount;
uniform int uSteps, uKind, uDetail;
uniform vec3 uShadow, uMid, uEdge;
const vec3 bounds = vec3(.62, .76, .39);

float hash3(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 q = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  float a = mix(hash3(q),hash3(q+vec3(1,0,0)),f.x);
  float b = mix(hash3(q+vec3(0,1,0)),hash3(q+vec3(1,1,0)),f.x);
  float c = mix(hash3(q+vec3(0,0,1)),hash3(q+vec3(1,0,1)),f.x);
  float d = mix(hash3(q+vec3(0,1,1)),hash3(q+vec3(1,1,1)),f.x);
  return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);
}

// Distances are evaluated in normalized local coordinates. These are animated
// analytic envelopes, not solutions of the fluid equations.
vec2 crescent(vec3 p, float t) {
  p.x += .10*sin(3.9*p.y+2.0*p.z+t);
  p.y += .13*p.x+.055*sin(t*.61);
  float r = length((p.xy+vec2(.12,.02))*vec2(.96,1.09));
  float hollow = length((p.xy-vec2(.28,.05))*vec2(.93,1.2));
  vec2 dir = (p.xy+vec2(.12,.02))/max(r,.15);
  float ragged = .060*sin(10.0*p.y+5.0*p.z-t*.88) +
                 .047*sin(18.0*p.x-12.0*p.y+4.0*p.z+t*.64);
  float skin = (1.0-smoothstep(.55,.89,r+ragged)) *
               smoothstep(.44,.66,hollow+ragged) *
               (1.0-smoothstep(.23,.77,abs(p.z-.32*dir.y+.12*dir.x)));
  float tailDistance = r-.70+ragged;
  float tails = exp(-18.0*tailDistance*tailDistance) *
                (1.0-smoothstep(.3,1.0,abs(p.z+.18*dir.x))) *
                smoothstep(-.25,.66,-dir.x+.22*dir.y);
  return vec2(.82*skin+.18*tails, clamp(.50+.32*dir.y-.14*p.z,0.0,1.0));
}

vec2 curtain(vec3 p, float t) {
  // x is a swept surface normal, z a twist that remains visible from the flank.
  float wave = .36*sin(2.55*p.y+.52*t) + .09*sin(5.6*p.y-1.02*t);
  float tilt = p.x-wave-.26*p.y-.26*p.z;
  float w = .13 + .10*(.5+.5*sin(3.2*p.y+2.9*p.z+t*.57));
  float sheet = 1.0-smoothstep(.024,w,abs(tilt));
  float fold = 1.0-smoothstep(.010,.081,abs(tilt+.17+.042*sin(8.6*p.y-5.2*p.z+t)));
  float depth = 1.0-smoothstep(.28,.88,abs(p.z+.30*sin(3.4*p.y+t)));
  float falling = 1.0-smoothstep(.69,.98,abs(p.y+.07));
  float holeA = smoothstep(.11,.30,length((p.yz-vec2(.21,-.09))*vec2(1.0,1.27)));
  float holeB = smoothstep(.08,.23,length((p.yz-vec2(-.35,.27))*vec2(1.19,1.0)));
  float edge = clamp(.84-.45*abs(p.z)+.16*sin(4.9*p.y-2.5*p.z+t),0.0,1.0);
  return vec2(falling*depth*(.86*sheet*holeA*holeB+.16*fold),edge);
}

void main() {
  vec3 ray = normalize(vLocal-vEye), sg = sign(ray);
  vec3 safe = sg*max(abs(ray),vec3(.0001)) + (1.0-abs(sg))*.0001;
  vec3 a = (-bounds-vEye)/safe, b=(bounds-vEye)/safe;
  vec3 lo = min(a,b), hi = max(a,b);
  float s0 = max(0.0,max(max(lo.x,lo.y),lo.z));
  float span = min(min(hi.x,hi.y),hi.z)-s0;
  if (span <= 0.0 || uAmount <= .001) discard;
  float ds = span/float(uSteps), t=uTime*.61, T=1.0;
  vec3 L = vec3(0.0);
  for (int i=0;i<18;i++) {
    if (i>=uSteps || T<.035) break;
    vec3 p = (vEye+ray*(s0+(float(i)+.5)*ds))/bounds;
    vec3 box = 1.0-smoothstep(vec3(.70),vec3(.995),abs(p));
    float taper = box.x*box.y*box.z;
    vec2 shape = uKind == 0 ? crescent(p,t) : curtain(p,t);
    if (shape.x*taper < .009) continue;
    vec3 q = p;
    q.y += t*(uKind == 0 ? -.32 : .46);
    q.z += .26*sin(4.0*p.y+1.7*p.x-t);
    float low = noise3(q*vec3(5.0,5.9,6.7));
    float filament = smoothstep(.30,.77,low);
    if (uDetail > 0) {
      float r=noise3(q*vec3(11.3,15.6,16.3)+vec3(.11*t,-.19*t,.02*t));
      filament *= .51+.49*smoothstep(.35,.81,1.0-abs(2.0*r-1.0));
    }
    float sigma = shape.x*taper*(.44+.68*filament) * 4.7*uAmount;
    float alpha = 1.0-exp(-sigma*ds);
    float shadow = exp(-.69*shape.x*(1.0-.68*shape.y));
    vec3 src = mix(mix(uShadow,uMid,.37+.48*filament),uEdge,
                   .45*smoothstep(.32,.86,shape.y)*smoothstep(.25,.72,low));
    src *= (.43+.57*shadow);
    // Slightly lift the thinner curtain at the lit edge, not its opacity/bounds.
    if (uKind == 1) src *= 1.15 + .10*smoothstep(.38,.83,shape.y);
    L += T*alpha*src;
    T *= 1.0-alpha;
  }
  float opacity=1.0-T;
  if(opacity < .003) discard;
  gl_FragColor = vec4(L/opacity,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createHeaderVolumes() {
  const root = new Group();
  root.name = 'Matter / header formations';
  const geometry = new BoxGeometry(1.24, 1.52, .78);
  const formations = [
    { title: 'Magnetic wake', at: [-1.51, .32, -.66], roll: -.34, colors: ['#0c1c46','#27539a','#69bee2'] },
    { title: 'Copper curtain', at: [1.58, -.25, -.60], roll: .37, colors: ['#3a172d','#9b483d','#e99b87'] },
  ].map(({title, at, roll, colors}, kind) => {
    const uniforms = {
      uTime: { value: 0 }, uAmount: { value: 0 }, uKind: { value: kind },
      uSteps: { value: 12 }, uDetail: { value: 0 },
      uShadow: { value: new Color(colors[0]) }, uMid: { value: new Color(colors[1]) },
      uEdge: { value: new Color(colors[2]) },
    };
    const material = new ShaderMaterial({
      uniforms, vertexShader, fragmentShader, side: BackSide,
      transparent: true, depthWrite: false, toneMapped: true,
    });
    const mesh=new Mesh(geometry,material);
    mesh.name=title;
    mesh.position.set(at[0],at[1],at[2]);
    mesh.rotation.set(kind ? .12 : -.19,kind ? .33 : -.28,roll);
    mesh.renderOrder=4;
    root.add(mesh);
    return {material,uniforms,mesh,at};
  });
  let disposed=false;
  root.visible=false;
  return {
    root,
    update(t:number, amount:number, quality:0|1,compact=false) {
      if (disposed) return;
      const level=Number.isFinite(amount) ? Math.min(1,Math.max(0,amount)) : 0;
      root.visible=level>.002;
      if (!root.visible) return;
      for(const [i,{uniforms,mesh,at}] of formations.entries()) {
        // Narrow view pitches the satellites diagonally around the center.
        // They keep their worlds/times; only their framing changes.
        mesh.position.set(compact?(i?1.18:-1.13):at[0],compact?(i?-.76:.73):at[1],at[2]);
        mesh.scale.setScalar(compact?.79:1);
        uniforms.uTime.value=Number.isFinite(t) ? t : 0;
        uniforms.uAmount.value=level;
        uniforms.uSteps.value=quality ? 18 : 12;
        uniforms.uDetail.value=quality;
      }
    },
    dispose() {
      if (disposed) return;
      disposed=true;
      root.visible=false;
      for (const {material} of formations) material.dispose();
      geometry.dispose();
      root.clear();
    },
  };
}
