import {
  BackSide, BoxGeometry, Color, Data3DTexture, GLSL3, LinearFilter, Vector3, Vector4,
  Mesh, RGBAFormat, ShaderMaterial,
} from 'three';
import { createInkTransport, INK_DT } from './inkTransport';
import { INK_LOOKS } from './homeMatter';
import { INK_OPTICAL_RANGE,makeInkLight } from './inkLight';

const vertexShader = `
out vec3 vLocal, vEye;
void main() {
  vLocal = position;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

const fragmentShader = `
in vec3 vLocal, vEye;
out vec4 fragColor;
#define gl_FragColor fragColor
uniform sampler3D uBefore, uAfter;
uniform float uBlend, uTime, uAmount;
uniform int uSamples, uQuality, uView;
#if INK_STYLED == 1
const bool uStyled=true;
#else
const bool uStyled=false;
#endif
uniform vec3 uBoundsLo,uBoundsHi;
uniform vec3 uRoseLow,uRoseHigh,uCyanLow,uCyanHigh;
uniform vec4 uShape;
const vec3 halfBox = vec3(1.23, 1.19, .98);
const vec3 keyDir = vec3(.35, .72, .60);

vec4 inkSample(vec3 p) {
  vec3 uv = .5 + .5 * p/halfBox;
  vec3 border = smoothstep(vec3(.0),vec3(.08),min(uv,1.-uv));
  vec4 a = texture(uBefore,uv), b = texture(uAfter,uv);
  return mix(a,b,uBlend) * border.x*border.y*border.z;
}
vec2 pigment(vec3 p){return inkSample(p).rg;}

float hash3(vec3 p) {
  p = fract(p*.1031); p += dot(p,p.yxz+31.13);
  return fract((p.x+p.y)*p.z);
}
float grain(vec3 p) {
  vec3 q=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(
    mix(mix(hash3(q),hash3(q+vec3(1,0,0)),f.x),
        mix(hash3(q+vec3(0,1,0)),hash3(q+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash3(q+vec3(0,0,1)),hash3(q+vec3(1,0,1)),f.x),
        mix(hash3(q+vec3(0,1,1)),hash3(q+vec3(1,1,1)),f.x),f.y),f.z);
}

// RGB must stay linear inside the transport integral. The two densities are
// composited per ray step, not by layering two independent alpha planes.
const vec2 ext=vec2(24.,10.5);
vec3 refine(vec3 p) {
  float t=uTime*.70;
  vec3 q=vec3(p.x+.19*p.y,p.y,p.z+.31*p.y)*vec3(9.,11.,8.);
  vec3 eddies=vec3(
    sin(q.y*1.23+q.z+sin(q.x*.82)-.52*t),
    sin(q.z*1.56-q.x+sin(q.y*.63)+.71*t),
    cos(q.x*1.10+q.y+sin(q.z*.88)-.39*t));
  vec3 micro=vec3(
    sin(q.z*2.9+q.y*1.5+t),
    cos(q.x*2.1-q.z*2.6+.69*t),
    sin(q.y*2.5+q.x*1.9-.82*t));
  vec3 folded=p+eddies*vec3(.091,.042,.084)+micro*vec3(.014,.018,.016);
  if(uQuality>0 && !uStyled){
    vec3 s=vec3(p.x+.25*p.y,p.y*.71,p.z-.18*p.y);
    folded+=vec3(grain(s*vec3(13.,8.,14.)+vec3(t*.18,6.8,0.))-.5,
                 grain(s*vec3(13.,8.,14.)+vec3(0.,t*.21,4.3))-.5,
                 grain(s*vec3(13.,8.,14.)+vec3(8.1,0.,t*.14))-.5)*.062;
  }
  return folded;
}

void main() {
  if(uAmount<.001) discard;
  vec3 ray=normalize(vLocal-vEye);
  vec3 d=mix(vec3(-1.),vec3(1.),greaterThanEqual(ray,vec3(0.))) * max(abs(ray),vec3(.0001));
  vec3 a=(-halfBox-vEye)/d, b=(halfBox-vEye)/d, lo=min(a,b), hi=max(a,b);
  float start=max(0.,max(max(lo.x,lo.y),lo.z));
  float lengthRay=min(min(hi.x,hi.y),hi.z)-start;
  if(lengthRay<=0.) discard;
  int steps=uSamples;
  if(uStyled){
    vec3 a2=(uBoundsLo-vEye)/d,b2=(uBoundsHi-vEye)/d,l2=min(a2,b2),h2=max(a2,b2);
    float from=max(start,max(max(l2.x,l2.y),l2.z));
    float to=min(start+lengthRay,min(min(h2.x,h2.y),h2.z));
    if(to<=from)discard;
    float fraction=(to-from)/lengthRay;
    steps=max(2,int(ceil(float(uSamples)*fraction)));
    start=from;
    lengthRay=to-from;
  }
  float ds=lengthRay/float(steps), tr=1.;
  vec3 total=vec3(0.);
  for(int i=0;i<44;i++) {
    if(i>=steps || tr<.014) break;
    vec3 p=vEye+ray*(start+(float(i)+.5)*ds);
    vec3 q=uView==1?p:refine(p);
    vec3 pA=q,pB=q;
    if (uStyled) {
      pA.x=(q.x-q.y*uShape.z)/uShape.x;
      pB.x=(q.x+q.y*uShape.z*.72)/uShape.y;
      pA.y=q.y-uShape.w*(.6+.25*sin(q.x*2.8));
      pB.y=q.y+uShape.w*.70;
    }
    vec2 dye;
    float bakedDepth=0.;
    if(uStyled){
      vec4 warm=inkSample(pA),cold=inkSample(pB);
      dye=vec2(warm.r,cold.g);
      bakedDepth=${INK_OPTICAL_RANGE.toFixed(1)}*(warm.b+cold.a);
    }else dye=pigment(q);
    if(dye.x+dye.y<.003) continue;
    float micro=grain(vec3(16.,23.,17.)*p+vec3(.1,-.2,.14)*uTime);
    vec3 foldq=uStyled?
      (q+vec3(.052*sin(q.y*7.),.0,.0))*vec3(18.,10.,21.):
      (p+vec3(.06*sin(p.y*8.),.0,.0))*vec3(23.,40.,18.);
    float ridge=1.-abs(2.*grain(foldq+vec3(.13,-.25,0.)*uTime)-1.);
    if(uStyled){
      // Fine elongated creases die away when unresolved along the ray.
      float footprint=ds*length(ray*vec3(18.,10.,21.));
      ridge=mix(.48,ridge,1.-smoothstep(.45,1.37,footprint));
    }
    // Optical modulation within transported dye. Neither noise term generates
    // new pigment outside it or changes its conserved numerical mass.
    vec2 ripples=vec2(smoothstep(.16,.78,micro),smoothstep(.26,.86,.49*micro+.51*ridge));
    vec2 interior=smoothstep(vec2(.028,.018),vec2(.25,.14),dye);
    vec2 filament=mix(vec2(.43,.46),vec2(1.42,1.46),ripples);
    if(uStyled){
      float sheer=smoothstep(.25,.82,ridge)*mix(.58,1.,micro);
      filament*=mix(.71,1.31,sheer);
    }
    vec2 sigma=dye*ext*mix(filament,vec2(1.),interior*.48)*uAmount;
    float sum=sigma.x+sigma.y;
    if(sum<.001) continue;
    float opticalDepth=bakedDepth,rim;
    if(uStyled){
      // Directional lookup replaces the shadow rays; fine creases affect
      // local scattering, not the lifetime of either density simulation.
      rim=(.08+.19*ridge)*exp(-.62*opticalDepth)*(1.-interior.x*.45);
    }else{
      opticalDepth += .09*dot(pigment(q+keyDir*.075),ext);
      if(uQuality>0) {
        opticalDepth += .19*dot(pigment(q+keyDir*.29),ext);
        opticalDepth += .31*dot(pigment(q+keyDir*.60),ext);
      } else opticalDepth += .30*dot(pigment(q+keyDir*.34),ext);
      rim=clamp(2.8*dot(dye-pigment(q+keyDir*.044),vec2(1.,.68)),0.,.26);
    }
    float light=exp(-opticalDepth*uAmount);
    vec3 rose=mix(vec3(.26,.012,.075),vec3(1.,.32,.46),smoothstep(.13,.72,light+rim));
    vec3 cyan=mix(vec3(.004,.070,.24),vec3(.045,.54,.80),smoothstep(.16,.88,light+rim));
    if(uStyled){
      rose=mix(uRoseLow,uRoseHigh,smoothstep(.11,.73,light+rim));
      cyan=mix(uCyanLow,uCyanHigh,smoothstep(.15,.82,light+rim));
    }
    vec3 albedo=(sigma.x*rose+sigma.y*cyan)/sum;
    vec3 value=albedo*(uStyled ? (.16+.99*light+rim) : (.12+.96*light+rim));
    if(uView==1) value=vec3(min(1.,dye.x),.04, min(1.,dye.y));
    if(uView==2) value=vec3(light);
    float opacity=1.-exp(-sum*ds);
    total+=tr*opacity*value;
    tr*=1.-opacity;
  }
  float alpha=1.-tr;
  if(alpha<.003) discard;
  gl_FragColor=vec4(total/alpha,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const INK_HZ = 1 / INK_DT;
export type InkView='beauty'|'density'|'shadow';
type Tier=0|1;

export function createMatterInk(replenished=false) {
  const looks=INK_LOOKS.map(row=>({...row,colors:[row.roseLow,row.roseHigh,row.cyanLow,row.cyanHigh].map(s=>new Color(s))}));
  const geometry = new BoxGeometry(2.46, 2.38, 1.96);
  const uniforms = {
    uTime:{value:0}, uAmount:{value:0}, uSamples:{value:18}, uQuality:{value:0}, uView:{value:0},
    uShape:{value:new Vector4(1,1,0,0)},
    uBoundsLo:{value:new Vector3(-1.23,-1.19,-.98)},uBoundsHi:{value:new Vector3(1.23,1.19,.98)},
    uRoseLow:{value:new Color()},uRoseHigh:{value:new Color()},
    uCyanLow:{value:new Color()},uCyanHigh:{value:new Color()},
    uBlend:{value:0}, uBefore:{value:null as Data3DTexture|null}, uAfter:{value:null as Data3DTexture|null},
  };
  const material=new ShaderMaterial({uniforms,vertexShader,fragmentShader,glslVersion:GLSL3,
    transparent:true,side:BackSide,depthWrite:false,defines:{INK_STYLED:replenished?1:0}});
  const root=new Mesh(geometry,material);
  root.name='Matter / transported two-channel ink';
  root.renderOrder=11;
  root.visible=false;
  let done=false;
  let fluid:ReturnType<typeof createInkTransport>|null=null;
  let before:Data3DTexture|null=null, after:Data3DTexture|null=null;
  let position=-1;
  let solverMs=0;
  let bakeLight:ReturnType<typeof makeInkLight>|null=null;
  let boundsA=new Float32Array(6),boundsB=new Float32Array(6);
  function bounds(){
    const {value:u}=uniforms.uShape;
    const nx=Math.min(boundsA[0],boundsB[0])*1.23,xx=Math.max(boundsA[3],boundsB[3])*1.23;
    const ny=Math.min(boundsA[1],boundsB[1])*1.19,xy=Math.max(boundsA[4],boundsB[4])*1.19;
    const nz=Math.min(boundsA[2],boundsB[2])*.98,xz=Math.max(boundsA[5],boundsB[5])*.98;
    // Invert each dye's styling transform, then pad for all analytic warp:
    // x <= .105, y <= .060, z <= .104, plus a small floating-point margin.
    const xSkew=Math.abs(u.z)*1.35+.13,yShift=Math.abs(u.w)*.85+.075;
    uniforms.uBoundsLo.value.set(Math.min(nx*u.x,nx*u.y)-xSkew,ny-yShift,nz-.12);
    uniforms.uBoundsHi.value.set(Math.max(xx*u.x,xx*u.y)+xSkew,xy+yShift,xz+.12);
  }
  function texture(n:number){
    const t=new Data3DTexture(new Uint8Array(n*n*n*4),n,n,n);
    t.format=RGBAFormat;t.minFilter=LinearFilter;t.magFilter=LinearFilter;
    t.unpackAlignment=1;t.generateMipmaps=false;
    return t;
  }
  function pack(t:Data3DTexture,range:Float32Array){
    if(!fluid) return;
    const data=t.image.data as Uint8Array;
    fluid.pack(data);
    bakeLight?.(data,range);
    t.needsUpdate=true;
  }
  function initialize(q:Tier){
    const n=q?(replenished?30:28):20;
    before?.dispose();
    after?.dispose();
    before=texture(n);
    after=texture(n);
    fluid=createInkTransport(n,replenished);
    bakeLight=replenished?makeInkLight(n):null;
    position=-1;
  }
  return {
    root,
    look(index:number,mix:number){
      const a=looks[index]??looks[0], b=looks[(index+1)%looks.length]??looks[0];
      const f=Number.isFinite(mix)?Math.min(1,Math.max(0,mix)):0;
      uniforms.uRoseLow.value.copy(a.colors[0]).lerp(b.colors[0],f);
      uniforms.uRoseHigh.value.copy(a.colors[1]).lerp(b.colors[1],f);
      uniforms.uCyanLow.value.copy(a.colors[2]).lerp(b.colors[2],f);
      uniforms.uCyanHigh.value.copy(a.colors[3]).lerp(b.colors[3],f);
      const lerp=(x:number,y:number)=>x+(y-x)*f;
      uniforms.uShape.value.set(lerp(a.roseScale,b.roseScale),lerp(a.cyanScale,b.cyanScale),lerp(a.lean,b.lean),lerp(a.lift,b.lift));
    },
    update(t:number,amount:number,q:Tier){
      if(done)return;
      root.visible=amount>.003;
      if(!root.visible)return;
      const start=performance.now();
      if(!fluid||!before||!after)initialize(q);
      if(!fluid||!before||!after)return;
      // Seek from the same initial condition when time loops or laboratory
      // scrubbing goes backwards. The public sequence never takes a big jump.
      const s=Number.isFinite(t)?Math.max(0,Math.min(replenished?48:8,t)):0;
      const wanted=Math.floor(s*INK_HZ);
      if(position<0||wanted<position){
        fluid.reset();
        pack(before,boundsA);
        fluid.step();
        pack(after,boundsB);
        position=0;
      }
      while(position<wanted){
        [before,after]=[after,before];
        [boundsA,boundsB]=[boundsB,boundsA];
        fluid.step();
        position++;
        if(position>=wanted-1)pack(after,boundsB);
      }
      if(replenished)bounds();
      uniforms.uBefore.value=before;
      uniforms.uAfter.value=after;
      uniforms.uBlend.value=s*INK_HZ-wanted;
      uniforms.uTime.value=s;uniforms.uAmount.value=amount;
      uniforms.uSamples.value=replenished?(q?40:23):(q?34:20);
      uniforms.uQuality.value=q;
      solverMs=performance.now()-start;
    },
    setView(view:InkView){uniforms.uView.value=view==='density'?1:view==='shadow'?2:0;},
    metrics(){return {n:fluid?.n??0,tick:fluid?.tick??0,solverMs,maxDivergence:fluid?.maxDivergence??0};},
    dispose(){if(done)return;done=true;root.visible=false;before?.dispose();after?.dispose();geometry.dispose();material.dispose();fluid=null;bakeLight=null;},
  };
}
