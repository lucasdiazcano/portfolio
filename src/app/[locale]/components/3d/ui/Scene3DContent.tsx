'use client';

import { OrbitControls, Environment, Lightformer } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { Box3, Group, PerspectiveCamera, Vector3, Mesh, InstancedMesh } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { DynamicLighting, Rain } from '../effects';
import PipBoyTerminal from './PipBoyTerminal';
import { fitPipBoyDistance } from './pipBoyCameraFit';

interface Scene3DContentProps {
  timeIndex: number;
  rainIntensity: number;
  resetView: number;
  reducedMotion: boolean;
}

export default function Scene3DContent({ timeIndex, rainIntensity, resetView, reducedMotion }: Scene3DContentProps) {
  const device = useRef<Group>(null);
  const controls = useRef<OrbitControlsImpl>(null);
  const measured = useRef<Box3 | null>(null);
  const previous = useRef<{ aspect: number; reset: number } | null>(null);
  const camera = useThree(state => state.camera);
  const { width, height } = useThree(state => state.size);
  const canvas = useThree(state => state.gl.domElement);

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
      canvas.dataset.deviceMeshes = String(meshes);
      canvas.dataset.deviceInstances = String(instances);
      canvas.dataset.deviceTriangles = String(triangles);
    }
    const bounds = measured.current;
    const center = bounds.getCenter(new Vector3());
    const orbit = controls.current;
    const aspect = width / height;
    const before = previous.current;
    const reset = !before || before.reset !== resetView;
    const offset = camera.position.clone().sub(orbit.target);
    const direction = reset ? new Vector3(0, 0, 1) : offset.clone().normalize();
    const relativeZoom = reset ? 1 : offset.length() / fitPipBoyDistance(bounds, direction, camera.up, before.aspect, camera.fov);
    const fitted = fitPipBoyDistance(bounds, direction, camera.up, aspect, camera.fov);
    const front = fitPipBoyDistance(bounds, new Vector3(0, 0, 1), camera.up, aspect, camera.fov);
    orbit.minDistance = Math.min(3, front * 0.35);
    orbit.maxDistance = Math.max(8, fitted * 2.5, front * 2.5);
    orbit.target.copy(center);
    camera.position.copy(center).addScaledVector(direction, Math.max(orbit.minDistance, Math.min(orbit.maxDistance, fitted * relativeZoom)));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    orbit.update();
    previous.current = { aspect, reset: resetView };
    // Real measured extent and fit, useful for WebGL diagnostics; no per-frame sampling.
    canvas.dataset.deviceBounds = [bounds.min.toArray(), bounds.max.toArray()].flat().join(',');
    canvas.dataset.fitDistance = fitted.toFixed(6);
    canvas.dataset.fitAspect = aspect.toFixed(6);
  }, [camera, canvas, width, height, resetView]);

  const envIntensity = timeIndex === 3 ? 0.43 : timeIndex === 0 ? 0.75 : timeIndex === 2 ? 0.65 : 1.0;
  return (
    <>
      <DynamicLighting timeIndex={timeIndex} reducedMotion={reducedMotion} />
      {/* Static local studio reflection sources; no external HDR dependency. */}
      <Environment frames={1} resolution={128} background={false} environmentIntensity={envIntensity}>
        <Lightformer form="rect" intensity={2.8} position={[0, 5, 5]} scale={[7, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.5} position={[-5, 1, 3]} scale={[2, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.0} position={[5, 2, -4]} scale={[3, 5, 1]} target={[0, 0, 0]} />
      </Environment>
      <Rain intensity={rainIntensity} />
      <group ref={device}>
        <PipBoyTerminal rainIntensity={rainIntensity} timeIndex={timeIndex} reducedMotion={reducedMotion} />
      </group>
      <OrbitControls ref={controls} enableZoom enablePan={false} enableDamping={!reducedMotion} minDistance={3} maxDistance={100} />
    </>
  );
}
