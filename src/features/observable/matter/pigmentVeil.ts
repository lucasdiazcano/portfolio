import { BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Group, Mesh, ShaderMaterial } from 'three';

// A seeded collection of connected ruled sheets, not particles. The upstream
// displacement is analytic and has no claim to solve the fluid equations.
const sheetsVertex = `
attribute vec4 aForm;
attribute vec4 aRoot;
uniform float uTime,uAmount;
varying vec2 vCoord;
varying vec3 vWorld;
varying float vSeed,vHeight,vBloom;
void main(){
  float z0=aRoot.x,an=aRoot.y,phase=aRoot.z,roll=aRoot.w;
  float u=uv.x,v=uv.y,h=aForm.y,seed=aForm.w;
  float t=uTime*.63;
  float grown=.51+.49*smoothstep(.04,.93,uAmount);
  float bend=smoothstep(.0,.83,v);
  float swell=exp(-21.0*(v-.2)*(v-.2));
  float cap=smoothstep(.73,.976,v);
  float rim=smoothstep(.835,1.0,v);
  float s=2.0*u-1.0;
  float lift=.032*sin(1.07*t+phase+2.6*v)*v;
  float mainCap=smoothstep(1.55,1.84,h);
  float fan=aForm.z*cap*(.89+.36*seed+.31*mainCap+.14*sin(t+phase));
  float web=sin(3.14159265*min(v/.88,1.0));
  float halfW=.030 + .086*swell + .057*web + .019*sin(5.0*v+phase)*swell + fan;
  float x0=aForm.x;
  float x=x0*(.76+.29*sin(3.66*v))+(.04+.15*roll)*bend;
  x+=.064*sin(6.7*v+phase-.67*t)*v+.025*sin(12.0*v+phase+.73*t)*v;
  float z=z0*(.71+.27*sin(4.46*v))+.085*sin(4.5*v-phase+.44*t)*v;
  float corrugation=(.008+.010*swell)*sin(12.0*s+5.0*v+phase-t*.48) +
                     .014*cap*sin(8.5*s+1.6*phase-v*4.0+.40*t);
  float along=s*halfW*(.90+.1*sin(s*9.7+3.0*v+phase));
  float b=v/.84;
  float arcBlend=clamp((b-.8)/.2,0.0,1.0);
  float arc=b<=.8 ? b : .8+.2*(arcBlend+arcBlend*arcBlend-arcBlend*arcBlend*arcBlend);
  float capRoll=fan*((.18+.17*seed)*s*s+.074*sin((6.0+3.4*seed)*s+2.0*phase));
  float capInflate=fan*.16*sin(3.14159265*cap)*(1.0-s*s);
  vec3 p=vec3(x+along*cos(an)-corrugation*sin(an),
              -.636+(h*arc + lift + capInflate - capRoll - .061*rim*(.45+.55*s*s))*grown,
              z+along*sin(an)+corrugation*cos(an)+(.073+.024*mainCap)*cap*s*(1.0-.26*abs(s)));
  vec4 world=modelMatrix*vec4(p,1.0);
  vCoord=uv;vWorld=world.xyz;vSeed=seed;vHeight=h;vBloom=cap;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const sheetsFragment = `
uniform float uTime,uAmount;
uniform vec3 uDeep,uViolet,uPale;
varying vec2 vCoord;
varying vec3 vWorld;
varying float vSeed,vHeight,vBloom;
void main(){
  float u=vCoord.x,v=vCoord.y,x=2.0*u-1.0,t=.63*uTime;
  vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  vec3 eye=normalize(cameraPosition-vWorld);
  float incidence=clamp(abs(dot(n,eye)),0.0,1.0);
  float ff=.025+.975*pow(1.0-incidence,5.0);
  float broad=sin(u*24.0+sin(v*6.0+vSeed*5.0-.43*t)*1.1+vSeed*8.0);
  float veins=u*78.0+v*3.0+sin(u*11.0+v*5.0+.26*t)*1.85+vSeed*11.0;
  float resolved=1.0-smoothstep(.36,2.0,fwidth(veins));
  float filament=mix(.37,.5+.5*sin(veins),resolved)*(.36+.64*smoothstep(-.8,.8,broad));
  float crest=smoothstep(.72,.93,v)*(.68+.32*sin(u*17.0+v*7.0+vSeed*9.0-.27*t));
  float lenEdge=(1.0-smoothstep(.53,.995,abs(x)))*
                smoothstep(.005,.05,v)*(1.0-smoothstep(.953,.999,v));
  float root=1.0-smoothstep(.02,.36,v);
  float body=smoothstep(.07,.30,v)*(1.0-smoothstep(.69,.94,v));
  float gap=1.0-.21*smoothstep(.57,.90,-broad)*smoothstep(.18,.60,v)*(1.0-vBloom);
  float fade=smoothstep(.03,.68,uAmount);
  float tau=fade*lenEdge*gap*(.155+.133*body+.125*filament+.39*crest+.095*root+.19*ff);
  if(tau<.005) discard;
  float lavender=clamp(.27+.38*filament+.18*ff+.43*crest,0.0,1.0);
  vec3 src=mix(mix(uDeep,uViolet,lavender),uPale,clamp(.31*crest+.40*ff+.14*filament,0.0,1.0));
  src*= (.77+.55*crest+.19*min(1.0,vHeight/1.5));
  gl_FragColor=vec4(src,1.0-exp(-tau));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const poolVertex = `
varying vec2 vLocal;
void main(){
 vLocal=position.xy;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const poolFragment = `
uniform float uTime,uAmount;
uniform vec3 uHot,uCore,uViolet;
varying vec2 vLocal;
void main(){
  float r=length(vLocal);
  float wav=.009*sin(vLocal.x*17.0+vLocal.y*13.0+uTime);
  float edge=1.0-smoothstep(.86,1.0,r+wav);
  float rings=exp(-47.0*(r-.72)*(r-.72))*.75 +
              exp(-140.0*(r-.54)*(r-.54))*.10;
  float ray=sin(26.0*vLocal.x+10.0*vLocal.y+.5*uTime)*
            sin(19.0*vLocal.y-1.8*vLocal.x-.31*uTime);
  float core=exp(-2.45*r*r);
  vec3 c=mix(uHot,uCore,clamp(.47*rings+.15*ray*core+.18*core,0.0,.9));
  c=mix(c,uViolet,.21*smoothstep(.42,.91,vLocal.y));
  float a=edge*smoothstep(.02,.55,uAmount)*(.48+.38*core+.17*rings);
  if(a<.003)discard;
  gl_FragColor=vec4(c*(1.27+.55*core+.27*rings),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// x, depth, height, cap radius, facing, lean. Tallest cap left of centre;
// shallow side filaments and a crowded, receding right-hand bank.
const layout = [
  [-.57,.13,.92,.10,.34,.14], [-.44,.27,1.16,.085,-.55,.30],
  [-.22,.18,1.36,.095,-.42,.20], [-.08,.28,1.46,.055,.70,.31],
  [.10,.26,1.29,.11,-.24,.10], [.26,.27,1.35,.065,.73,.09],
  [.37,.25,1.18,.09,.32,-.16], [.55,.19,1.11,.11,-.32,-.20],
  [.65,.10,1.03,.09,.61,-.18], [-.72,.04,1.05,.10,-.46,.36],
  [-.55,.02,1.32,.09,.57,.24], [-.385,-.03,1.84,.18,.19,.18],
  [-.25,-.06,1.49,.10,-.55,.25], [-.10,-.14,1.42,.13,.28,.22],
  [.035,-.10,1.58,.095,.38,.14], [.14,-.09,1.37,.088,-.31,.20],
  [.285,-.17,1.50,.07,.68,.14], [.40,-.18,1.31,.106,.34,.04],
  [.52,-.14,1.22,.09,-.56,-.13], [.65,-.07,1.11,.085,.64,-.14],
  [-.51,-.25,1.16,.085,.29,.30], [-.32,-.27,1.40,.095,-.34,.20],
  [-.17,-.32,1.20,.105,.63,.34], [.02,-.27,1.29,.08,-.55,.32],
  [.17,-.29,1.19,.10,.26,.36], [.31,-.26,1.19,.077,.48,.22],
  [.48,-.23,1.10,.085,-.37,.09],
] as const;

function makeSheets(high:boolean) {
  const surfaces=high ? layout : layout.filter((_,i)=>i<20 || i%2===0);
  const nu=high ? 20 : 12, nv=high ? 54 : 38;
  const positions:number[]=[],uv:number[]=[],aForm:number[]=[],aRoot:number[]=[],indices:number[]=[];
  for(let k=0;k<surfaces.length;k++){
    const [x,z,h,cap,angle,lean]=surfaces[k];
    const seed=((17+83*k)%109)/109;
    const offset=positions.length/3;
    for(let j=0;j<=nv;j++){
      for(let i=0;i<=nu;i++){
        const u=i/nu,v=j/nv;
        positions.push(0,0,0);uv.push(u,v);
        aForm.push(x,h,cap,seed);aRoot.push(z,angle,seed*6.283,lean);
        if(i<nu&&j<nv){
          const q=offset+j*(nu+1)+i;
          indices.push(q,q+1,q+nu+1,q+1,q+nu+2,q+nu+1);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Float32Array(positions),3));
  g.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));
  g.setAttribute('aForm',new BufferAttribute(new Float32Array(aForm),4));
  g.setAttribute('aRoot',new BufferAttribute(new Float32Array(aRoot),4));
  g.setIndex(new BufferAttribute(new Uint16Array(indices),1));
  return g;
}

export function createPigmentVeil() {
  const root=new Group();root.name='Matter / living pigment veil';root.visible=false;
  const low=makeSheets(false), high=makeSheets(true);
  const uniforms={
    uTime:{value:0},uAmount:{value:0},
    uDeep:{value:new Color('#352056')},uViolet:{value:new Color('#8f70b9')},
    uPale:{value:new Color('#d7bfee')},
  };
  const material=new ShaderMaterial({uniforms,vertexShader:sheetsVertex,fragmentShader:sheetsFragment,
    side:DoubleSide,transparent:true,depthWrite:false,toneMapped:true,forceSinglePass:true});
  const veil=new Mesh(low,material);veil.frustumCulled=false;veil.name='Asymmetric layered violet pigment';
  veil.renderOrder=14;
  const poolGeometry=new CircleGeometry(1,64);
  const poolUniforms={
    uTime:{value:0},uAmount:{value:0},
    uHot:{value:new Color('#ff087d').multiplyScalar(1.3)},
    uCore:{value:new Color('#ff4dba').multiplyScalar(1.55)},
    uViolet:{value:new Color('#931070')},
  };
  const poolMaterial=new ShaderMaterial({uniforms:poolUniforms,vertexShader:poolVertex,fragmentShader:poolFragment,
    side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,toneMapped:true});
  const pool=new Mesh(poolGeometry,poolMaterial);
  pool.position.set(0,-.655,0);pool.scale.set(.97,.59,1);
  pool.rotation.x=-Math.PI/2;pool.renderOrder=13;pool.name='Magenta source pool';
  root.add(pool,veil);
  let disposed=false;
  return {
    root,
    update(t:number,amount:number,quality:0|1){
      if(disposed) return;
      const a=Number.isFinite(amount) ? Math.max(0,Math.min(amount,1)) : 0;
      const now=Number.isFinite(t) ? t : 0;
      root.visible=a>.002;
      uniforms.uAmount.value=a;uniforms.uTime.value=now;
      poolUniforms.uAmount.value=a;poolUniforms.uTime.value=now;
      veil.geometry=quality ? high : low;
    },
    dispose(){
      if(disposed)return;
      disposed=true;root.visible=false;root.clear();
      high.dispose();low.dispose();material.dispose();poolGeometry.dispose();poolMaterial.dispose();
    },
  };
}
