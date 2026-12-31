'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Text3D, Center } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  MeshStandardMaterial, Material, InstancedMesh, Matrix4, Quaternion, Vector3, Euler, Group, type BufferGeometry,
} from 'three';
import { createRoundedPanelGeometry, createKnurlGeometry, createPanelBatchGeometry, PIPBOY_PANEL_BATCHES, setWearAttribute, type PanelSpec } from './pipBoyGeometry';
import { PipBoyDeviceProps } from '../types';
import { createEnamelTextures } from './pipBoyEnamel';
import { withEnamelWear } from './pipBoyWear';
import { usePipBoyStore } from '../store';
import { KNOB_LAYOUT, KNOB_X, KNOB_Z, knobDetent, approachKnobAngle, type KnobId } from './pipBoyKnobs';

type XYZ = [number, number, number];

function Panel({ size, at, radius, material, rotation, shadow = false }: {
  size: XYZ; at: XYZ; radius: number; material: Material; rotation?: XYZ; shadow?: boolean;
}) {
  const [x, y, z] = size;
  const geometry = useMemo(() => createRoundedPanelGeometry([x, y, z], radius), [x, y, z, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} position={at} rotation={rotation} castShadow={shadow} receiveShadow />;
}

/** Same-material static parts share one draw, retaining all original vertices. */
function PanelBatch({ specs, material, shadow = false, wear }: {
  specs: readonly PanelSpec[]; material: Material; shadow?: boolean; wear?:'paint'|'trim';
}) {
  const geometry = useMemo(() => createPanelBatchGeometry(specs, wear), [specs, wear]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} castShadow={shadow} receiveShadow />;
}

/** Repeated details share one rounded geometry and one draw call. */
function RepeatedPanels({ size, positions, radius, material, rotation, wearSafe=false }: {
  size: XYZ; positions: XYZ[]; radius: number; material: Material; rotation?: XYZ; wearSafe?:boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  const [x, y, z] = size;
  const geometry = useMemo(() => {const g=createRoundedPanelGeometry([x,y,z],radius);return wearSafe?setWearAttribute(g):g;}, [x,y,z,radius,wearSafe]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const [rx, ry, rz] = rotation ?? [0, 0, 0];
    const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz));
    const m = new Matrix4(), v = new Vector3(), scale = new Vector3(1, 1, 1);
    positions.forEach((position, i) => mesh.setMatrixAt(i, m.compose(v.set(...position), q, scale)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }, [positions, rotation]);
  return <instancedMesh ref={ref} args={[geometry, material, positions.length]} receiveShadow />;
}

/** Existing meshes only: stationary carrier, rotating knurled rotor/cap/mark. */
function PhysicalKnob({id,y,index,interactive,reduced,knurl,materials}:{id:KnobId;y:number;index:number;interactive:boolean;reduced:boolean;knurl:BufferGeometry;materials:{darkMetal:Material;knobRidge:Material;steel:Material;mark:Material}}){
  const rotor=useRef<Group>(null);
  const angle=usePipBoyStore(state=>interactive?knobDetent(id,state.currentTabIndex,state.selectedItemIndex,state.isViewingDetail):0);
  useLayoutEffect(()=>{if(rotor.current&&(reduced||!interactive))rotor.current.rotation.z=angle;},[angle,reduced,interactive]);
  useFrame((_,dt)=>{const r=rotor.current;if(r&&interactive&&!reduced&&r.rotation.z!==angle)r.rotation.z=approachKnobAngle(r.rotation.z,angle,dt,false);});
  return <group position={[KNOB_X,y,KNOB_Z]} userData={{pipboyKnob:id}}>
    <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.darkMetal}><cylinderGeometry args={[.14,.14,.055,24]}/></mesh>
    <group ref={rotor}>
      <mesh position={[0,0,.085]} rotation={[Math.PI/2,0,0]} geometry={knurl} material={materials.knobRidge}/>
      <mesh position={[0,0,.155]} rotation={[Math.PI/2,0,0]} material={materials.steel}><cylinderGeometry args={[.086,.086,.025,24]}/></mesh>
      <mesh position={[0,.068,.173]} material={materials.mark} rotation={[0,0,index*.5]}><boxGeometry args={[.028,.055,.009]}/></mesh>
    </group>
  </group>;
}

export default function PipBoyDevice({
  children, hovered, timeIndex = 1, showKnobs = true, showVents = true,
  showStraps = true, showScrews = true, showLED = true, interactiveKnobs=false, reducedMotion=false,
}: PipBoyDeviceProps) {
  const isNight = timeIndex === 3;
  const textures = useMemo(() => createEnamelTextures(), []);
  const materials = useMemo(() => ({
    paint: withEnamelWear(new MeshStandardMaterial({
      map: textures.map, roughnessMap: textures.surface, bumpMap: textures.surface,
      bumpScale: .007, roughness: 1, metalness: 0,
    })),
    trim: withEnamelWear(new MeshStandardMaterial({ color: '#4b5547', roughness: .51, metalness: 0 })),
    rubber: new MeshStandardMaterial({ color: '#353a33', roughness: .92, metalness: 0 }),
    recess: new MeshStandardMaterial({ color: '#171b18', roughness: .86, metalness: 0 }),
    steel: new MeshStandardMaterial({ color: '#a5aea5', roughness: .33, metalness: 1 }),
    darkMetal: new MeshStandardMaterial({ color: '#717c71', roughness: .47, metalness: 1 }),
    knobRidge: new MeshStandardMaterial({ color: '#444b40', roughness: .8, metalness: 0, flatShading: true }),
    mark: new MeshStandardMaterial({ color: '#d1d5ba', roughness: .62, metalness: 0 }),
    slot: new MeshStandardMaterial({ color: '#263027', roughness: .76, metalness: 0 }),
  }), [textures]);
  const knurl = useMemo(() => createKnurlGeometry(), []);
  useEffect(() => () => {
    for (const material of Object.values(materials)) material.dispose();
    textures.dispose();
    knurl.dispose();
  }, [materials, textures, knurl]);

  return (
    <group>
      {/* Layered enclosure and recessed display gasket. The original panels
          are batched only by identical surface material and shadow behavior. */}
      <PanelBatch specs={PIPBOY_PANEL_BATCHES.paint} material={materials.paint} wear="paint" shadow />
      <PanelBatch specs={PIPBOY_PANEL_BATCHES.trim} material={materials.trim} wear="trim" shadow />
      <PanelBatch specs={PIPBOY_PANEL_BATCHES.rubber} material={materials.rubber} />
      <PanelBatch specs={PIPBOY_PANEL_BATCHES.lips} material={materials.darkMetal} />

      <group position={[0, 1.31, .135]}>
        <Center>
          <Text3D font="/fonts/helvetiker_regular.typeface.json" size={.095} height={.018}
            bevelEnabled bevelSize={.004} bevelThickness={.003} bevelSegments={2} curveSegments={4}>
            Lucas Diaz Cano
            <meshStandardMaterial color="#d1d5bd" roughness={.57} metalness={0}
              emissive="#55aa79" emissiveIntensity={isNight ? .12 : 0} />
          </Text3D>
        </Center>
      </group>

      {/* Three tactile front-facing controls in a separate machined side carrier. */}
      {showKnobs && KNOB_LAYOUT.map(({id,y},i)=><PhysicalKnob key={id} id={id} y={y} index={i} interactive={interactiveKnobs} reduced={reducedMotion} knurl={knurl} materials={materials}/>)}

      {/* Recess and physically separated louvers instead of black protruding blocks. */}
      {showVents && (
        <group position={[2.3, 0, .253]}>
          <Panel size={[.238, 1.72, .035]} at={[0, 0, 0]} radius={.015} material={materials.recess} />
          <RepeatedPanels size={[.225, .070, .064]} positions={Array.from({ length: 8 }, (_, i): XYZ => [0, (i - 3.5) * .198, .035])}
            radius={.019} material={materials.darkMetal} rotation={[.12, 0, 0]} />
        </group>
      )}

      {/* Rounded matte elastomer rails on the original straps' footprint. */}
      {showStraps && <PanelBatch specs={PIPBOY_PANEL_BATCHES.straps} material={materials.rubber} shadow />}
      {showStraps && [-1, 1].map(sign => (
        <group key={sign} position={[0, sign * 1.70, -.20]} rotation={[sign * .2, 0, 0]}>
          <RepeatedPanels size={[.035, .29, .035]} positions={[-1.16, -.58, 0, .58, 1.16].map((x): XYZ => [x, 0, .087])}
            radius={.010} material={materials.trim} wearSafe />
        </group>
      ))}

      {/* Bare metal socket collars and distinct dark tool slots. */}
      {showScrews && [[-1.94, 1.26], [1.94, 1.26], [-1.94, -1.26], [1.94, -1.26]].map(([x, y], i) => (
        <group key={i} position={[x, y, .182]} rotation={[0, 0, .4 + i * .7]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.darkMetal}>
            <cylinderGeometry args={[.070, .070, .028, 24]} />
          </mesh>
          <mesh position={[0, 0, .026]} rotation={[Math.PI / 2, 0, 0]} material={materials.steel}>
            <cylinderGeometry args={[.053, .059, .030, 24]} />
          </mesh>
          <mesh position={[0, 0, .043]} material={materials.slot}><boxGeometry args={[.075, .012, .005]} /></mesh>
          <mesh position={[0, 0, .043]} material={materials.slot}><boxGeometry args={[.012, .075, .005]} /></mesh>
        </group>
      ))}

      {showLED && <group position={[1.76, 1.31, .145]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.darkMetal}><cylinderGeometry args={[.06, .06, .036, 20]} /></mesh>
        <mesh position={[0, 0, .027]} scale={[1, 1, .55]}>
          <sphereGeometry args={[.041, 16, 10]} />
          <meshStandardMaterial color="#257d46" roughness={.24} metalness={0} emissive="#55ff85"
            emissiveIntensity={hovered ? 1.15 : .12} />
        </mesh>
      </group>}

      {children}
      {/* Thin dielectric visual cover approximation; no hit interception.
          The display interaction continues to use the original screen plane. */}
      <mesh position={[0, 0, .175]} raycast={() => {}}>
        <planeGeometry args={[3.5, 2.2]} />
        <meshPhysicalMaterial color="#e0f5e8" transparent opacity={.035} roughness={.17}
          metalness={0} ior={1.5} clearcoat={.45} clearcoatRoughness={.12} depthWrite={false} />
      </mesh>
    </group>
  );
}
