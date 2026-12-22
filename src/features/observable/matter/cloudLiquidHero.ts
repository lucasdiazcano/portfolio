import { BackSide, BoxGeometry, Group, Mesh, ShaderMaterial, Vector2 } from 'three';

/**
 * One object-space proxy and one analytic fragment program. Both optical states
 * use the same bounded field; this module has no texture or simulation state.
 * References and acceptance evidence: docs/observable/cloud-liquid-hero.md.
 */
const vertexShader = /* glsl */ `
varying vec3 vLocal,vEye;
void main(){
 vLocal=position;
 vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const fragmentShader = /* glsl */ `
varying vec3 vLocal,vEye;
uniform float uTime,uPhase;
uniform int uQuality;
uniform vec2 uLightShift,uCycle;
const vec3 heroExtent=vec3(2.30,1.45,1.35);
// Conservative approximate distance, used both by the vapor envelope and its contracted liquid.
float heroSmin(float a,float b,float k){float h=max(k-abs(a-b),0.0);return min(a,b)-h*h*(.25/k);}
float heroEll(vec3 q,vec3 c,vec3 r){return (length((q-c)/r)-1.0)*min(r.x,min(r.y,r.z));}
float heroBody(vec3 q){
 float d=heroEll(q,vec3(.47,.025,-.035),vec3(.95,.80,.79));
 d=heroSmin(d,heroEll(q,vec3(.78,.47,-.16),vec3(.70,.64,.63)),.42);
 d=heroSmin(d,heroEll(q,vec3(-.25,.39,.06),vec3(.79,.55,.56)),.42);
 d=heroSmin(d,heroEll(q,vec3(-1.04,.63,-.115),vec3(.60,.39,.45)),.42);
 d=heroSmin(d,heroEll(q,vec3(-1.35,.09,.12),vec3(.65,.43,.50)),.42);
 d=heroSmin(d,heroEll(q,vec3(.11,-.48,.06),vec3(.91,.55,.68)),.42);
 return heroSmin(d,heroEll(q,vec3(1.22,-.22,.10),vec3(.69,.45,.57)),.42);
}
vec3 heroDrift(vec3 p){
 return p-vec3((.057+.023*p.y)*uCycle.x,.049*uCycle.y+.047*p.x*uCycle.x,.060*uCycle.y-.035*p.y*uCycle.x);
}
float heroMacro(vec3 p){
 return heroBody(heroDrift(p));
}
float heroLiquid(vec3 p,float t,float phase){
 float a=t*.112199737628,si=uCycle.x,co=uCycle.y;
 vec3 q=heroDrift(p);
 const vec3 center=vec3(.19,-.12,.018);
 float shrink=mix(.95,.86,phase);
 vec3 b=(q-center)/shrink+center;
 b+=vec3(.15*b.y*b.z, .16*b.x*b.z+.065*b.x, -.12*b.x*b.y);
 float fold=.111*sin(3.8*b.x+2.1*b.z+2.*a)*sin(3.1*b.y-2.6*b.z-a);
 float capillary=.018*sin(12.1*b.y+8.4*b.z-5.*a)*sin(9.5*b.x-3.*a);
 float d=shrink*(heroBody(b)+fold+capillary);
 if(d<-.20)return d; // Orbiting droplets cannot change the interior sign here.
 d=heroSmin(d,length(q-vec3(1.66+.31*co,-.27+.29*si,.42+.15*si))-(.136+.018*si),.17);
 d=heroSmin(d,length(q-vec3(-1.72-.28*si,.18+.19*co,.25-.23*co))-(.112-.012*co),.16);
 d=heroSmin(d,length(q-vec3(.52+.35*si,.89+.23*co,-.46+.16*si))-(.128+.016*si),.15);
 d=heroSmin(d,length(q-vec3(-.66+.25*co,-.70+.25*si,.32-.32*co))-(.106+.021*co),.15);
 return heroSmin(d,length(q-vec3(1.34-.28*co,.56-.20*si,-.65-.14*co))-(.096+.013*si),.14);
}
vec3 heroNormal(vec3 p,float phase){
 const vec3 a=vec3(1.,-1.,-1.),b=vec3(-1.,-1.,1.),c=vec3(-1.,1.,-1.),d=vec3(1.,1.,1.);
 const float e=.0025;
 vec3 g=a*heroLiquid(p+e*a,uTime,phase)+b*heroLiquid(p+e*b,uTime,phase)+c*heroLiquid(p+e*c,uTime,phase)+d*heroLiquid(p+e*d,uTime,phase);
 float m=dot(g,g);return m>1e-12?g*inversesqrt(m):vec3(0.,1.,0.);
}

// Nubis-inspired procedural gradient/cellular erosion; no density textures.
vec3 heroCldHash(vec3 p){
 p=fract(p*vec3(.1043,.1087,.0973));
 p+=dot(p,p.yzx+31.19);
 return fract((p.xxy+p.yzz)*p.zyx);
}
vec3 heroCldWarp(vec3 p){
 float t=uTime*(6.28318530718/56.);
 vec3 v=cos(vec3(1.23*p.y+.81*p.z+t,1.16*p.z+.70*p.x-2.*t,1.30*p.x+.78*p.y+t+.71));
 vec3 curl=vec3(.78*v.z-1.16*v.y,.81*v.x-1.30*v.z,.70*v.y-1.23*v.x);
 return p+.126*curl+.086*vec3(cos(t),sin(t),sin(2.*t));
}
float heroCldPW(vec3 p){
 vec3 i=floor(p),f=fract(p);
 vec3 w=f*f*f*(f*(6.*f-15.)+10.);
 float per=0.,dist2=4.;
 // Bounded 8-corner Worley approximation, mixed with quintic gradient noise.
 for(int j=0;j<8;j++){
  vec3 c=vec3(float(j&1),float((j>>1)&1),float(j>>2));
  vec3 h=heroCldHash(i+c),g=2.*h-1.,d=f-c;
  vec3 mixW=mix(1.-w,w,c);
  per+=dot(g,d)*mixW.x*mixW.y*mixW.z;
  vec3 b=d-.34*(h-.5);
  dist2=min(dist2,dot(b,b));
 }
 float cells=1.-clamp(sqrt(dist2)*.92,0.,1.);
 float gradient=clamp(.55+.83*per,0.,1.);
 float low=.10+.43*(1.-cells);
 return mix(clamp((gradient-low)/(1.-low),0.,1.),cells,.34);
}
float heroCoarse(vec3 p){
 float t=uTime*(6.28318530718/56.);
 return .5+.28*sin(dot(p,vec3(2.7,1.48,-1.97))+t)*cos(dot(p,vec3(-.74,2.66,1.48))-2.*t)
          +.18*sin(dot(p,vec3(5.3,-3.3,3.1))+t+.6);
}
float heroLocalPhase(vec3 p,float coarse){
 return clamp(uPhase*1.45-.22+(.28-p.y*.22)-coarse*.26,0.,1.);
}
float heroDensity(vec3 p,float coarse,float d){
 if(d>.30)return 0.;
 vec3 q=heroCldWarp(p)*vec3(2.06,2.38,2.24)+vec3(13.7,2.9,-7.4);
 float f=.49+.12*(coarse-.5);
 if(d>-.35){
  float edge=.57*heroCldPW(q)+.29*heroCldPW(q*2.07+vec3(9.24,-4.51,3.97));
  if(uQuality>0)edge+=.14*heroCldPW(q*4.36+vec3(-3.4,17.2,9.1));
  else edge+=.069;
  f=mix(f,edge,smoothstep(-.35,-.23,d));
 }
 float erosion=(f-.43)*mix(.87,.55,uPhase)+.085*(coarse-.5);
 float shell=smoothstep(.018,.245,-d+erosion);
 float bulk=smoothstep(.08,.51,-d+.085*(coarse-.50));
 // Taper to zero before the proxy's boundary, including when the object is rotated.
 vec3 soft=1.-smoothstep(vec3(1.98,1.18,1.07),vec3(2.29,1.44,1.34),abs(p));
 return 2.85*max(shell*(.45+.90*f),bulk*.79)*soft.x*soft.y*soft.z;
}
float heroShadowDensity(vec3 p){
 if(any(greaterThan(abs(p),vec3(2.29,1.44,1.34))))return 0.;
 vec3 q=heroDrift(p);
 float d=heroEll(q,vec3(.57,.00,-.04),vec3(1.16,.87,.84));
 d=heroSmin(d,heroEll(q,vec3(.70,.47,-.13),vec3(.76,.61,.65)),.38);
 d=heroSmin(d,heroEll(q,vec3(-.64,.40,.04),vec3(1.15,.62,.55)),.37);
 float coarse=heroCoarse(p);
 float vapor=uPhase<=.0001?1.:(1.-smoothstep(.35,.92,heroLocalPhase(p,coarse)));
 return smoothstep(-.065,.43,-d+.17*(coarse-.5))*(2.15+.68*coarse)*vapor;
}
float heroCldHG(float c,float g){
 float k=max(.04,1.+g*g-2.*g*c);
 return (1.-g*g)/(k*sqrt(k));
}
vec3 heroScatter(vec3 p,vec3 ray,float density){
 vec3 key=normalize(vec3(-.48+.21*uLightShift.x,.68+.16*uLightShift.y,-.53));
 int n=uQuality>0?4:2;
 float ds=(1.12+.23*clamp(p.y+.22,0.,1.))/float(n);
 float tau=0.;
 for(int j=0;j<4;j++){
  if(j>=n)break;
  tau+=heroShadowDensity(p+key*((float(j)+.63)*ds))*ds;
 }
 float beer=exp(-tau),powder=1.-exp(-2.*tau);
 float t0=beer*mix(1.,1.85*powder,.65);
 float t1=.38*exp(-.48*tau),t2=.19*exp(-.22*tau);
 float phase=mix(heroCldHG(dot(ray,key),.72),heroCldHG(dot(ray,key),-.25),.30);
 float above=smoothstep(-.85,1.04,p.y);
 vec3 deep=vec3(.00243,.00651,.01938),mid=vec3(.0152,.0578,.1470);
 vec3 crest=vec3(.7913,.8963,1.),warm=vec3(.8879,.6654,.3864);
 vec3 sky=mix(deep,mid,.18+.75*above)*(.62+.58*(t1+t2));
 float exposed=smoothstep(.20,.95,beer)*smoothstep(-.62,.81,p.y+.11*p.x);
 vec3 sun=mix(crest,warm,.05+.27*exposed);
 float directional=.25+.75*min(phase,3.);
 float edge=1.-smoothstep(.48,2.18,density);
 return sky+sun*(1.08*t0*directional+(.13+.17*edge)*t1+.105*t2)*(.55+.45*above);
}

float hgPanel(vec3 d,vec3 a,vec2 size){
 vec3 right=normalize(cross(vec3(0.,1.,0.),a)),up=cross(a,right);
 float f=dot(d,a);
 vec2 x=abs(vec2(dot(d,right),dot(d,up)))/(size*max(.05,f));
 return step(.001,f)*(1.-smoothstep(.77,1.12,max(x.x,x.y)));
}
vec3 hgStudio(vec3 d){
 vec2 s=clamp(uLightShift,vec2(-1.),vec2(1.));
 vec3 key=normalize(vec3(-.48+.13*s.x,.62+.10*s.y,.62));
 vec3 rim=normalize(vec3(.53+.10*s.x,.38+.10*s.y,-.72));
 vec3 fill=normalize(vec3(.71+.08*s.x,-.19+.10*s.y,.58));
 vec3 sky=mix(vec3(.012,.031,.055),vec3(.044,.095,.153),smoothstep(-.50,.58,d.y));
 sky+=vec3(.093,.164,.225)*pow(max(0.,dot(d,key)),4.);
 return sky+vec3(3.7,3.4,2.97)*hgPanel(d,key,vec2(.43,.19))
           +vec3(2.62,1.85,1.11)*hgPanel(d,rim,vec2(.12,.56))
           +vec3(.59,1.47,1.93)*hgPanel(d,fill,vec2(.24,.58));
}
float hgFresnel(float ci,float eta){
 ci=clamp(ci,.0001,1.);
 float t2=eta*eta*(1.-ci*ci);
 if(t2>=1.)return 1.;
 float ct=sqrt(max(0.,1.-t2));
 float s=(eta*ci-ct)/(eta*ci+ct),p=(ci-eta*ct)/(ci+eta*ct);
 return .5*(s*s+p*p);
}
bool hgExit(vec3 p,vec3 d,float phase,out float depth){
 float lo=0.,flo=heroLiquid(p,uTime,phase);
 depth=.028;
 if(flo>=0.)return false;
 int budget=uQuality==0?7:9;
 for(int j=0;j<9;j++){
  if(j>=budget)break;
  float hi=lo+max(.036+.028*float(j),min(.53,abs(flo)*.75));
  float fhi=heroLiquid(p+d*hi,uTime,phase);
  if(fhi>=0.){
   for(int k=0;k<3;k++){
    float m=(lo+hi)*.5,fm=heroLiquid(p+d*m,uTime,phase);
    if(fm<0.){lo=m;flo=fm;}else{hi=m;fhi=fm;}
   }
   depth=mix(lo,hi,clamp(-flo/max(1.e-7,fhi-flo),0.,1.));
   return true;
  }
  lo=hi;flo=fhi;
 }
 depth=clamp(lo,.028,2.8);return false;
}
vec3 hgThrough(vec3 d,vec3 exitN,float ior,float lenRay,vec3 sigma){
 float f=hgFresnel(-dot(d,exitN),ior);
 vec3 outD=refract(d,exitN,ior),bounce=reflect(d,exitN);
 vec3 bounced=hgStudio(bounce)*exp(-sigma*(lenRay+.24))*.72;
 if(dot(outD,outD)<1.e-6)return bounced;
 return mix(hgStudio(outD)*exp(-sigma*lenRay),bounced,f);
}
vec3 heroGlass(vec3 p,vec3 n,vec3 ray,float phase){
 const float ior=1.333;
 if(dot(n,ray)>0.)n=-n;
 vec3 r=reflect(ray,n);
 float f=hgFresnel(-dot(n,ray),1./ior);
 vec3 gIn=refract(ray,n,1./ior),start=p-n*.008+gIn*.002;
 float chord;
 bool hit=hgExit(start,gIn,phase,chord);
 vec3 sigma=vec3(1.59,.52,.21),transmitted;
 if(hit){
  vec3 exitN=heroNormal(start+gIn*chord,phase);
  if(dot(gIn,exitN)>0.)exitN=-exitN;
  transmitted=hgThrough(gIn,exitN,1.334,chord,sigma);
  if(uQuality!=0){
   vec3 redT=hgThrough(refract(ray,n,1./1.326),exitN,1.326,chord,sigma);
   vec3 blueT=hgThrough(refract(ray,n,1./1.346),exitN,1.346,chord,sigma);
   transmitted=mix(transmitted,vec3(redT.r,transmitted.g,blueT.b),.60);
  }
 }else transmitted=hgStudio(gIn)*exp(-sigma*chord)*.72;
 return (1.-f)*transmitted+f*hgStudio(r);
}

float heroIGN(vec2 pixel){
 return fract(52.9829189*fract(dot(pixel,vec2(.06711056,.00583715))));
}
float heroEntry(vec3 ro,vec3 rd,float lo,float hi,float a,float b,float phase){
 int n=uQuality>0?4:3;
 for(int j=0;j<4;j++){
  if(j>=n)break;
  float m=(lo+hi)*.5,f=heroLiquid(ro+rd*m,uTime,phase);
  if(f>0.){lo=m;a=f;}else{hi=m;b=f;}
 }
 return mix(lo,hi,clamp(a/max(a-b,1.e-7),0.,1.));
}
void main(){
 vec3 rd=normalize(vLocal-vEye);
 vec3 sg=mix(vec3(-1.),vec3(1.),greaterThanEqual(rd,vec3(0.)));
 vec3 iv=sg/max(abs(rd),vec3(1.e-6));
 vec3 nearT=(-heroExtent-vEye)*iv,farT=(heroExtent-vEye)*iv;
 vec3 lo=min(nearT,farT),hi=max(nearT,farT);
 float enter=max(0.,max(lo.x,max(lo.y,lo.z)));
 float exitRay=min(hi.x,min(hi.y,hi.z));
 if(exitRay<=enter)discard;
 bool hasCloud=uPhase<.9999,hasLiquid=uPhase>.0001;
 int count=uQuality>0?40:24;
 float baseStep=(exitRay-enter)/float(count);
 float jitter=.19+.62*heroIGN(gl_FragCoord.xy);
 float t=enter+baseStep*jitter,previousT=enter;
 float lastD=1.;
 bool liquidHit=false;
 vec3 accum=vec3(0.);
 float T=1.;
 for(int i=0;i<40;i++){
  if(i>=count||t>exitRay||T<.008)break;
  vec3 p=vEye+rd*t;
  float macro=hasCloud?heroMacro(p):-1.;
  if(hasCloud&&!hasLiquid&&macro>.35){
   // Conservative distance; no FBM or shadow samples in empty space.
   t+=max(baseStep,min(1.90*baseStep,.58*(macro-.19)));
   continue;
  }
  float coarse=hasCloud?heroCoarse(p):.5;
  float local=hasLiquid?(hasCloud?heroLocalPhase(p,coarse):1.):0.;
  float alphaVapor=0.;
  vec3 scatter=vec3(0.);
  if(hasCloud&&macro<.30){
   float vapor=hasLiquid?(1.-smoothstep(.35,.92,local)):1.;
   float rho=heroDensity(p,coarse,macro)*vapor;
   if(rho>.019){
    alphaVapor=1.-exp(-rho*baseStep);
    scatter=heroScatter(p,rd,rho);
   }
  }
  if(hasLiquid&&!liquidHit){
   float d=heroLiquid(p,uTime,uPhase);
   if(lastD>0.&&d<=0.&&local>.30){
    float s=heroEntry(vEye,rd,previousT,t,lastD,d,uPhase);
    vec3 hit=vEye+rd*s;
    float phase=hasCloud?heroLocalPhase(hit,heroCoarse(hit)):1.;
    float opacity=smoothstep(.30,.80,phase);
    if(opacity>.002){
     float vaporFront=1.-pow(max(.0001,1.-alphaVapor),clamp((s-previousT)/baseStep,0.,1.));
     accum+=T*vaporFront*scatter; T*=1.-vaporFront;
     alphaVapor=1.-(1.-alphaVapor)/max(.0001,1.-vaporFront);
     accum+=T*opacity*heroGlass(hit,heroNormal(hit,uPhase),rd,uPhase);
     T*=1.-opacity;liquidHit=true;
    }
   }
   lastD=d;previousT=t;
  }
  accum+=T*alphaVapor*scatter;T*=1.-alphaVapor;
  t+=baseStep;
 }
 float alpha=1.-T;
 if(alpha<.008)discard;
 // Integrate in scene-linear radiance, then let Three apply the renderer's ACES
 // and output color space to a straight-alpha color (one transparent draw).
 gl_FragColor=vec4(accum/max(alpha,.001),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}

`;

export function createCloudLiquidHero(){
 const root=new Group();
 root.name='Matter / cloud and liquid sculpture';
 const geometry=new BoxGeometry(4.6,2.9,2.7);
 const light=new Vector2(),cycle=new Vector2(0,1);
 const material=new ShaderMaterial({
  vertexShader,fragmentShader,side:BackSide,transparent:true,depthWrite:false,
  uniforms:{uTime:{value:0},uPhase:{value:0},uQuality:{value:1},
   uLightShift:{value:light},uCycle:{value:cycle}},
 });
 const mesh=new Mesh(geometry,material);
 mesh.name='One analytic phase field';
 root.add(mesh);
 let disposed=false;
 return {root,
  update(t:number,phase:number,q:0|1,x=0,y=0){
   if(disposed)return;
   root.visible=true;
   const a=t*Math.PI*2/56;
   cycle.set(Math.sin(a),Math.cos(a));
   light.set(x,y);
   material.uniforms.uTime.value=t;
   material.uniforms.uPhase.value=phase;
   material.uniforms.uQuality.value=q;
  },
  dispose(){
   if(disposed)return;
   disposed=true;root.visible=false;root.clear();geometry.dispose();material.dispose();
  },
 };
}
