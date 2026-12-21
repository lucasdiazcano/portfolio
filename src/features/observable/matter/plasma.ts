import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from 'three';
import { seededMatter } from './cycle';

export function createMatterPlasma(){
 const r=seededMatter(0xae40811);
 const xyz:number[]=[], edge:number[]=[], width:number[]=[], energy:number[]=[], age:number[]=[], tangent:number[]=[];
 const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
 function segment(p:Vector3,q:Vector3,reach:number,power:number,base:number){
  const d=q.clone().sub(p).normalize();
  for(const [x,s,offset] of [[p,-1,0],[p,1,0],[q,-1,1],[p,1,0],[q,1,1],[q,-1,1]] as const){
    xyz.push(x.x,x.y,x.z);edge.push(s);width.push(reach);energy.push(power);
    age.push(base+offset*.032);tangent.push(d.x,d.y,d.z);
  }
 }
 function branch(p:Vector3,q:Vector3,steps:number,power:number,start:number,split:boolean){
  const points=[p];
  for(let i=1;i<steps;i++){
    const z=i/steps;
    const n=p.clone().lerp(q,z);const a=Math.sin(Math.PI*z)*power;
    n.x+=(r()-.5)*.16*a;n.y+=(r()-.5)*.31*a;n.z+=(r()-.5)*.25*a;
    points.push(n);
  }
  points.push(q);
  for(let i=1;i<=steps;i++){
   const dt=start+i/steps*.64;
   segment(points[i-1],points[i],(split?.061:.052)*power,power,dt);
   if(split&&i<steps-1&&i>1&&i%2===0){
    const at=points[i],up=(i%2?1:-1);
    const to=at.clone().add(v(.23+r()*.38,up*(.29+r()*.45)*(1-.41*i/steps),(r()-.5)*.79));
    branch(at,to,5+Math.floor(r()*4),power*.63,dt*.7,false);
   }
  }
 }
 branch(v(-1.31,.62,-.13),v(1.25,-.48,.11),24,1.,0,true);
 branch(v(-.72,.32,-.02),v(.28,-.82,.27),13,.57,.14,true);
 branch(v(-.31,.24,-.09),v(.73,.67,-.40),13,.51,.26,false);
 const g=new BufferGeometry();
 g.setAttribute('position',new Float32BufferAttribute(xyz,3));
 g.setAttribute('aSide',new Float32BufferAttribute(edge,1));g.setAttribute('aWidth',new Float32BufferAttribute(width,1));
 g.setAttribute('aPower',new Float32BufferAttribute(energy,1));g.setAttribute('aAge',new Float32BufferAttribute(age,1));
 g.setAttribute('aDirection',new Float32BufferAttribute(tangent,3));
 const m=new ShaderMaterial({side:DoubleSide,transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,
  uniforms:{uTime:{value:0},uCharge:{value:0},uFront:{value:0}},
  vertexShader:`
   attribute float aSide,aWidth,aPower,aAge;attribute vec3 aDirection;
   uniform float uTime;varying float vSide,vPower,vAge;
   void main(){
    vec3 p=position;
    p.y+=.022*sin(p.x*7.+uTime*4.)+.015*sin(p.x*18.5-p.z*3.+uTime*6.);
    vec4 pView=modelViewMatrix*vec4(p,1.);
    vec3 axis=normalize(mat3(modelViewMatrix)*aDirection);
    vec3 perp=normalize(cross(axis,normalize(-pView.xyz))+vec3(.00001));
    pView.xyz+=perp*aWidth*aSide;
    vSide=aSide;vPower=aPower;vAge=aAge;gl_Position=projectionMatrix*pView;
   }`,
  fragmentShader:`
   varying float vSide,vPower,vAge;uniform float uTime,uCharge,uFront;
   void main(){
    float d=abs(vSide);
    float core=exp(-d*d*120.),veil=exp(-d*d*11.);
    float front=smoothstep(vAge-.085,vAge+.025,uFront);
    float pulse=.60+.40*pow(.5+.5*sin(uTime*6.-vAge*8.),3.);
    vec3 violet=vec3(.42,.11,1.0),white=vec3(1.,.92,.86);
    vec3 col=mix(violet,white,core);
    float a=(core*1.16+veil*.30)*pow(vPower,1.12)*uCharge*pulse*front;
    if(a<.004)discard;
    gl_FragColor=vec4(col,a);
    #include <colorspace_fragment>
   }`,
 });
 const root=new Mesh(g,m);root.name='Matter / violet discharge';root.renderOrder=20;root.frustumCulled=false;root.visible=false;
 return {root,update(t:number,charge:number){
  root.visible=charge>.02;m.uniforms.uTime.value=t;m.uniforms.uCharge.value=charge;
  m.uniforms.uFront.value=Math.min(1.1,Math.max(0,(t-10.24)*.95));
 },dispose(){g.dispose();m.dispose();}};
}
