import {
  BoxGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, EdgesGeometry, ExtrudeGeometry, Group,
  InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, ShaderMaterial, Shape, Vector3,
  type BufferGeometry, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detectorSpectrum, prismVertices, silicaIndex, tracePrism, SPECTRAL_BANDS, SPECTRAL_COLORS } from './prismOptics';

const CM_TO_SCENE=.65;
const gradientVS='varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

const brushedSteel=(color:string)=>{
 const mat=new MeshStandardMaterial({color,metalness:.86,roughness:.36});
 mat.onBeforeCompile=(shader)=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 metalPos;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nmetalPos=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 metalPos;')
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float r=sin(540.*metalPos.z+6.*sin(7.*metalPos.x));float grain=.5+.5*r;
      roughnessFactor*=.90+.20*grain;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=.95+.05*sin(540.*metalPos.z+6.*sin(7.*metalPos.x));`);
  };
 mat.customProgramCacheKey=()=> 'prisma-brushed-steel-v1';return mat;
};

export function createPrismSpectrometer(){
  const root=new Group(),bench=new Group(),backdrop=new Group();
  bench.scale.setScalar(CM_TO_SCENE);bench.position.set(-.44,.28,0);root.add(bench);
  const geometries=new Set<BufferGeometry>(),materials=new Set<Material>();
  const keepG=<T extends BufferGeometry>(g:T)=>{geometries.add(g);return g;};
  const keepM=<T extends Material>(m:T)=>{materials.add(m);return m;};
  const graphite=keepM(new MeshStandardMaterial({color:'#19232f',metalness:.87,roughness:.34}));
  const steel=keepM(brushedSteel('#768b99'));
  const black=keepM(new MeshStandardMaterial({color:'#090f18',metalness:.72,roughness:.26}));
  const gold=keepM(new MeshStandardMaterial({color:'#c2a36f',metalness:.88,roughness:.28}));
  const ceramic=keepM(new MeshStandardMaterial({color:'#d9e7ed',metalness:.02,roughness:.68}));
  function box(w:number,h:number,d:number,p:[number,number,number],mat:Material,round=.025){
    const g=keepG(round>0?new RoundedBoxGeometry(w,h,d,2,Math.min(round,w/2,h/2,d/2)):new BoxGeometry(w,h,d));
    const m=new Mesh(g,mat);m.position.set(...p);bench.add(m);return m;
  }
  function cylinder(r:number,h:number,mat:Material,n=32){
    const m=new Mesh(keepG(new CylinderGeometry(r,r,h,n)),mat);bench.add(m);return m;
  }
  const pose=new Object3D();
  function instance(g:BufferGeometry,mat:Material,positions:readonly [number,number,number][],scale?:[number,number,number]){
    const mesh=new InstancedMesh(keepG(g),mat,positions.length);
    positions.forEach((p,i)=>{pose.position.set(...p);pose.rotation.set(0,0,0);pose.scale.set(...(scale??[1,1,1]));pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);});
    bench.add(mesh);return mesh;
  }
  // Low deck with two long precision milled guides, replaceable stop blocks and fasteners.
  box(7.85,.23,1.55,[.75,-1.80,0],graphite,.10);
  box(7.67,.065,1.36,[.75,-1.656,0],black,.028);
  box(7.43,.065,.28,[.75,-1.595,.46],steel,.024);
  box(7.43,.065,.28,[.75,-1.595,-.46],steel,.024);
  box(7.45,.016,.027,[.75,-1.55,.46],gold,.007);
  box(7.45,.016,.027,[.75,-1.55,-.46],gold,.007);
  for(const x of [-2.99,4.48])box(.34,.17,1.49,[x,-1.67,0],black,.038);
  const bolts:[number,number,number][]=[];
  const ticks:[number,number,number][]=[];
  for(let i=0;i<18;i++)for(const z of [-.46,.46])bolts.push([-2.7+i*.405,-1.543,z]);
  for(let i=0;i<45;i++)ticks.push([-2.79+i*.16,-1.616,.075]);
  instance(new CylinderGeometry(.037,.037,.023,12),black,bolts);
  instance(new BoxGeometry(.012,.007,.12),steel,ticks);
  // Central prism stage, micrometric wheel and gasket physically contacting glass.
  box(2.11,.14,1.02,[0,-.67,0],graphite,.055);
  box(1.92,.075,.88,[0,-.55,0],black,.022);
  box(.34,.92,.33,[0,-1.131,0],steel,.04);
  box(.91,.13,1.11,[0,-1.52,0],graphite,.035);
  const wheel=cylinder(.255,.13,black,48);wheel.rotation.x=Math.PI/2;wheel.position.set(0,-.82,.24);
  const ring=cylinder(.185,.016,gold,48);ring.rotation.x=Math.PI/2;ring.position.set(0,-.82,.312);
  const grips=new InstancedMesh(keepG(new BoxGeometry(.023,.032,.124)),steel,40);
  for(let i=0;i<40;i++){const a=i*Math.PI*2/40;pose.position.set(.254*Math.cos(a),-.82+.254*Math.sin(a),.24);pose.rotation.set(0,0,a);pose.scale.set(1,1,1);pose.updateMatrix();grips.setMatrixAt(i,pose.matrix);}bench.add(grips);
  // The deck never moves relative to the bench. Bake its rigid transforms
  // into four material batches; source/detector mounts remain separate.
  const staticByMaterial=new Map<Material,Mesh[]>();
  for(const n of bench.children){
    if(!(n instanceof Mesh)||n instanceof InstancedMesh||Array.isArray(n.material))continue;
    const group=staticByMaterial.get(n.material)??[];group.push(n);staticByMaterial.set(n.material,group);
  }
  for(const [mat,nodes] of staticByMaterial){
    if(nodes.length<2)continue;
    const pieces=nodes.map(node=>{
      node.updateMatrix();
      const g=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone();
      return g.applyMatrix4(node.matrix);
    });
    const merged=mergeGeometries(pieces,false);
    for(const p of pieces)p.dispose();
    if(!merged)continue;
    bench.add(new Mesh(keepG(merged),mat));
    for(const node of nodes){bench.remove(node);geometries.delete(node.geometry);node.geometry.dispose();}
  }
  const shape=new Shape();shape.moveTo(...prismVertices[0]);shape.lineTo(...prismVertices[1]);shape.lineTo(...prismVertices[2]);shape.closePath();
  const prismG=keepG(new ExtrudeGeometry(shape,{depth:1.08,bevelEnabled:true,bevelThickness:.034,bevelSize:.032,bevelSegments:4,steps:1}));prismG.translate(0,0,-.54);
  const glass=keepM(new MeshPhysicalMaterial({color:'#f6fdff',roughness:.022,transmission:1,ior:silicaIndex(550),thickness:.85,attenuationColor:'#dbefff',attenuationDistance:12,envMapIntensity:3.2,metalness:0,clearcoat:.28,clearcoatRoughness:.04}));
    const sideGlass=keepM(glass.clone());sideGlass.roughness=.052;sideGlass.clearcoatRoughness=.045;
  const prism=new Mesh(prismG,[glass,sideGlass]);bench.add(prism);
  // Fine silhouette aid for the beveled optical specimen, much less than
  // the beam intensity. Native glass remains fully transmissive.
  const outline=new LineSegments(keepG(new EdgesGeometry(prismG,35)),keepM(new LineBasicMaterial({color:'#9ad9f4',opacity:.16,transparent:true,depthWrite:false})));
  prism.add(outline);
  // Soft contact ambient shadow approximation on optical rail. It is static,
  // independent of ray math; no expensive shadow map.
  const shadowMat=keepM(new ShaderMaterial({vertexShader:gradientVS,fragmentShader:`varying vec2 st;void main(){
    vec2 p=(st-.5)*2.;float a=exp(-dot(p*vec2(1.25,2.4),p*vec2(1.25,2.4))*4.0);
    gl_FragColor=vec4(0.002,.004,.007,a*.65);
  }`,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  const contact=new Mesh(keepG(new PlaneGeometry(3,1.08)),shadowMat);
  contact.rotation.x=-Math.PI/2;contact.position.set(0,-1.62,0);bench.add(contact);
  // Independent softly lit room, not the hero backdrop or a generic stripe.
  const wallMat=keepM(new ShaderMaterial({vertexShader:gradientVS,fragmentShader:`varying vec2 st;void main(){
    vec2 p=(st-.5)*vec2(2.0,2.0);float v=exp(-dot(p*vec2(1.4,2.),p*vec2(1.4,2.))*1.8);
    float bounce=exp(-pow((p.x+.36)/.42,2.)-pow((p.y-.35)/.74,2.));
    float lightBox=exp(-pow((p.x-.02)/.37,6.)-pow((p.y-.25)/.65,4.));
    float softEdge=exp(-pow((p.x+.27)/.045,2.)-pow((p.y-.2)/.49,2.));
    float fine=pow(.5+.5*cos(86.*p.x),12.)*exp(-dot((p-vec2(-.02,.22))*vec2(2.9,2.8),(p-vec2(-.02,.22))*vec2(2.9,2.8))*3.);
    vec3 c=vec3(.002,.005,.011)+v*vec3(.009,.026,.047)+bounce*vec3(.008,.008,.006)+lightBox*vec3(.015,.039,.064)+softEdge*vec3(.032,.058,.088)+fine*vec3(.031,.05,.08);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`}));
  const wall=new Mesh(keepG(new PlaneGeometry(20,18)),wallMat);wall.position.z=-3.6;backdrop.add(wall);
  // Compact low frontal key near the reflection direction of the viewing
  // camera, specific to the optical fixture. It makes the polished bevel
  // catch real specular light without changing the analytic ray coordinates.
  const key=new DirectionalLight('#ebf6ff',1.8);key.position.set(2.4,-2.1,7.8);backdrop.add(key);
  const edgeKey=new DirectionalLight('#d5eaff',1.4);edgeKey.position.set(-3.6,4.8,2.2);backdrop.add(edgeKey);

  const floorMat=keepM(new ShaderMaterial({vertexShader:gradientVS,fragmentShader:`varying vec2 st;void main(){
    vec2 p=(st-.5)*2.;float fade=1.-smoothstep(.15,.95,length(p));
    vec3 tint=vec3(.008,.015,.026)+vec3(.004,.012,.018)*fade;
    float shadow=exp(-pow(p.x/.56,6.)-pow(p.y/.13,2.0));
    gl_FragColor=vec4(tint*(1.-.68*shadow),fade*.86);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,transparent:true,depthWrite:false}));
  const floor=new Mesh(keepG(new PlaneGeometry(11,8)),floorMat);floor.rotation.x=-Math.PI/2;floor.position.set(.75,-1.95,0);bench.add(floor);

  // Collimated source, lens mount, knurled ring and adjustable carriage.
  const source=new Group();bench.add(source);
  for(const [r,h,x,mat] of [[.18,.50,-.07,black],[.197,.085,-.265,steel],[.204,.077,.152,steel],[.164,.05,.219,gold]] as const){
    const c=new Mesh(keepG(new CylinderGeometry(r,r,h,40)),mat);c.rotation.z=Math.PI/2;c.position.x=x;source.add(c);
  }
  const sourceGrip=new InstancedMesh(keepG(new BoxGeometry(.19,.018,.024)),steel,36);
  for(let j=0;j<36;j++){const a=j*Math.PI*2/36;pose.position.set(-.06,.181*Math.cos(a),.181*Math.sin(a));pose.rotation.set(a,0,0);pose.scale.set(1,1,1);pose.updateMatrix();sourceGrip.setMatrixAt(j,pose.matrix);}source.add(sourceGrip);
  const lens=new Mesh(keepG(new CylinderGeometry(.113,.113,.022,40)),keepM(new MeshBasicMaterial({color:'#d9f7ff',toneMapped:false})));lens.rotation.z=Math.PI/2;lens.position.x=.253;source.add(lens);
  const sourcePost=box(.16,1,.16,[0,0,0],steel,.025),sourceMount=box(.65,.13,.88,[0,-1.51,0],graphite,.027);
  // Sensor focal plane and housing: little spectrum hits a real detector.
  const marker=new Group();bench.add(marker);
  const frame=new Mesh(keepG(new RoundedBoxGeometry(.115,1.0,.91,2,.034)),black);marker.add(frame);
  const face=new Mesh(keepG(new RoundedBoxGeometry(.018,.77,.69,2,.008)),ceramic);face.position.x=-.065;marker.add(face);
  const sensor=new Mesh(keepG(new BoxGeometry(.015,.20,.49)),keepM(new MeshStandardMaterial({color:'#273e48',metalness:.24,roughness:.31})));sensor.position.x=-.076;marker.add(sensor);
  const markerPost=box(.17,1,.17,[0,0,0],steel,.025),markerMount=box(.61,.13,.89,[0,-1.51,0],graphite,.03);
  // Exact analytic rays, using a common global 1 cm scale. The glowing
  // radius is a visualization aid, not a wave-optics beam profile.
  const rays=new Group();bench.add(rays);
  const rayG=keepG(new CylinderGeometry(1,1,1,8,1,true));
  const rayCore=keepM(new MeshBasicMaterial({color:'#fff',toneMapped:false,transparent:true,opacity:.96,depthWrite:false,depthTest:false}));
  const rayHalo=keepM(new MeshBasicMaterial({color:'#fff',toneMapped:false,transparent:true,opacity:.10,depthWrite:false,side:DoubleSide}));
  const core=new InstancedMesh(rayG,rayCore,64),halo=new InstancedMesh(rayG,rayHalo,64);
  const internal=new InstancedMesh(rayG,keepM(new MeshBasicMaterial({color:'#fff',toneMapped:false,transparent:true,opacity:.34,depthWrite:false,depthTest:false})),32);internal.frustumCulled=false;internal.renderOrder=9;
  core.frustumCulled=false;core.renderOrder=8;halo.frustumCulled=false;rays.add(core,halo,internal);
  const transform=new Object3D(),up=new Vector3(0,1,0);
  let nCore=0,nHalo=0,nInternal=0;
  function segment(a:readonly[number,number],b:readonly[number,number],r:number,color:string,glow:boolean,guide=false){
    const A=new Vector3(a[0],a[1],0),B=new Vector3(b[0],b[1],0),delta=B.sub(A);
    const n=delta.length();if(n<1e-7)return;
    transform.position.copy(A).addScaledVector(delta,.5);
    transform.quaternion.setFromUnitVectors(up,delta.normalize());transform.scale.set(r,n,r);transform.updateMatrix();
    const m=guide?internal:glow?halo:core,i=guide?nInternal++:glow?nHalo++:nCore++;
    m.setMatrixAt(i,transform.matrix);m.setColorAt(i,new Color(color));
  }
  let last=NaN;
  function update(angle:number){
    if(last===angle)return;last=angle;nCore=0;nHalo=0;nInternal=0;
    const paths=SPECTRAL_BANDS.map(w=>tracePrism(w,angle));
    const white=tracePrism(550,angle),spectrum=detectorSpectrum(angle,SPECTRAL_BANDS);
    segment(white.points[0],white.points[1],.009,'#f2fdff',false);
    segment(white.points[0],white.points[1],.037,'#a5dcff',true);
    for(let j=1;j<white.points.length-2;j++)segment(white.points[j],white.points[j+1],.007,'#dbefff',false);
    for(let i=0;i<paths.length;i++){
      const p=paths[i];
      for(let j=1;j<p.points.length-1;j++){
        const end=j===p.points.length-2?(spectrum.samples[i].point??p.points[j+1]):p.points[j+1];
        const inGlass=j<p.points.length-2;
        segment(p.points[j],end,.0034,SPECTRAL_COLORS[i],false,inGlass);
        if(!inGlass)segment(p.points[j],end,.0125,SPECTRAL_COLORS[i],true);
      }
    }
    // The sensor housing sits just downstream of the mathematical plane.
    const out=white.outDir,detector=spectrum.center;
    marker.position.set(detector[0]+out[0]*.076,detector[1]+out[1]*.076,0);
    marker.rotation.z=Math.atan2(out[1],out[0]);
    const e=white.points[0];source.position.set(e[0]-white.incident[0]*.252,e[1]-white.incident[1]*.252,0);source.rotation.z=Math.atan2(white.incident[1],white.incident[0]);
    const setPost=(post:Mesh,mount:Mesh,x:number,y:number)=>{const h=Math.max(.08,y+1.445);post.scale.y=h;post.position.set(x,-1.445+h*.5,0);mount.position.x=x;};
    setPost(sourcePost,sourceMount,source.position.x,source.position.y-.13);
    setPost(markerPost,markerMount,marker.position.x,marker.position.y-.49);
    core.count=nCore;halo.count=nHalo;internal.count=nInternal;internal.instanceMatrix.needsUpdate=true;if(internal.instanceColor)internal.instanceColor.needsUpdate=true;core.instanceMatrix.needsUpdate=true;halo.instanceMatrix.needsUpdate=true;
    if(core.instanceColor)core.instanceColor.needsUpdate=true;if(halo.instanceColor)halo.instanceColor.needsUpdate=true;
  }
  update(48);
  return {root,backdrop,update,dispose(){root.traverse(node=>{if(node instanceof InstancedMesh)node.dispose();});backdrop.traverse(node=>{if(node instanceof InstancedMesh)node.dispose();});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();root.clear();backdrop.clear();}};
}
