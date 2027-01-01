'use client';
import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import type {RefObject} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Box3,Group,Matrix4,Mesh,InstancedMesh,PerspectiveCamera,SphereGeometry,Vector3,WebGLRenderer,Material,Texture,TextureLoader} from 'three';
import {makeMojaveGeometry} from './mojaveGeometry';
import {poleLineEnabled,fetchVerifiedPoleShadow} from './mojavePoleLine';
import {makeMojaveScans,scanCasterGeometries} from './mojaveScans';
import {createMojaveMaterials,configureMojaveTexture,MOJAVE_TEXTURE_PATHS,MOJAVE_SHADOW_PATH,mojaveShadowTexture,MOJAVE_SHRUB_PATH,mojaveShrubTexture,getMojaveAtmosphereDayTop} from './mojaveMaterials';
import {getMojaveAtmosphereMode,fetchVerifiedMojaveAtmosphere,makeMojaveAtmosphereTexture} from './mojaveAtmosphere';
import {deviceFarDepth,localDepthBounds,sceneDepthAtEye,scenicScale,stageMatrix,updateVirtualCamera,virtualPose,SCENIC_FAR,SKY_RADIUS} from './mojaveStage';
const noRaycast=()=>{};
// Renderer owns mutable perspective camera; same pattern as existing fit helper.
function setFar(camera:PerspectiveCamera,far:number){camera.far=far;camera.updateProjectionMatrix();}
function rememberProjection(cache:{previousWorld:Matrix4;previousAspect:number;previousFov:number},camera:PerspectiveCamera){cache.previousWorld.copy(camera.matrixWorld);cache.previousAspect=camera.aspect;cache.previousFov=camera.fov;}
// One genuine 3D scenic world, independently staged behind the instrument.
// C_actual * S_uniform * inverse(B) reproduces B's perspective without a second render target.
export default function MojaveDirectScenery({bounds,timeIndex,rainIntensity,screenFocused,allowPoles,onPoleFailure}:{bounds:RefObject<Box3|null>;timeIndex:number;rainIntensity:number;screenFocused:boolean;allowPoles:boolean;onPoleFailure:(disabled:true)=>void}){
 const group=useRef<Group>(null),sky=useRef<Mesh>(null),shrub=useRef<InstancedMesh>(null),rock=useRef<InstancedMesh>(null);
 const actual=useThree(s=>s.camera),renderer=useThree(s=>s.gl),canvas=renderer.domElement,invalidate=useThree(s=>s.invalidate);
 const data=useMemo(()=>{const poleDetail=allowPoles&&poleLineEnabled(typeof window==='undefined'?'':window.location.search),g=makeMojaveGeometry(undefined,poleDetail),physicalAtmosphere=getMojaveAtmosphereMode(typeof window==='undefined'?'':window.location.search),m=createMojaveMaterials(physicalAtmosphere),scans=makeMojaveScans(),caster=scanCasterGeometries(scans),local=localDepthBounds([...Object.values(g),...caster.shrub,...caster.rock]),dome=new SphereGeometry(SKY_RADIUS,16,8);
  for(const q of [...caster.shrub,...caster.rock])q.dispose();
  return {g,m,scans,local,physicalAtmosphere,poleDetail,dome,virtual:new PerspectiveCamera(45,1,.1,500),eye:new Vector3(),target:new Vector3(),offset:new Vector3(),scratch:new Vector3(),scaleScratch:new Matrix4(),center:new Vector3(),extent:{min:0,max:0},previousWorld:new Matrix4(),previousAspect:0,previousFov:0};
 },[allowPoles]);
 const last=useRef('');
 const health=useRef({programs:Array<unknown>(7).fill(null),ok:[false,false,false,false,false,false,false],failed:false,lost:false});
 const mapsReady=useRef(false);
 const materials=[data.m.sky,data.m.terrain,data.m.road,data.m.solid,data.m.vegetation,data.m.scanShrub,data.m.scanRock];
 const rendered=(index:number,renderer:WebGLRenderer)=>{
  const h=health.current;if(h.failed||h.lost)return;
  // Three's renderer material entry is scoped to this actual material/linked program;
  // never replace the renderer-wide debug handler or infer success from stage geometry alone.
  const entry=renderer.properties.get(materials[index] as Material) as {currentProgram?:{program?:WebGLProgram;diagnostics?:{runnable?:boolean}}};
  const program=entry.currentProgram,handle=program?.program;
  if(!handle)return;
  if(h.programs[index]===handle){if(canvas.dataset.mojaveReady!=='true'&&h.ok.every(Boolean)&&group.current?.visible)canvas.setAttribute('data-mojave-ready','true');return;}
  h.programs[index]=handle;
  if(program?.diagnostics?.runnable===false||!renderer.getContext().getProgramParameter(handle,renderer.getContext().LINK_STATUS)){
   h.failed=true;canvas.removeAttribute('data-mojave-ready');if(group.current)group.current.visible=false;return;
  }
  h.ok[index]=true;
  if(canvas.dataset.mojaveReady!=='true'&&h.ok.every(Boolean))canvas.setAttribute('data-mojave-ready','true');
 };
 useLayoutEffect(()=>{if(!(actual instanceof PerspectiveCamera))return;const previous=actual.far;setFar(actual,SCENIC_FAR);return()=>{setFar(actual,previous);canvas.removeAttribute('data-mojave-ready');};},[actual,canvas]);
 useLayoutEffect(()=>{data.m.setTime(timeIndex);},[data,timeIndex]);
 useLayoutEffect(()=>{
  for(const [ref,scan] of [[shrub,data.scans.shrub],[rock,data.scans.rock]] as const){
   const mesh=ref.current;if(!mesh)continue;scan.matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
  }
 },[data]);
 useLayoutEffect(()=>{
  const lost=()=>{health.current.lost=true;canvas.removeAttribute('data-mojave-ready');if(group.current)group.current.visible=false;last.current='';};
  const restored=()=>{health.current={programs:Array<unknown>(7).fill(null),ok:[false,false,false,false,false,false,false],failed:false,lost:false};last.current='';invalidate();};
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);
  return()=>{canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);canvas.removeAttribute('data-mojave-ready');};
 },[canvas,invalidate]);
 useEffect(()=>{
  let alive=true,loaded=0,atmosphereDone=!data.physicalAtmosphere;const maps:Array<Texture>=[];const loader=new TextureLoader(),abort=new AbortController();
  mapsReady.current=false;const aniso=renderer.capabilities.getMaxAnisotropy();
  const failed=()=>{if(alive){health.current.failed=true;canvas.removeAttribute('data-mojave-ready');if(group.current)group.current.visible=false;invalidate();}};
  const ready=()=>{if(loaded===MOJAVE_TEXTURE_PATHS.length+2&&atmosphereDone){data.m.setTextures(maps);mapsReady.current=true;last.current='';invalidate();}};
  const accept=(i:number,t:Texture)=>{if(!alive){t.dispose();return;}maps[i]=t;loaded++;ready();};
  canvas.setAttribute('data-mojave-atmosphere',data.physicalAtmosphere?'loading':'off');
  if(data.physicalAtmosphere)fetchVerifiedMojaveAtmosphere(abort.signal,getMojaveAtmosphereDayTop()).then(result=>{
   if(!alive)return;const t=makeMojaveAtmosphereTexture(result.bits);maps[MOJAVE_TEXTURE_PATHS.length+2]=t;data.m.setAtmosphere(t,result.displayScale);canvas.setAttribute('data-mojave-atmosphere','physical-day');atmosphereDone=true;ready();
  }).catch(()=>{if(!alive)return;canvas.setAttribute('data-mojave-atmosphere','fallback-original');atmosphereDone=true;ready();});

  for(const [i,url] of MOJAVE_TEXTURE_PATHS.entries())loader.load(url,t=>accept(i,configureMojaveTexture(t,i,aniso)),undefined,failed);
  (data.poleDetail?fetchVerifiedPoleShadow(abort.signal):fetch(MOJAVE_SHADOW_PATH,{signal:abort.signal}).then(response=>{if(!response.ok)throw new Error('Scenic visibility missing');return response.arrayBuffer();})).then(buffer=>accept(MOJAVE_TEXTURE_PATHS.length,mojaveShadowTexture(new Uint8Array(buffer)))).catch(()=>{if(alive){if(data.poleDetail)onPoleFailure(true);else failed();}});
  fetch(MOJAVE_SHRUB_PATH,{signal:abort.signal}).then(response=>{if(!response.ok)throw new Error('Scenic plant atlas missing');return response.arrayBuffer();}).then(buffer=>accept(MOJAVE_TEXTURE_PATHS.length+1,mojaveShrubTexture(new Uint8Array(buffer))),failed).catch(failed);
  return()=>{alive=false;abort.abort();mapsReady.current=false;for(const t of maps)t?.dispose();canvas.removeAttribute('data-mojave-atmosphere');};
 },[data,renderer,canvas,onPoleFailure,invalidate]);
 useEffect(()=>()=>{Object.values(data.g).forEach(g=>g.dispose());data.dome.dispose();data.scans.shrub.geometry.dispose();data.scans.rock.geometry.dispose();data.m.dispose();},[data]);
 // Drei OrbitControls updates at -1; normal frame priority 0 runs before EffectComposer priority 1.
 useFrame(()=>{
  const stage=group.current,box=bounds.current;if(!stage||!sky.current||!box||!(actual instanceof PerspectiveCamera))return;if(!mapsReady.current||health.current.failed||health.current.lost){stage.visible=false;return;}
  data.m.setRain(rainIntensity);actual.updateMatrixWorld(true);if(last.current&&data.previousWorld.equals(actual.matrixWorld)&&data.previousAspect===actual.aspect&&data.previousFov===actual.fov)return;box.getCenter(data.center);data.offset.subVectors(actual.position,data.center);const distance=data.offset.length();data.offset.normalize();
  if(!screenFocused||!last.current)virtualPose(data.offset,distance,data.eye);updateVirtualCamera(data.virtual,actual,data.eye,data.target);
  const deviceFar=deviceFarDepth(box,actual.matrixWorldInverse,data.scratch),extent=sceneDepthAtEye(data.local,data.eye,data.extent),scale=scenicScale(deviceFar,extent.min);
  const far=Math.max(extent.max,SKY_RADIUS)*scale;
  // Fail closed on exotic aspect/zoom or unexpected camera bounds rather than obscure the terminal.
  if(!(extent.min>0&&extent.min*scale>deviceFar&&far<actual.far-1)){stage.visible=false;canvas.removeAttribute('data-mojave-ready');last.current='';return;}
  stageMatrix(actual.matrixWorld,data.virtual.matrixWorldInverse,scale,stage.matrix,data.scaleScratch);stage.matrixWorldNeedsUpdate=true;stage.visible=true;
  sky.current.position.copy(data.eye);data.m.eye.copy(data.eye);rememberProjection(data,actual);
  if(!last.current){canvas.setAttribute('data-mojave-triangles',String(Object.values(data.g).reduce((n,g)=>n+(g.index?.count??0)/3,0)+(data.dome.index?.count??0)/3+(data.scans.shrub.geometry.index?.count??0)/3*data.scans.shrub.matrices.length+(data.scans.rock.geometry.index?.count??0)/3*data.scans.rock.matrices.length));last.current='ready';}
 });
 // Group order precedes material id in Three r182 opaque sort. Real stage depth
 // is behind device, so shade the already visible foreground first. Sky is
 // final opaque background, while existing transmissive/transparent glass remains later.
 return <group ref={group} matrixAutoUpdate={false} visible={false} renderOrder={500}>
  <mesh ref={sky} geometry={data.dome} material={data.m.sky} onAfterRender={renderer=>rendered(0,renderer)} raycast={noRaycast} frustumCulled={false} renderOrder={1000}/>
  <mesh geometry={data.g.terrain} material={data.m.terrain} onAfterRender={renderer=>rendered(1,renderer)} raycast={noRaycast} frustumCulled={false} renderOrder={50}/>
  <mesh geometry={data.g.road} material={data.m.road} onAfterRender={renderer=>rendered(2,renderer)} raycast={noRaycast} frustumCulled={false} renderOrder={40}/>
  <mesh geometry={data.g.architecture} material={data.m.solid} onAfterRender={renderer=>rendered(3,renderer)} raycast={noRaycast} frustumCulled={false} renderOrder={30}/>
  <mesh geometry={data.g.props} material={data.m.vegetation} onAfterRender={renderer=>rendered(4,renderer)} raycast={noRaycast} frustumCulled={false} renderOrder={35}/>
  <instancedMesh ref={shrub} args={[data.scans.shrub.geometry,data.m.scanShrub,data.scans.shrub.matrices.length]} onAfterRender={renderer=>rendered(5,renderer)} raycast={noRaycast} frustumCulled={false} renderOrder={10}/>
  <instancedMesh ref={rock} args={[data.scans.rock.geometry,data.m.scanRock,data.scans.rock.matrices.length]} onAfterRender={renderer=>rendered(6,renderer)} raycast={noRaycast} frustumCulled={false} renderOrder={20}/>
 </group>;
}
