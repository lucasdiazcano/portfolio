import {ACESFilmicToneMapping, BoxGeometry, MeshBasicMaterial, Mesh, PerspectiveCamera, Scene, WebGLRenderer, SRGBColorSpace, PMREMGenerator, PointLight} from 'three';
import {createFilamentLab} from '../src/features/observable/matterLabSurfaces';
const canvas=document.querySelector('canvas')!;
const renderer=new WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(960,720,false);
renderer.setClearColor(0x080f19,1);renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.26;
const env=new Scene(),pmrem=new PMREMGenerator(renderer);
function panel(w:number,h:number,d:number,c:string,pos:[number,number,number]){
 const mesh=new Mesh(new BoxGeometry(w,h,d),new MeshBasicMaterial({color:c}));mesh.position.set(...pos);env.add(mesh);
}
panel(14,.1,14,'#142c47',[0,9,0]); panel(8,4,.1,'#ffffff',[3,2,6]); panel(.1,4,7,'#e8c48b',[-6,2,-2]);panel(8,3,.1,'#7fd3ff',[4,-1,-5]);panel(14,.1,14,'#07111e',[0,-8,0]);
const scene=new Scene();scene.environment=pmrem.fromScene(env,.045).texture;scene.environmentIntensity=1;
const camera=new PerspectiveCamera(30,960/720,.1,60);camera.position.set(2.4,1.15,8.1);camera.lookAt(0,.13,0);
const light=new PointLight('#cceeff',28,20,2);light.position.set(-3,4,4);scene.add(light);
const specimen=createFilamentLab();scene.add(specimen.root,specimen.backdrop);
Object.assign(window,{drawPoster:(seed:number,phase:string)=>{const t=phase==='cloud'?1:phase==='liquid'?6:12;specimen.update(t);renderer.render(scene,camera);renderer.getContext().finish();return {png:canvas.toDataURL('image/png'),draws:renderer.info.render.calls,triangles:renderer.info.render.triangles}}});
