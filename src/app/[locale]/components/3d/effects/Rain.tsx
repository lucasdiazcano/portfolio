'use client';

import { useRef, useMemo, useEffect } from 'react';
import { useFrame,useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MathUtils } from 'three';
import { RAIN_CONFIG } from '../config';
import { RAIN_STREAK,rainVertex,rainFragment } from './rainStreak';

// Bijective 32-bit integer avalanche; deterministic per local sample index.
function rainRandom(index: number) {
  let bits = index >>> 0;
  bits = Math.imul(bits ^ (bits >>> 16), 0x7feb352d);
  bits = Math.imul(bits ^ (bits >>> 15), 0x846ca68b);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

interface RainProps {
  intensity?: number;
}

/**
 * Sistema de partículas de lluvia
 * Crea gotas que caen y se reciclan cuando salen del área visible
 */
export default function Rain({ intensity = 1 }: RainProps) {
  const geometryRef = useRef<THREE.BufferGeometry>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const gl=useThree(s=>s.gl);
  const uniforms=useMemo(()=>({
    uResolution:{value:new THREE.Vector2(1,1)},uDpr:{value:1},
    uShutter:{value:RAIN_STREAK.shutter},uDiameter:{value:RAIN_STREAK.diameter},
    uMaxCssPixels:{value:RAIN_STREAK.maxCssPixels},uMaxDevicePixels:{value:1},uIntensity:{value:0},uExposure:{value:RAIN_STREAK.exposure},
    uColor:{value:new THREE.Color('#d4e4ec')},uOpacity:{value:0},
  }),[]);
  // Query the device cap once per context generation, not per rain frame.
  useEffect(()=>{
    const updateLimit=()=>{
      const ctx=gl.getContext(),mat=materialRef.current;
      if(!mat||ctx.isContextLost())return;
      const range=ctx.getParameter(ctx.ALIASED_POINT_SIZE_RANGE) as Float32Array;
      mat.uniforms.uMaxDevicePixels.value=Math.max(1,Math.floor(range[1]||1));
    };
    updateLimit();
    gl.domElement.addEventListener('webglcontextrestored',updateLimit);
    return ()=>gl.domElement.removeEventListener('webglcontextrestored',updateLimit);
  },[gl]);
  const recycleIndex = useRef(0x9e3779b9);
  
  const { count, area, velocityMin, velocityMax } = RAIN_CONFIG;
  
  // Crear posiciones y velocidades iniciales de las gotas
  const { positions, velocities } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // Posición inicial aleatoria
      pos[i * 3] = (rainRandom(0x50495042 + i * 4) - 0.5) * area.x;      // x
      pos[i * 3 + 1] = (rainRandom(0x50495043 + i * 4) - 0.5) * area.y;          // y
      pos[i * 3 + 2] = (rainRandom(0x50495044 + i * 4) - 0.5) * area.z;  // z
      
      // Velocidad de caída aleatoria
      vel[i] = velocityMin + rainRandom(0x50495045 + i * 4) * (velocityMax - velocityMin);
    }
    
    return { positions: pos, velocities: vel };
  }, [count, area, velocityMin, velocityMax]);
  
  // Static conservative bounds include the entire periodic vertical domain
  // plus the full shutter tail. Never derive frustum bounds from a
  // moving subset of drops.
  const bounds = useMemo(() => {
    const box = new THREE.Box3(
      new THREE.Vector3(-area.x / 2, -area.y / 2, -area.z / 2),
      new THREE.Vector3(area.x / 2, area.y / 2 + velocityMax * RAIN_STREAK.shutter, area.z / 2)
    );
    return { box, sphere: box.getBoundingSphere(new THREE.Sphere()) };
  }, [area, velocityMax]);

  useFrame((_, delta) => {
    if (!geometryRef.current || intensity <= 0) return;
    
    const mat=materialRef.current;
    if(mat){
      mat.uniforms.uResolution.value.set(gl.domElement.width,gl.domElement.height);
      mat.uniforms.uDpr.value=gl.getPixelRatio();
      mat.uniforms.uIntensity.value=MathUtils.clamp(intensity,0,1);
      mat.uniforms.uOpacity.value=mat.uniforms.uIntensity.value*RAIN_CONFIG.maxOpacity;
    }
    const posAttr = geometryRef.current.attributes.position;
    if (!posAttr) return;
    
    const posArray = posAttr.array as Float32Array;
    const vel = velocities;
    
    for (let i = 0; i < count; i++) {
      // Mover gota hacia abajo
      posArray[i * 3 + 1] -= vel[i] * delta * intensity;
      
      // Si la gota sale por abajo, reiniciar arriba
      if (posArray[i * 3 + 1] < -area.y / 2) {
        // Preserve overshoot across the periodic boundary instead of
        // synchronizing many drops to the same top plane on slow frames.
        const overshoot = -area.y / 2 - posArray[i * 3 + 1];
        posArray[i * 3 + 1] = area.y / 2 - (overshoot % area.y);
        posArray[i * 3] = (rainRandom(recycleIndex.current++) - 0.5) * area.x;
        posArray[i * 3 + 2] = (rainRandom(recycleIndex.current++) - 0.5) * area.z;
      }
    }
    
    posAttr.needsUpdate = true;
  });
  
  return (
    // Keep the attribute mounted even while dry; R3F owns its disposal.
    // Invisible points produce no draw call, and useFrame skips movement.
    <points visible={intensity > 0}>
      <bufferGeometry ref={geometryRef} boundingBox={bounds.box} boundingSphere={bounds.sphere}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} usage={THREE.DynamicDrawUsage} />
        <bufferAttribute attach="attributes-aVelocity" args={[velocities, 1]} />
      </bufferGeometry>
      <shaderMaterial ref={materialRef} uniforms={uniforms} vertexShader={rainVertex} fragmentShader={rainFragment} transparent depthTest depthWrite={false} />
    </points>
  );
}
