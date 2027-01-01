'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Box3,Color,InstancedMesh,Mesh,PerspectiveCamera,PlaneGeometry,Scene,ShaderMaterial,SphereGeometry,TextureLoader,Vector3,LessEqualDepth,type Material,type Texture,type WebGLRenderer} from 'three';
import type {EffectComposer} from 'postprocessing';
import MojaveDirectScenery from './MojaveDirectScenery';
import {makeMojaveGeometry} from './mojaveGeometry';
import {poleLineEnabled,fetchVerifiedPoleShadow} from './mojavePoleLine';
import {makeDistressedRoad,roadDistressEnabled} from './mojaveRoadDistress';
import {makeMojaveScans,scanCasterGeometries} from './mojaveScans';
import {createMojaveMaterials,configureMojaveTexture,MOJAVE_TEXTURE_PATHS,MOJAVE_SHADOW_PATH,mojaveShadowTexture,MOJAVE_SHRUB_PATH,mojaveShrubTexture,getMojaveAtmosphereDayTop} from './mojaveMaterials';
import {getMojaveCloudVolumeMode,fetchVerifiedMojaveCloudVolume,makeCloudVolumeTexture,CLOUD_D,CLOUD_W,CLOUD_H} from './mojaveCloudVolume';
import {getMojaveAtmosphereMode,fetchVerifiedMojaveAtmosphere,makeMojaveAtmosphereTexture} from './mojaveAtmosphere';
import {deviceFarDepth,localDepthBounds,sceneDepthAtEye,scenicScale,updateVirtualCamera,virtualPose,SCENIC_FAR,SKY_RADIUS} from './mojaveStage';
import {makeScenicTarget,renderScenicPass,ScenicRevision,scenicTargetBudget,setScenicDepth,syncScenicTarget,verifyScenicTarget} from './mojaveRenderCache';
const noRaycast=()=>{};
interface Props {bounds:RefObject<Box3|null>;composer?:RefObject<EffectComposer|null>;timeIndex:number;rainIntensity:number;screenFocused:boolean;}
const cacheVertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`;
// Both offscreen and main composer use identical linear targets. Actual
// resolved color and depth, no additional tonemapping/color conversion.
const cacheFragment=`varying vec2 vUv;uniform sampler2D uScenicColor,uScenicDepth;void main(){gl_FragColor=texture2D(uScenicColor,vUv);gl_FragDepth=texture2D(uScenicDepth,vUv).r;}`;
function restoreSceneMeshes(scene:Scene,meshes:Mesh[]){for(const mesh of meshes){if(mesh.parent!==scene)scene.add(mesh);if(mesh instanceof InstancedMesh)mesh.instanceMatrix.needsUpdate=true;}}
function setFar(camera:PerspectiveCamera,far:number){camera.far=far;camera.updateProjectionMatrix();}
const freshHealth=()=>({programs:Array<unknown>(8).fill(null),ok:Array<boolean>(8).fill(false),lost:false,failed:false});
/** True live 3D B-camera rendering, dirty-revision cached in the SAME renderer.
 * On unsupported allocation/link, mount only the original true direct scene. */
export default function MojaveScenery(props:Props){
 const [fallback,setFallback]=useState<string|null>(null),[polesDisabled,setPolesDisabled]=useState(false);
 const onFailure=(reason:string)=>{if(reason==='pole-shadow-load')setPolesDisabled(true);else setFallback(reason);};
 const canvas=useThree(s=>s.gl.domElement),reason=props.composer?fallback:'composer-unavailable';
 useLayoutEffect(()=>{canvas.setAttribute('data-mojave-mode',reason?'direct':'cached-3d');if(reason)canvas.setAttribute('data-mojave-fallback',reason);return()=>{canvas.removeAttribute('data-mojave-mode');canvas.removeAttribute('data-mojave-fallback')}},[canvas,reason]);
 useLayoutEffect(()=>{canvas.setAttribute('data-mojave-poles',polesDisabled?'fallback-original':poleLineEnabled(window.location.search)?'detail':'original');return()=>canvas.removeAttribute('data-mojave-poles');},[canvas,polesDisabled]);
 const key=polesDisabled?'original':'selected';
 return reason?<MojaveDirectScenery key={key} bounds={props.bounds} timeIndex={props.timeIndex} rainIntensity={props.rainIntensity} screenFocused={props.screenFocused} allowPoles={!polesDisabled} onPoleFailure={setPolesDisabled}/>:<CachedMojaveScenery key={key} {...props} allowPoles={!polesDisabled} onFailure={onFailure}/>;
}
function CachedMojaveScenery({bounds,composer,timeIndex,rainIntensity,screenFocused,allowPoles,onFailure}:Props&{allowPoles:boolean;onFailure:(reason:string)=>void}){
 const quad=useRef<Mesh>(null),actual=useThree(s=>s.camera),renderer=useThree(s=>s.gl),canvas=renderer.domElement,invalidate=useThree(s=>s.invalidate);
 const data=useMemo(()=>{
  const search=typeof window==='undefined'?'':window.location.search,poleDetail=allowPoles&&poleLineEnabled(search),roadDistress=roadDistressEnabled(search),g=makeMojaveGeometry(undefined,poleDetail);if(roadDistress){const old=g.road;g.road=makeDistressedRoad(old);old.dispose();}
  const physicalAtmosphere=getMojaveAtmosphereMode(typeof window==='undefined'?'':window.location.search),cloudVolume=physicalAtmosphere&&getMojaveCloudVolumeMode(typeof window==='undefined'?'':window.location.search),m=createMojaveMaterials(physicalAtmosphere,cloudVolume,roadDistress),scans=makeMojaveScans(),caster=scanCasterGeometries(scans),local=localDepthBounds([...Object.values(g),...caster.shrub,...caster.rock]);for(const q of [...caster.shrub,...caster.rock])q.dispose();
  const scene=new Scene(),dome=new SphereGeometry(SKY_RADIUS,16,8),sky=new Mesh(dome,m.sky),terrain=new Mesh(g.terrain,m.terrain),road=new Mesh(g.road,m.road),architecture=new Mesh(g.architecture,m.solid),props=new Mesh(g.props,m.vegetation),shrub=new InstancedMesh(scans.shrub.geometry,m.scanShrub,scans.shrub.matrices.length),rock=new InstancedMesh(scans.rock.geometry,m.scanRock,scans.rock.matrices.length);
  for(const [mesh,scan] of [[shrub,scans.shrub],[rock,scans.rock]] as const){scan.matrices.forEach((mat,i)=>mesh.setMatrixAt(i,mat));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
  const meshes=[sky,terrain,road,architecture,props,shrub,rock],orders=[1000,50,40,30,35,10,20];for(const [i,mesh] of meshes.entries()){mesh.renderOrder=orders[i];mesh.frustumCulled=false;mesh.raycast=noRaycast;scene.add(mesh);}
  const target=makeScenicTarget(),plane=new PlaneGeometry(2,2),composite=new ShaderMaterial({uniforms:{uScenicColor:{value:target.texture},uScenicDepth:{value:target.depthTexture}},vertexShader:cacheVertex,fragmentShader:cacheFragment,toneMapped:false,depthTest:true,depthWrite:true,depthFunc:LessEqualDepth});
  const triangles=Object.values(g).reduce((n,q)=>n+(q.index?.count??0)/3,0)+(dome.index?.count??0)/3+(scans.shrub.geometry.index?.count??0)/3*scans.shrub.matrices.length+(scans.rock.geometry.index?.count??0)/3*scans.rock.matrices.length;
  return {g,m,scans,local,physicalAtmosphere,cloudVolume,poleDetail,scene,dome,sky,meshes,target,plane,composite,triangles,virtual:new PerspectiveCamera(45,1,.1,500),eye:new Vector3(),look:new Vector3(),offset:new Vector3(),scratch:new Vector3(),center:new Vector3(),extent:{min:0,max:0},clear:new Color(),revision:new ScenicRevision()};
 },[allowPoles]);
 const health=useRef(freshHealth()),mapsReady=useRef(false),cloudReady=useRef(false),hasEye=useRef(false),painted=useRef(0),alive=useRef(true),allocationValidated=useRef(false),pendingFailure=useRef<string|null>(null),activeTextures=useRef<Texture[]>([]);
 const callback=useRef(onFailure);useLayoutEffect(()=>{callback.current=onFailure;},[onFailure]);
 const fail=(reason:string)=>{if(health.current.failed)return;if(health.current.lost){if(reason==='asset-load'||reason==='pole-shadow-load')pendingFailure.current=reason;return;}health.current.failed=true;data.revision.invalidate();if(quad.current)quad.current.visible=false;canvas.removeAttribute('data-mojave-ready');invalidate();queueMicrotask(()=>{if(alive.current)callback.current(reason);});};
 const failureRef=useRef(fail);useLayoutEffect(()=>{failureRef.current=fail;});
 useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false};},[]);
 useLayoutEffect(()=>{if(!(actual instanceof PerspectiveCamera))return;const previous=actual.far;setFar(actual,SCENIC_FAR);return()=>{setFar(actual,previous);canvas.removeAttribute('data-mojave-ready');};},[actual,canvas]);
 useLayoutEffect(()=>{
  const materials:Material[]=[data.m.sky,data.m.terrain,data.m.road,data.m.solid,data.m.vegetation,data.m.scanShrub,data.m.scanRock,data.composite];
  const check=(i:number,glRenderer:WebGLRenderer)=>{const h=health.current;if(h.failed||h.lost)return;const entry=glRenderer.properties.get(materials[i]) as {currentProgram?:{program?:WebGLProgram;diagnostics?:{runnable?:boolean}}},program=entry.currentProgram,handle=program?.program;if(!handle){failureRef.current(`program-missing-${i}`);return;}
   if(h.programs[i]!==handle){h.programs[i]=handle;if(program?.diagnostics?.runnable===false||!glRenderer.getContext().getProgramParameter(handle,glRenderer.getContext().LINK_STATUS)){failureRef.current(`program-${i}`);return;}h.ok[i]=true;}
   if(i===7&&painted.current>0&&h.ok.every(Boolean)&&quad.current?.visible&&canvas.dataset.mojaveReady!=='true')canvas.setAttribute('data-mojave-ready','true');
  };
  data.meshes.forEach((mesh,i)=>{mesh.onAfterRender=glRenderer=>check(i,glRenderer);});const q=quad.current;if(q)q.onAfterRender=glRenderer=>check(7,glRenderer);
  return()=>{data.meshes.forEach(mesh=>{mesh.onAfterRender=()=>{};});if(q)q.onAfterRender=()=>{};};
 },[data,canvas]);
 const retireSceneGpu=()=>{for(const mesh of data.meshes)if(mesh instanceof InstancedMesh)mesh.dispose();Object.values(data.g).forEach(g=>g.dispose());data.dome.dispose();data.scans.shrub.geometry.dispose();data.scans.rock.geometry.dispose();data.m.dispose();for(const t of activeTextures.current)t?.dispose();data.target.dispose();data.plane.dispose();data.composite.dispose();};
 const retireRef=useRef(retireSceneGpu);useLayoutEffect(()=>{retireRef.current=retireSceneGpu;});
 useLayoutEffect(()=>{
  const lost=()=>{health.current.lost=true;retireRef.current();data.revision.invalidate();allocationValidated.current=false;canvas.removeAttribute('data-mojave-ready');if(quad.current)quad.current.visible=false;};
  const restored=()=>{health.current=freshHealth();restoreSceneMeshes(data.scene,data.meshes);for(const t of activeTextures.current)if(t)t.needsUpdate=true;data.revision.invalidate();allocationValidated.current=false;const reason=pendingFailure.current;pendingFailure.current=null;if(reason)failureRef.current(reason);invalidate();};
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);
  return()=>{canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);canvas.removeAttribute('data-mojave-ready');};
 },[data,canvas,invalidate]);
 useEffect(()=>{
  let active=true,loaded=0,atmosphereDone=!data.physicalAtmosphere;const maps:Array<Texture>=[],loader=new TextureLoader(),abort=new AbortController();activeTextures.current=maps;mapsReady.current=false;cloudReady.current=false;data.m.clearCloudVolume();
  const failed=()=>{if(active)failureRef.current('asset-load');};const aniso=renderer.capabilities.getMaxAnisotropy();
  const ready=()=>{if(loaded===MOJAVE_TEXTURE_PATHS.length+2&&atmosphereDone&&!mapsReady.current){data.m.setTextures(maps);mapsReady.current=true;data.revision.invalidate();invalidate();}};
  const accept=(i:number,t:Texture)=>{if(!active){t.dispose();return;}maps[i]=t;loaded++;ready();};
  canvas.setAttribute('data-mojave-atmosphere',data.physicalAtmosphere?'loading':'off');
  canvas.setAttribute('data-mojave-clouds',data.cloudVolume?'loading':'off');
  const cloudFallback=()=>{if(!active)return;canvas.setAttribute('data-mojave-clouds','fallback-original');cloudReady.current=false;data.m.clearCloudVolume();ready();invalidate();};
  const loadCloud=()=>{
   if(!data.cloudVolume)return;
   const gl=renderer.getContext();
   if(!('MAX_3D_TEXTURE_SIZE' in gl)){cloudFallback();return;}
   if(!gl.isContextLost()){const cap=gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) as number;if(!Number.isFinite(cap)||cap<Math.max(CLOUD_W,CLOUD_H,CLOUD_D)){cloudFallback();return;}}
   fetchVerifiedMojaveCloudVolume(abort.signal).then(result=>{
    if(!active)return;const t=makeCloudVolumeTexture(result.data);maps[MOJAVE_TEXTURE_PATHS.length+3]=t;data.m.setCloudVolume(t,result.bounds);
    canvas.setAttribute('data-mojave-clouds','validated');cloudReady.current=true;data.revision.invalidate();invalidate();
   }).catch(cloudFallback);
  };
  if(data.physicalAtmosphere)fetchVerifiedMojaveAtmosphere(abort.signal,getMojaveAtmosphereDayTop()).then(result=>{
   if(!active)return;const t=makeMojaveAtmosphereTexture(result.bits);maps[MOJAVE_TEXTURE_PATHS.length+2]=t;data.m.setAtmosphere(t,result.displayScale);canvas.setAttribute('data-mojave-atmosphere','physical-day');atmosphereDone=true;ready();loadCloud();
  }).catch(()=>{if(!active)return;canvas.setAttribute('data-mojave-atmosphere','fallback-original');atmosphereDone=true;if(data.cloudVolume)cloudFallback();else ready();});

  for(const [i,url] of MOJAVE_TEXTURE_PATHS.entries())loader.load(url,t=>accept(i,configureMojaveTexture(t,i,aniso)),undefined,failed);
  (data.poleDetail?fetchVerifiedPoleShadow(abort.signal):fetch(MOJAVE_SHADOW_PATH,{signal:abort.signal}).then(response=>{if(!response.ok)throw new Error('Scenic visibility missing');return response.arrayBuffer();})).then(buffer=>accept(MOJAVE_TEXTURE_PATHS.length,mojaveShadowTexture(new Uint8Array(buffer)))).catch(()=>{if(active)failureRef.current(data.poleDetail?'pole-shadow-load':'asset-load');});
  fetch(MOJAVE_SHRUB_PATH,{signal:abort.signal}).then(response=>{if(!response.ok)throw new Error('Scenic plant atlas missing');return response.arrayBuffer();}).then(buffer=>accept(MOJAVE_TEXTURE_PATHS.length+1,mojaveShrubTexture(new Uint8Array(buffer))),failed).catch(failed);
  return()=>{active=false;abort.abort();mapsReady.current=false;cloudReady.current=false;data.m.clearCloudVolume();data.revision.invalidate();for(const t of maps)t?.dispose();activeTextures.current=[];canvas.removeAttribute('data-mojave-atmosphere');canvas.removeAttribute('data-mojave-clouds');};
 },[data,renderer,canvas,invalidate]);
 useEffect(()=>{restoreSceneMeshes(data.scene,data.meshes);return()=>{for(const mesh of data.meshes)if(mesh instanceof InstancedMesh)mesh.dispose();data.scene.clear();Object.values(data.g).forEach(g=>g.dispose());data.dome.dispose();data.scans.shrub.geometry.dispose();data.scans.rock.geometry.dispose();data.m.dispose();data.target.dispose();data.plane.dispose();data.composite.dispose();canvas.removeAttribute('data-mojave-triangles');canvas.removeAttribute('data-mojave-paints');canvas.removeAttribute('data-mojave-cache-bytes');canvas.removeAttribute('data-mojave-cache-target');};},[canvas,data]);
 // Actual orbit control at -1, real B render transaction at 0, existing composer at 1.
 useFrame(()=>{
  const q=quad.current,box=bounds.current,reference=composer?.current?.inputBuffer,h=health.current;if(!q||!box||!reference||reference.width<=0||reference.height<=0||!(actual instanceof PerspectiveCamera)||!mapsReady.current||h.failed||h.lost){if(q)q.visible=false;return;}
  const budget=scenicTargetBudget(reference,renderer.capabilities.maxSamples);if(!budget.withinBudget){failureRef.current(budget.supported?'cache-memory-budget':'cache-format');return;}
  if(syncScenicTarget(data.target,reference)){data.revision.invalidate();allocationValidated.current=false;canvas.setAttribute('data-mojave-cache-bytes',String(budget.bytes));canvas.setAttribute('data-mojave-cache-target',`${reference.width}x${reference.height}:${reference.texture.type}:${budget.effectiveSamples}`);}
  actual.updateMatrixWorld(true);box.getCenter(data.center);data.offset.subVectors(actual.position,data.center);const distance=data.offset.length();data.offset.normalize();
  if(!screenFocused||!hasEye.current){virtualPose(data.offset,distance,data.eye);hasEye.current=true;}
  const deviceFar=deviceFarDepth(box,actual.matrixWorldInverse,data.scratch),extent=sceneDepthAtEye(data.local,data.eye,data.extent),scale=scenicScale(deviceFar,extent.min);
  if(!(extent.min>0&&extent.min*scale>deviceFar&&Math.max(extent.max,SKY_RADIUS)*scale<actual.far-1)){failureRef.current('camera-depth-envelope');return;}
  if(!data.revision.dirty(data.eye,scale,actual.aspect,actual.fov,actual.near,actual.far,timeIndex,rainIntensity,extent.min,reference.height)){q.visible=true;return;}
  // Exact old embedding depth: divide the actual near/far by the same uniform
  // stage scale. Later real transparent rain sees the scenic depth, not sky depth1.
  setScenicDepth(data.virtual,actual.near,actual.far,scale);updateVirtualCamera(data.virtual,actual,data.eye,data.look);data.sky.position.copy(data.eye);data.m.eye.copy(data.eye);data.m.setTime(timeIndex);data.m.setRain(rainIntensity);data.m.setCloudQuality(reference.width);
  try{
   if(!renderScenicPass(renderer,data.scene,data.virtual,data.target,data.clear)||h.failed||h.lost){q.visible=false;canvas.removeAttribute('data-mojave-ready');return;}
   if(renderer.getContext().isContextLost()){h.lost=true;data.revision.invalidate();allocationValidated.current=false;q.visible=false;canvas.removeAttribute('data-mojave-ready');return;}
   // Verify actual scoped framebuffer attachments once per allocation/context,
   // never consume unrelated global renderer GL errors after a context loss.
   if(!allocationValidated.current){if(!verifyScenicTarget(renderer,data.target)){failureRef.current('cache-framebuffer-depth');return;}allocationValidated.current=true;}
   if(!h.ok.slice(0,7).every(Boolean)){failureRef.current('incomplete-scene-paint');return;}
   data.revision.didPaint(data.eye,scale,actual.aspect,actual.fov,actual.near,actual.far,timeIndex,rainIntensity);painted.current++;q.visible=true;if(cloudReady.current)canvas.setAttribute('data-mojave-clouds','volume');canvas.setAttribute('data-mojave-triangles',String(data.triangles));canvas.setAttribute('data-mojave-paints',String(painted.current));
  }catch{failureRef.current('cache-render');}
 });
 // Actual cached depth remains available to the MAIN scene's later transparent
 // objects. No raycast target, no second canvas, no second effect composer.
 return <mesh ref={quad} geometry={data.plane} material={data.composite} visible={false} frustumCulled={false} raycast={noRaycast} renderOrder={500}/>;
}
