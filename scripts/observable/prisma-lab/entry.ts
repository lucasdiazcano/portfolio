import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, MeshNormalMaterial, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Scene, WebGLRenderer, type Material } from 'three';
import { createPrisma } from '../../../src/features/observable/prisma/createPrisma';
import { PHASE_NAMES } from '../../../src/features/observable/prisma/presets';
import { PHASE_MATERIAL_NAMES } from '../../../src/features/observable/prisma/materials';

const canvas=document.querySelector<HTMLCanvasElement>('#s')!;
const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);
renderer.toneMapping=ACESFilmicToneMapping;
renderer.toneMappingExposure=1.28;
renderer.transmissionResolutionScale=.5;
const pmrem=new PMREMGenerator(renderer);
const stage=new Scene();stage.background=new Color('#111a2a');
const panels:Mesh<PlaneGeometry,MeshBasicMaterial>[]=[];
function panel(w:number,h:number,col:string,x:number,y:number,z:number){
  const m=new Mesh(new PlaneGeometry(w,h),new MeshBasicMaterial({color:col}));
  m.position.set(x,y,z);m.lookAt(0,0,0);stage.add(m);panels.push(m);
}
panel(12,6,'#eaf7ff',-4,6,3);
panel(4,10,'#7dafff',4,1,3);
panel(5,8,'#2367cb',-4,0,-2);
panel(10,2,'#f8fbff',0,3,-4);
panel(5,7,'#0d1730',4,-4,-3);
const env=pmrem.fromScene(stage,.035, .1,100,{size:128});
for(const p of panels){p.geometry.dispose();p.material.dispose();}
pmrem.dispose();

const scene=new Scene();scene.environment=env.texture;
scene.environmentIntensity=1.22;
const camera=new PerspectiveCamera(34,1,.1,60);
const key=new DirectionalLight('#e9f4ff',3.4);key.position.set(-3,3,5);
const rim=new DirectionalLight('#7aa3ff',3.5);rim.position.set(3,1,-4);
const fill=new DirectionalLight('#f4f9ff',.65);fill.position.set(5,-2,3);
scene.add(key,rim,fill,new HemisphereLight('#b1d7ff','#232c56',.42));
const normals=new MeshNormalMaterial();
let quality:0|1=1, transmission=false, engine=createPrisma({quality,transmission});
scene.add(engine.root);
const lastInfo=document.querySelector<HTMLElement>('#info')!;
const select=document.querySelector<HTMLSelectElement>('#state')!;
PHASE_NAMES.forEach((name,i)=>select.add(new Option(`${i+1}. ${name} / ${PHASE_MATERIAL_NAMES[i]}`,String(i))));
const input=(id:string)=>document.querySelector<HTMLInputElement>('#'+id)!;
type Options={state:number; progress?:number;yaw?:number;quality?:0|1;mode?:string;transmit?:boolean;w?:number;h?:number;alpha?:boolean};
function draw(o:Options){
  const q=o.quality??1, tx=o.transmit??false;
  if(q!==quality||tx!==transmission){
    scene.remove(engine.root);engine.dispose();engine=createPrisma({quality:q,transmission:tx});
    scene.add(engine.root);quality=q;transmission=tx;
  }
  const start=performance.now();
  const w=o.w??300,h=o.h??360;
  renderer.setSize(w,h,false);
  renderer.setClearColor('#080f1d',o.alpha?0:1);
  engine.inspect(o.state,o.progress??0);
  const yaw=o.yaw??.31;
  camera.position.set(Math.sin(yaw)*5.65,.37,Math.cos(yaw)*5.65);
  camera.aspect=w/h;camera.lookAt(0,0,0);camera.updateProjectionMatrix();
  scene.overrideMaterial=o.mode==='normal'?normals:null;
  const changed:{material:Material & {wireframe?:boolean};original:boolean|undefined}[]=[];
  if(o.mode==='wire')engine.root.traverse(m=>{
    if(m instanceof Mesh&&!Array.isArray(m.material)){
      changed.push({material:m.material,original:m.material.wireframe});m.material.wireframe=true;
    }
  });
  renderer.render(scene,camera);
  for(const {material,original} of changed)material.wireframe=original;
  const result={ms:performance.now()-start,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
    geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,cache:engine.metrics().cached,
    state:PHASE_NAMES[o.state],material:PHASE_MATERIAL_NAMES[o.state]};
  lastInfo.textContent=JSON.stringify(result,null,2);
  return result;
}
Object.assign(window,{drawPrismaPhase:draw,prismaCanvas:canvas});
function controls(){
  draw({state:+select.value,progress:+input('mix').value,yaw:+input('angle').value,
    quality:input('mobile').checked?0:1,mode:document.querySelector<HTMLSelectElement>('#mode')!.value,
    transmit:input('glass').checked});
}
document.querySelector('form')!.addEventListener('input',controls);
controls();

/** A separately rendered neighbor must be byte-identical with glass on/off. */
Object.assign(window,{
  auditPrismaScissor:(transmit:boolean)=>{
    draw({state:0,w:600,h:400,transmit});
    let targetSamples=0;
    const probe=engine.root.getObjectByName('Persistent optical spindle') as Mesh;
    const original=probe.onBeforeRender;
    probe.onBeforeRender=(r)=>{if(r.getRenderTarget())targetSamples++;};
    const priorAutoClear=renderer.autoClear;
    renderer.autoClear=false;
    renderer.setScissorTest(false);
    renderer.setClearColor('#041125',1);
    renderer.clear();
    renderer.setScissorTest(true);
    renderer.setViewport(22,25,318,340);renderer.setScissor(22,25,318,340);
    camera.aspect=318/340;camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    // A second exhibit with unrelated scene state/clear color/opaque material.
    const neighbor=new Scene();neighbor.background=new Color('#222a39');
    const checker=new Mesh(new PlaneGeometry(3,3),new MeshBasicMaterial({color:'#1c7ec6'}));
    neighbor.add(checker);
    renderer.setViewport(371,25,217,320);renderer.setScissor(371,25,217,320);
    renderer.setClearColor('#222a39',1);renderer.clear();camera.aspect=217/320;camera.updateProjectionMatrix();
    renderer.render(neighbor,camera);
    const src=canvas.toDataURL();
    checker.geometry.dispose();checker.material.dispose();
    renderer.setScissorTest(false);renderer.autoClear=priorAutoClear;
    probe.onBeforeRender=original;
    return {targetSamples,src};
  },
});
