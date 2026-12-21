import { BackSide,BoxGeometry,Color,Mesh,ShaderMaterial } from 'three';

const vertexShader=`
varying vec3 vLocal,vEye;
void main(){
 vLocal=position;vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
varying vec3 vLocal,vEye;
uniform float uTime,uDensity,uCharge;
uniform int uSteps;
uniform vec3 uUmber,uAmber,uLight,uChargeLight;
const vec3 limits=vec3(1.32,1.05,1.0);
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){
 vec3 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float a=mix(hash3(q),hash3(q+vec3(1,0,0)),f.x),b=mix(hash3(q+vec3(0,1,0)),hash3(q+vec3(1,1,0)),f.x);
 float c=mix(hash3(q+vec3(0,0,1)),hash3(q+vec3(1,0,1)),f.x),d=mix(hash3(q+vec3(0,1,1)),hash3(q+vec3(1,1,1)),f.x);
 return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);
}
float puffs(vec3 p,float tick,out float detail){
 vec3 q=p;
 q.y-=.20*p.x+.23*sin(2.65*p.x+p.z*1.9-tick);
 q.z-=.26*sin(q.y*3.2+p.x*2.1+tick*.65);
 vec3 wind=vec3(tick*.17,-tick*.19,tick*.13);
 float n=noise3(q*vec3(3.4,4.,4.8)+wind);
 detail=noise3((q+vec3(.24,-.24,.14)*(n-.5))*vec3(8.5,10.4,11.5)-wind*1.8);
 vec3 a=(q-vec3(-.35,-.16,.03))*vec3(1.65,2.33,2.69);
 vec3 b=(q-vec3(.42,.24,-.11))*vec3(1.88,2.72,3.09);
 vec3 c=(q-vec3(-.13,.15,.18))*vec3(2.3,2.07,2.66);
 float broad=.85*exp(-dot(a,a))+.75*exp(-dot(b,b))+.43*exp(-dot(c,c));
 float band=q.y-.08-.085*sin(q.x*6.1-tick);
 float veil=exp(-10.8*band*band-2.8*q.z*q.z-1.16*q.x*q.x)*.32;
 vec3 fade=1.-smoothstep(vec3(.60),vec3(.98),abs(p)/limits);
 return (broad+veil)*smoothstep(.28,.74,.53*n+.47*detail)*fade.x*fade.y*fade.z;
}
void main(){
 if(uDensity<=.0001)discard;
 vec3 rd=normalize(vLocal-vEye),sgn=sign(rd);
 vec3 d=sgn*max(abs(rd),vec3(.0001))+(1.-abs(sgn))*.0001;
 vec3 a=(-limits-vEye)/d,b=(limits-vEye)/d,n=min(a,b),f=max(a,b);
 float start=max(0.,max(max(n.x,n.y),n.z)),span=min(min(f.x,f.y),f.z)-start;
 if(span<=0.)discard;
 float stepLen=span/float(uSteps),through=1.,tick=uTime*.65;
 vec3 color=vec3(0.);
 for(int i=0;i<28;i++){
   if(i>=uSteps||through<.026)break;
   vec3 p=vEye+rd*(start+(float(i)+.5)*stepLen);
   float fibre;
   float density=puffs(p,tick,fibre);
   float alpha=1.-exp(-density*uDensity*stepLen*5.8);
   float light=smoothstep(.19,.75,clamp(.54+.36*p.y+.22*p.x-.18*p.z,0.,1.))*(.36+.64*fibre);
   vec3 tint=mix(mix(uUmber,uAmber,light),uLight,pow(light,2.45)*.65);
   float arc=p.y+.40*p.x+.08*sin(p.x*5.+tick*1.7)-.05;
   float dist=arc*arc+(p.z-.07)*(p.z-.07)*2.4;
   float flare=exp(-10.*dist-1.40*p.x*p.x)*uCharge*(.65+.35*fibre);
   tint+=mix(uAmber,uChargeLight,.63)*flare*1.65;
   color+=through*alpha*tint;
   through*=1.-alpha;
 }
 float alpha=1.-through;
 if(alpha<.003)discard;
 // Three composites straight alpha; integrate emission front-to-back first.
 gl_FragColor=vec4(color/max(alpha,.003),alpha);
 #include <colorspace_fragment>
}`;

export function createMatterCloud(){
 const geometry=new BoxGeometry(2.64,2.1,2);
 const uniforms={uTime:{value:0},uDensity:{value:0},uCharge:{value:0},uSteps:{value:18},
  uUmber:{value:new Color('#372242')},uAmber:{value:new Color('#c36c45')},uLight:{value:new Color('#ffe4be')},
  uChargeLight:{value:new Color('#b4a1ff')}};
 const material=new ShaderMaterial({uniforms,vertexShader,fragmentShader,side:BackSide,transparent:true,depthWrite:false,toneMapped:false});
 const root=new Mesh(geometry,material);root.name='Matter / inhomogeneous cloud';root.renderOrder=12;root.visible=false;
 return {root,update(t:number,density:number,charge:number,quality:0|1){
  uniforms.uTime.value=t;uniforms.uDensity.value=density;uniforms.uCharge.value=charge;
  uniforms.uSteps.value=quality?28:18;root.visible=density>.002;
 },dispose(){geometry.dispose();material.dispose();}};
}
