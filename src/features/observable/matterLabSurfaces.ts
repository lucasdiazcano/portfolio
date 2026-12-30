import { Color, Group, Mesh, MeshPhysicalMaterial, SphereGeometry, PlaneGeometry, ShaderMaterial, BufferGeometry, Float32BufferAttribute } from 'three';

/** A bounded Rayleigh-Plateau-inspired filament. The texture-free surface uses
 * a longitudinal area perturbation, so the volume integral is constant over
 * whole wavelengths (before the artistic centerline curvature). No breakup
 * or nonlinear CFD claim. Independent optional laboratory prototype.
 */
const taper=(u:number)=>{const a=Math.min(1,Math.max(0,u/.12)),b=Math.min(1,Math.max(0,(1-u)/.12));return Math.sin(a*Math.PI/2)*Math.sin(b*Math.PI/2);};
let taperArea=0,taperCos=0,taperSin=0;
for(let i=0;i<2048;i++){const u=(i+.5)/2048,v=taper(u)/2048;taperArea+=v;taperCos+=v*Math.cos(4*Math.PI*u);taperSin+=v*Math.sin(4*Math.PI*u);}
export function filamentMode(t:number){
 const amplitude=.12+.58*(.5-.5*Math.cos(.32*t)),phase=.85*t;
 const area=taperArea+amplitude*(taperCos*Math.cos(phase)+taperSin*Math.sin(phase));
 return {amplitude,scale:Math.sqrt(taperArea/area)};
}
export type FilamentComparisonReading={ior:number;dropletIor:number;grid:boolean;time:number;amplitude:number;scale:number};
export function createFilamentLab(){
 const root=new Group(),geo=new BufferGeometry();
 const positions:number[]=[],uv:number[]=[],indices:number[]=[];
 const axial=96,radial=48;
 // Duplicate the seam deliberately to keep the longitudinal parameter exact.
 for(let i=0;i<=axial;i++)for(let j=0;j<=radial;j++){
   const u=(1-Math.cos(Math.PI*i/axial))*.5,v=j/radial,theta=2*Math.PI*v;
   positions.push(2*u-1,Math.cos(theta),Math.sin(theta));uv.push(u,v);
   if(i<axial&&j<radial){const a=i*(radial+1)+j,b=a+radial+1;indices.push(a,a+1,b,a+1,b+1,b);}
 }
 geo.setAttribute('position',new Float32BufferAttribute(positions,3));
 geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
 geo.setAttribute('normal',new Float32BufferAttribute(positions,3));geo.setIndex(indices);
 const uniforms={uT:{value:0},uAmplitude:{value:.0},uVolumeScale:{value:1}};
 const mat=new MeshPhysicalMaterial({color:'#ffffff',metalness:0,roughness:.025,transmission:1,
   thickness:1.7,ior:1.333,attenuationColor:new Color('#eafaff'),attenuationDistance:5.2,envMapIntensity:3,specularIntensity:1});
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
uniform float uT,uAmplitude,uVolumeScale;
vec3 thread(float u,float theta){
 float x=(u-.5)*3.65;
 float c=sin(clamp(u/.12,0.,1.)*1.5707963)*sin(clamp((1.-u)/.12,0.,1.)*1.5707963);
 float r=.52*sqrt(max(.03,1.0+uAmplitude*cos(12.56637*u-.85*uT)))*sqrt(c)*uVolumeScale;
 float y=.52*sin(5.3*u+.32*uT)+.18*sin(11.*u-.42*uT);
 float z=.46*cos(6.28318*u+.25*uT);
 return vec3(x,y+r*cos(theta),z+r*sin(theta));
}
`).replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
vec2 uvT=vec2(uv.x,uv.y*6.2831853);
vec3 du=thread(min(.9999,uvT.x+.001),uvT.y)-thread(max(.0001,uvT.x-.001),uvT.y);
vec3 dv=thread(uvT.x,uvT.y+.002)-thread(uvT.x,uvT.y-.002);
objectNormal=uvT.x<.00001?vec3(-1.,0.,0.):uvT.x>.99999?vec3(1.,0.,0.):normalize(cross(dv,du));
`).replace('#include <begin_vertex>',`#include <begin_vertex>
transformed=thread(uvT.x,uvT.y);
`);
 };
 mat.customProgramCacheKey=()=> 'lab-capillary-filament-v1';
 const mesh=new Mesh(geo,mat);mesh.frustumCulled=false;root.add(mesh);
 const dropletGeo=new SphereGeometry(1,36,24);
 const dropletMat=new MeshPhysicalMaterial({color:'#ffffff',roughness:.018,transmission:1,ior:1.333,thickness:.32,attenuationColor:'#d8efff',attenuationDistance:4,envMapIntensity:2.2});
 const drops=Array.from({length:6},(_,i)=>{
   const q=new Mesh(dropletGeo,dropletMat);q.scale.setScalar(.071+.025*(i%3));root.add(q);return q;
 });
 // Luminous marker behind the thread, visible through the actual refractive
 // surface. Soft-edge geometry avoids a hard rectangular visual border.
 const planeGeo=new PlaneGeometry(14,12);
 const calibration={value:0};
 const planeMat=new ShaderMaterial({uniforms:{uCalibration:calibration},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 vUv;uniform float uCalibration;void main(){
 if(uCalibration>.5){
   vec2 physical=(vUv-.5)*vec2(14.,12.);
   vec2 d=abs(fract(physical/.6+.5)-.5)*.6;
   vec2 aa=max(fwidth(physical),vec2(.0001));
   vec2 line=1.-smoothstep(vec2(.012),vec2(.012)+aa,d);
   float fine=max(line.x,line.y);
   vec2 axis=1.-smoothstep(vec2(.018),vec2(.018)+aa,abs(physical));
   vec3 ink=mix(vec3(.012,.035,.054),vec3(.25,.92,1.0),fine*.85);
   ink=mix(ink,vec3(.94,.65,.23),max(axis.x,axis.y));
   gl_FragColor=vec4(ink,1.);
 }else{
 vec2 p=(vUv-.5)*4.8;float edge=1.-smoothstep(.45,1.4,length(p));
 float b1=exp(-pow((p.x+.7*p.y-.2)/.055,2.0));
 float b2=exp(-pow((p.x-.8*p.y+.2)/.035,2.0));
 float fringe=exp(-pow((p.x+.7*p.y-.30)/.009,2.0));
 float wave=exp(-pow((p.x-.8*p.y+.32)/.009,2.0));
 float grid=pow(max(0.,cos(34.*(p.x+.7*p.y))),24.)*pow(max(0.,cos(34.*(p.x-.8*p.y))),24.);
 vec3 ink=vec3(.003,.008,.016)+edge*(vec3(.004,.014,.034)+b1*vec3(.17,.54,1.15)+b2*vec3(.70,.29,.07)+fringe*vec3(.42,1.3,1.8)+wave*vec3(1.4,.7,.21)+grid*vec3(.12,.35,.55));
 gl_FragColor=vec4(ink,1.);
 }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const plane=new Mesh(planeGeo,planeMat);plane.position.z=-2.8;const backdrop=new Group();backdrop.add(plane);
 const setComparison=(ior?:number)=>{
   const active=ior!==undefined&&Number.isFinite(ior)&&ior>=1&&ior<=1.6;
   const n=active?ior!:1.333;if(mat.ior!==n)mat.ior=n;if(dropletMat.ior!==n)dropletMat.ior=n;calibration.value=active?1:0;
 };
 const reading=():FilamentComparisonReading|undefined=>calibration.value===1?{ior:mat.ior,dropletIor:dropletMat.ior,grid:true,time:uniforms.uT.value,amplitude:uniforms.uAmplitude.value,scale:uniforms.uVolumeScale.value}:undefined;
 return {root,backdrop,setComparison,reading,update(t:number){
  const mode=filamentMode(t);uniforms.uT.value=t;uniforms.uAmplitude.value=mode.amplitude;uniforms.uVolumeScale.value=mode.scale;
  drops.forEach((drop,i)=>{const a=i*2.399963+.22*t,sign=i%2===0?-1:1;drop.position.set(sign*(1.40+.26*Math.sin(a)),.94*Math.sin(a),.55*Math.cos(a));drop.scale.y=drop.scale.x*(1+.13*Math.sin(1.9*t+i));});
 },dispose(){geo.dispose();mat.dispose();planeGeo.dispose();planeMat.dispose();dropletGeo.dispose();dropletMat.dispose();root.clear();backdrop.clear();}};
}
