'use client';

import { useTexture, Text3D, Center } from '@react-three/drei';
import { PIPBOY_COLORS, PipBoyDeviceProps } from '../types';

/**
 * Modelo 3D del dispositivo Pip-Boy
 * Construido con primitivas de Three.js
 */
export default function PipBoyDevice({ 
  children, 
  hovered,
  timeIndex = 1,
  showKnobs = true,
  showVents = true,
  showStraps = true,
  showScrews = true,
  showLED = true,
}: PipBoyDeviceProps) {
  // Cargar textura del Pip-Boy
  const pipboyTexture = useTexture('/texture-pipboy.png');
  
  // Determinar si es de noche (timeIndex 3 = NIGHT)
  const isNight = timeIndex === 3;
  
  return (
    <group>
      {/* Logo en 3D sobre el margen de la pantalla */}
      <group position={[0, 1.25, 0.12]}>
        <Center>
          <Text3D
            font="/fonts/helvetiker_regular.typeface.json"
            size={0.1}
            height={0.025}
            bevelEnabled
            bevelSize={0.006}
            bevelThickness={0.004}
            bevelSegments={3}
          >
            Lucas Diaz Cano 
            <meshStandardMaterial 
              color={isNight ? "#33ff66" : "#a8a8a8"}
              emissive={isNight ? "#33ff66" : "#404040"}
              emissiveIntensity={isNight ? 0.5 : 0.05}
              metalness={isNight ? 0.3 : 0.6}
              roughness={isNight ? 0.2 : 0.4}
            />
          </Text3D>
        </Center>
      </group>
      
      {/* Cuerpo principal del dispositivo */}
      <mesh position={[0, 0, -0.15]}>
        <boxGeometry args={[4.2, 2.8, 0.4]} />
        <meshStandardMaterial 
          map={pipboyTexture}
          color={PIPBOY_COLORS.deviceBody}
          metalness={0.1}
          roughness={0.85}
        />
      </mesh>

      {/* Bisel superior */}
      <mesh position={[0, 1.5, -0.05]}>
        <boxGeometry args={[4.0, 0.15, 0.5]} />
        <meshStandardMaterial 
          map={pipboyTexture}
          color={PIPBOY_COLORS.deviceAccent} 
          metalness={0.15} 
          roughness={0.8} 
        />
      </mesh>

      {/* Bisel inferior */}
      <mesh position={[0, -1.5, -0.05]}>
        <boxGeometry args={[4.0, 0.15, 0.5]} />
        <meshStandardMaterial 
          map={pipboyTexture}
          color={PIPBOY_COLORS.deviceAccent} 
          metalness={0.15} 
          roughness={0.8} 
        />
      </mesh>

      {/* Panel lateral izquierdo con perillas */}
      <group position={[-2.3, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.3, 2.5, 0.5]} />
          <meshStandardMaterial 
            map={pipboyTexture}
            color={PIPBOY_COLORS.deviceFrame} 
            metalness={0.1} 
            roughness={0.85} 
          />
        </mesh>
        
        {/* Perillas */}
        {showKnobs && [-0.8, 0, 0.8].map((y, i) => (
          <group key={i} position={[-0.1, y, 0.15]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.12, 0.12, 0.15, 16]} />
              <meshStandardMaterial 
                color={hovered && i === 1 ? PIPBOY_COLORS.screenText : PIPBOY_COLORS.deviceMetal} 
                metalness={0.2} 
                roughness={0.7} 
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Panel lateral derecho */}
      <group position={[2.3, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.3, 2.5, 0.5]} />
          <meshStandardMaterial 
            map={pipboyTexture}
            color={PIPBOY_COLORS.deviceFrame} 
            metalness={0.1} 
            roughness={0.85} 
          />
        </mesh>
        
        {/* Ranuras de ventilación */}
        {showVents && [-0.6, -0.3, 0, 0.3, 0.6].map((y, i) => (
          <mesh key={i} position={[0.1, y, 0.1]}>
            <boxGeometry args={[0.1, 0.08, 0.3]} />
            <meshBasicMaterial color="#000000" />
          </mesh>
        ))}
      </group>

      {/* Correas */}
      {showStraps && (
        <>
          <mesh position={[0, 1.7, -0.2]} rotation={[0.2, 0, 0]}>
            <boxGeometry args={[3.5, 0.4, 0.1]} />
            <meshStandardMaterial 
              map={pipboyTexture}
              color={PIPBOY_COLORS.strapLeather} 
              metalness={0}
              roughness={0.95} 
            />
          </mesh>
          <mesh position={[0, -1.7, -0.2]} rotation={[-0.2, 0, 0]}>
            <boxGeometry args={[3.5, 0.4, 0.1]} />
            <meshStandardMaterial 
              map={pipboyTexture}
              color={PIPBOY_COLORS.strapLeather} 
              metalness={0}
              roughness={0.95} 
            />
          </mesh>
        </>
      )}

      {/* Tornillos decorativos */}
      {showScrews && [
        [-1.8, 1.2], [1.8, 1.2], [-1.8, -1.2], [1.8, -1.2]
      ].map(([x, y], i) => (
        <group key={i} position={[x, y, 0.065]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.04, 16]} />
            <meshStandardMaterial
              color={PIPBOY_COLORS.deviceScrew}
              metalness={0.65}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 0, 0.022]} rotation={[0, 0, i * 0.7]}>
            <boxGeometry args={[0.075, 0.014, 0.01]} />
            <meshStandardMaterial color="#1a1a1a" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* LED indicador */}
      {showLED && (
        <mesh position={[1.9, 1.2, 0.1]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshBasicMaterial 
            color={hovered ? PIPBOY_COLORS.ledActive : PIPBOY_COLORS.ledInactive} 
          />
        </mesh>
      )}

      {/* Marco de la pantalla */}
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[3.7, 2.4, 0.08]} />
        <meshStandardMaterial 
          color="#050505" 
          metalness={0.1} 
          roughness={0.9} 
        />
      </mesh>

      {/* Pantalla (children = el mesh con la textura) */}
      {children}

      {/* Vidrio protector CRT por delante de la pantalla (z=0.175 > z=0.15) */}
      <mesh position={[0, 0, 0.175]}>
        <planeGeometry args={[3.5, 2.2]} />
        <meshPhysicalMaterial
          color="#d8f5e5"
          transparent
          opacity={0.075}
          roughness={0.08}
          metalness={0.0}
          ior={1.5}
          reflectivity={0.65}
          clearcoat={1}
          clearcoatRoughness={0.06}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
