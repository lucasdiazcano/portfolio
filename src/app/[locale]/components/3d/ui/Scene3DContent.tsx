'use client';

import { OrbitControls, Lightformer } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { Box3, Group, PerspectiveCamera, Vector3, Mesh, InstancedMesh } from 'three';
import type {EffectComposer as ComposerInstance} from 'postprocessing';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { DynamicLighting, Rain } from '../effects';
import StudioEnvironment from '../effects/StudioEnvironment';
import PipBoyTerminal from './PipBoyTerminal';
import type {DisplaySettings} from '../display/phosphor';
import {fitScreenPlane,snapshotOrbit,restoredOrbit,type OrbitSnapshot} from './pipBoyScreenFocus';
import {SCREEN_CONFIG} from '../config';
import MojaveScenery from '../scenery/MojaveScenery';

// Three camera is a mutable renderer-owned object, not React state.
function setPerspectiveAspect(camera:PerspectiveCamera,aspect:number){camera.aspect=aspect;}
interface Scene3DContentProps {
  scenicBackground?:boolean;
  scenicComposer?:RefObject<ComposerInstance|null>;
  displaySettings:DisplaySettings;
  timeIndex: number;
  rainIntensity: number;
  resetView: number;
  reducedMotion: boolean;
  screenFocused: boolean;
  screenLabel: string;
}

export default function Scene3DContent({ scenicBackground=false,scenicComposer,displaySettings,timeIndex, rainIntensity, resetView, reducedMotion, screenFocused, screenLabel }: Scene3DContentProps) {
  const device = useRef<Group>(null);
  const controls = useRef<OrbitControlsImpl>(null);
  const measured = useRef<Box3 | null>(null);
  const previous = useRef<{ aspect: number; reset: number; focused:boolean } | null>(null);
  const savedOrbit=useRef<OrbitSnapshot|null>(null);
  const screen=useRef<Mesh>(null);
  const camera = useThree(state => state.camera);
  const { width, height } = useThree(state => state.size);
  const canvas = useThree(state => state.gl.domElement);
  const invalidate=useThree(state=>state.invalidate);
  useLayoutEffect(()=>{invalidate();},[invalidate,displaySettings,timeIndex,rainIntensity,resetView,reducedMotion,screenFocused,width,height]);

  useLayoutEffect(()=>{canvas.setAttribute('tabindex','0');canvas.setAttribute('aria-label',screenLabel);return()=>{canvas.removeAttribute('tabindex');canvas.removeAttribute('aria-label')}},[canvas,screenLabel]);
  useLayoutEffect(() => {
    if (!device.current || !controls.current || !(camera instanceof PerspectiveCamera) || width <= 0 || height <= 0) return;
    if (!measured.current) {
      // Measure actual device meshes after Suspense mounts. The 0.25 world-unit
      // pad covers the existing <=.05 translation and small animated rotations.
      device.current.updateWorldMatrix(true, true);
      const box = new Box3().setFromObject(device.current, true);
      if (box.isEmpty()) return;
      measured.current = box.expandByScalar(0.25);
      let meshes = 0, triangles = 0, instances = 0;
      device.current.traverse(object => {
        if (!(object instanceof Mesh)) return;
        const geometry = object.geometry;
        const copies = object instanceof InstancedMesh ? object.count : 1;
        meshes++;
        instances += copies;
        triangles += copies * (geometry.index?.count ?? geometry.attributes.position.count) / 3;
      });
      // Scene-graph counts only, not renderer passes, shadows, or GPU timing.
      canvas.setAttribute('data-device-meshes',String(meshes));
      canvas.setAttribute('data-device-instances',String(instances));
      canvas.setAttribute('data-device-triangles',String(triangles));
    }
    const bounds=measured.current,orbit=controls.current,aspect=width/height,before=previous.current;
    const reset=!before||before.reset!==resetView;
    const entering=screenFocused&&!before?.focused,leaving=!screenFocused&&!!before?.focused;
    const defaultOrbit={direction:new Vector3(0,0,1),relativeZoom:1};
    // Capture the previously visible orbit, not residual damping or a focus camera.
    const snapshot=reset?defaultOrbit:snapshotOrbit(camera.position,orbit.target,bounds,before?.aspect??aspect,camera.fov);
    if(entering){savedOrbit.current=snapshot;canvas.setAttribute('data-saved-orbit-direction',snapshot.direction.toArray().join(','));canvas.setAttribute('data-saved-orbit-zoom',String(snapshot.relativeZoom));const p=camera.position.clone(),t=orbit.target.clone();orbit.enableDamping=false;orbit.update();camera.position.copy(p);orbit.target.copy(t);}
    setPerspectiveAspect(camera,aspect);
    let fitted:number;
    if(screenFocused){
      if(!screen.current)return;
      screen.current.updateWorldMatrix(true,false);
      const fit=fitScreenPlane(screen.current.matrixWorld,SCREEN_CONFIG.width,SCREEN_CONFIG.height,aspect,camera.fov);
      orbit.enabled=false;orbit.enableDamping=false;camera.up.copy(fit.up);camera.position.copy(fit.position);orbit.target.copy(fit.center);camera.lookAt(fit.center);camera.updateProjectionMatrix();
      fitted=fit.distance;canvas.setAttribute('data-focus-screen-size',`${fit.width},${fit.height}`);
    }else{
      const chosen=reset?defaultOrbit:leaving?savedOrbit.current??defaultOrbit:snapshot;
      const next=restoredOrbit(chosen,bounds,aspect,camera.fov);
      camera.up.set(0,1,0);orbit.minDistance=next.min;orbit.maxDistance=next.max;orbit.target.copy(next.center);camera.position.copy(next.position);camera.updateProjectionMatrix();
      orbit.enableDamping=false;orbit.update();orbit.enableDamping=!reducedMotion;orbit.enabled=true;
      fitted=next.fitted;if(leaving)savedOrbit.current=null;canvas.removeAttribute('data-focus-screen-size');
    }
    canvas.setAttribute('data-view-mode',screenFocused?'screen':'device');canvas.setAttribute('data-view-position',camera.position.toArray().join(','));canvas.setAttribute('data-view-target',orbit.target.toArray().join(','));
    previous.current={aspect,reset:resetView,focused:screenFocused};
    // Real measured extent and fit, useful for WebGL diagnostics; no per-frame sampling.
    canvas.setAttribute('data-device-bounds',[bounds.min.toArray(),bounds.max.toArray()].flat().join(','));
    canvas.setAttribute('data-fit-distance',fitted.toFixed(6));
    canvas.setAttribute('data-fit-aspect',aspect.toFixed(6));invalidate();
  }, [camera, canvas, width, height, resetView, screenFocused, reducedMotion,invalidate]);

  const envIntensity = timeIndex === 3 ? 0.43 : timeIndex === 0 ? 0.75 : timeIndex === 2 ? 0.65 : 1.0;
  return (
    <>
      {scenicBackground&&<MojaveScenery composer={scenicComposer} bounds={measured} timeIndex={timeIndex} rainIntensity={rainIntensity} screenFocused={screenFocused}/>}
      <DynamicLighting showStars={!scenicBackground} timeIndex={timeIndex} reducedMotion={reducedMotion || screenFocused} />
      {/* Static local studio reflection sources; no external HDR dependency. */}
      <StudioEnvironment intensity={envIntensity}>
        <Lightformer form="rect" intensity={2.8} position={[0, 5, 5]} scale={[7, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.5} position={[-5, 1, 3]} scale={[2, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.0} position={[5, 2, -4]} scale={[3, 5, 1]} target={[0, 0, 0]} />
      </StudioEnvironment>
      <Rain intensity={rainIntensity} />
      <group ref={device}>
        <PipBoyTerminal displaySettings={displaySettings} rainIntensity={rainIntensity} timeIndex={timeIndex} reducedMotion={reducedMotion} screenFocused={screenFocused} screenRef={screen} />
      </group>
      <OrbitControls ref={controls} enabled={!screenFocused} enableZoom={!screenFocused} enablePan={false} enableDamping={!reducedMotion&&!screenFocused} minDistance={3} maxDistance={100} onEnd={()=>{if(!screenFocused)canvas.setAttribute('data-orbit-end-position',camera.position.toArray().join(','));}} />
    </>
  );
}
