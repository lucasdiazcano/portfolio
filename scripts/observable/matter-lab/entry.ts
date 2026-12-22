import {ACESFilmicToneMapping,Color,DirectionalLight,Mesh,MeshBasicMaterial,PerspectiveCamera,PlaneGeometry,PMREMGenerator,Scene,WebGLRenderer} from 'three';
import {createMatterInk} from '../../../src/features/observable/matter/ink';
import {createMatterNebula} from '../../../src/features/observable/matter/nebula';
import {createMatterAtlas,type MatterAtlas} from '../../../src/features/observable/matter/matterAtlas';
import {readMatterExperiment} from '../../../src/features/observable/matter/opticalExperiments';
import {createMatter} from '../../../src/features/observable/matter/createMatter';
const canvas=document.querySelector<HTMLCanvasElement>('canvas')!;
const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
const scene=new Scene(), lightStage=new Scene(), camera=new PerspectiveCamera(31,4/3,.1,20);
lightStage.background=new Color('#0d1427');
const panels:Mesh<PlaneGeometry,MeshBasicMaterial>[]=[];
for(const [x,y,z,c] of [[4,3,5,'#d8f6ff'],[-4,1,4,'#ff9a80'],[0,-2,3,'#765cff']] as const){
 const m=new Mesh(new PlaneGeometry(5,7),new MeshBasicMaterial({color:c}));
 m.position.set(x,y,z);m.lookAt(0,0,0);lightStage.add(m);panels.push(m);
}
const pmrem=new PMREMGenerator(renderer);
const rt=pmrem.fromScene(lightStage,.028,.1,100,{size:128});scene.environment=rt.texture;
for(const m of panels){m.geometry.dispose();m.material.dispose();}pmrem.dispose();
const l=new DirectionalLight('#def3ff',2);l.position.set(2,4,6);scene.add(l);
const engine=createMatter(),nebula=createMatterNebula();
const inks=[createMatterInk(),createMatterInk()] as const;
scene.add(engine.root,engine.backdrop,nebula.root,inks[0].root,inks[1].root);
type Debug = "beauty" | "density" | "shadow" | "depth";
let w0=0,h0=0;
function paint(t:number,q:0|1=1,w=440,h=360,alpha=false,yaw=.13,exhibit="cycle",debug:Debug="beauty",seed=0,experiment=""){
 const start=performance.now();
 if(w!==w0||h!==h0){renderer.setSize(w,h,false);w0=w;h0=h;}
 const radius=exhibit==='header'||exhibit==='header-front'?6.3:5.5;
 camera.aspect=w/h;camera.position.set(radius*Math.sin(yaw),.22,radius*Math.cos(yaw));camera.lookAt(0,0,0);
 camera.updateProjectionMatrix();renderer.setClearColor(0x080c18,alpha?0:1);
 const isNebula=exhibit==="nebula",isInk=exhibit==="ink";
 engine.root.visible=!isNebula&&!isInk;
 if(isNebula)nebula.update(t,1,0,q);
 else nebula.root.visible=false;
 const ink=inks[q];
 inks[0].root.visible=inks[1].root.visible=false;
 if(isInk){ink.update(t,1,q);ink.setView(debug==="depth"?"beauty":debug);}
 if(engine.root.visible)engine.inspect(t,q,h,exhibit==="header"||exhibit==="header-front",w<h,0,0,seed,readMatterExperiment(experiment));
 else engine.backdrop.visible=false;
 nebula.setView(debug);
 renderer.render(scene,camera);
 return {state:isNebula?"nebula":isInk?"ink":engine.stage(),...(isInk?ink.metrics():{}),cpuSubmitMs:performance.now()-start,
   genome:engine.matterGenome(), calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,points:renderer.info.render.points};
}
let atlas:MatterAtlas|undefined;
async function bakeMatterAtlas(compact:boolean){
 engine.setMatterAtlas(undefined);atlas?.dispose();
 const start=performance.now();
 atlas=await createMatterAtlas(renderer,{compact,slicesPerFrame:8});
 engine.setMatterAtlas(atlas);
 return {ms:performance.now()-start,ready:atlas.ready,noise:atlas.noiseSize,curl:atlas.curlSize};
}
async function rebakeMatterAtlas(){
 if(!atlas)throw new Error('Missing atlas');
 await atlas.rebake(renderer);
 return atlas.ready;
}
function disposeMatterAtlas(){
 engine.setMatterAtlas(undefined);atlas?.dispose();const ready=atlas?.ready??false;atlas=undefined;return ready;
}
Object.assign(window,{paintMatter:paint,bakeMatterAtlas,rebakeMatterAtlas,disposeMatterAtlas});
const t=document.querySelector<HTMLInputElement>('input[type="range"]')!,mobile=document.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
const o=document.querySelector('output')!;
const form=document.querySelector('form')!;
const value=(name:string)=>String(new FormData(form).get(name));
const show=()=>{o.textContent=JSON.stringify(paint(Number(t.value),mobile.checked?0:1,440,360,false,Number(value('yaw')),value('exhibit'),value('debug') as Debug));};
document.querySelector('form')!.addEventListener('input',show);show();
