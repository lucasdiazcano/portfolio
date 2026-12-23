/** Offline, opt-in reference image capture from the actual Prisma shader. */
import {ACESFilmicToneMapping, PerspectiveCamera, Scene, WebGLRenderer, SRGBColorSpace} from 'three';
import {createCloudLiquidHero} from '../src/features/observable/matter/cloudLiquidHero';
import {createMatterGenome} from '../src/features/observable/matter/matterGenome';
import {createMatterAtlas} from '../src/features/observable/matter/matterAtlas';
import type {HeroStates} from '../src/features/observable/matter/homeMatter';
const canvas=document.querySelector('canvas')!;
const renderer=new WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(960,720,false);
renderer.setClearColor(0x080f19,1);renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.26;
const scene=new Scene(),camera=new PerspectiveCamera(30,960/720,.1,60);
camera.position.set(2.4,1.15,8.1);camera.lookAt(0,.13,0);
async function main(){
 const atlas=await createMatterAtlas(renderer,{compact:true,slicesPerFrame:8});
 const hero=createCloudLiquidHero(atlas);scene.add(hero.root);
 hero.root.scale.setScalar(5.65/4.6);
 const states:Record<string,HeroStates>={cloud:{cloud:1,liquid:0,crystal:0,granular:0},liquid:{cloud:0,liquid:1,crystal:0,granular:0},crystal:{cloud:0,liquid:0,crystal:1,granular:0}};
 const time:Record<string,number>={cloud:1,liquid:6,crystal:12};
 const draw=(seed:number,phase:string)=>{
   const t=time[phase],frame=createMatterGenome(seed)(t);
   hero.update(frame,states[phase],1,.22,-.25,0,t,false,1);
   renderer.render(scene,camera);
   renderer.getContext().finish();
   return {png:canvas.toDataURL('image/png'),id:frame.active.id,species:frame.active.species,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles};
 };
 Object.assign(window,{drawPoster:draw});
}
void main().catch(e=>{Object.assign(window,{posterError:String(e)});});
