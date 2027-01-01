'use client';

import { CITY_PLANTERS, makeTroughGeometry } from './planterTroughGeometry';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState, useMemo, useLayoutEffect, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { Environment, Html, Lightformer, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import { findPath, followPath, type Waypoint } from './navigation';
import styles from './city.module.css';
import Avatar from './Avatar';
import MuseumRooms from './MuseumRooms';
import { advanceMotion, cameraFraction, RUN_SPEED, WALK_SPEED, type Motion } from './locomotion';
import type { BenchmarkTour } from './benchmark';
import PortenoCorner from './PortenoCorner';
import { Block, Sign } from './ScenePrimitives';
import {makeGroundMaterial,applyMetricGroundUV} from './groundRender';
import {makeSidewalkCurbGeometry,sidewalkCenter,type SidewalkSide} from './sidewalkCurbGeometry';
import {buildDistrictFacades} from './facadeGeometry';
import {FacadeWall,FacadeWindows} from './FacadeLayer';
import {useFacadeMaps} from './useFacadeMaps';
import { BUILDINGS, GALLERY, groundHeight, MUSEUM_ROOMS, nearbyExhibit, SPAWN, WORLD_BOUNDS, type MuseumRoom } from './world';

export type CameraView = 'isometric' | 'third-person';
export type NavigationStatus = 'idle' | 'moving' | 'arrived' | 'unreachable';

export interface GameInput {
  view: CameraView;
  zoom: number;
  command: (Waypoint & { room: number | null }) | null;
  keys: Set<string>;
  enabled: boolean;
  yaw: number;
  pitch: number;
  reset: number;
  tour?: BenchmarkTour;
}

interface SceneProps {
  input: MutableRefObject<GameInput>;
  onExhibit: (index: number) => void;
  marker: MutableRefObject<HTMLSpanElement | null>;
  rooms: MuseumRoom[];
  spanish: boolean;
  view: CameraView;
  quality: 'low' | 'high';
  interactive: boolean;
  onReadRoom: (index: number) => void;
  onNavigate: (command: GameInput['command']) => void;
  onNavigationStatus: (status: NavigationStatus) => void;
}

/** Instances repeating scenery blocks (road markings, crosswalks, skyline) into one draw call. */
function InstancedBlocks({ items, color, castShadow = false, receiveShadow = false }: {
  items: { at: [number, number, number]; size: [number, number, number] }[];
  color: string;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const dummy = new THREE.Object3D();
    items.forEach((item, index) => {
      dummy.position.set(item.at[0], item.at[1], item.at[2]);
      dummy.scale.set(item.size[0], item.size[1], item.size[2]);
      dummy.updateMatrix();
      ref.current?.setMatrixAt(index, dummy.matrix);
    });
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
    }
  }, [items]);
  return <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={castShadow} receiveShadow={receiveShadow}>
    <boxGeometry args={[1, 1, 1]} />
    <meshStandardMaterial color={color} roughness={0.85} metalness={0.05} />
  </instancedMesh>;
}

const ROAD_DASHES = Array.from({ length: 8 }, (_, i) => ({ at: [0, 0.005, 23 - i * 4] as [number, number, number], size: [0.13, 0.015, 1.8] as [number, number, number] }));
const CROSSWALK = Array.from({ length: 7 }, (_, i) => ({ at: [-5.4 + i * 1.8, 0.015, 3] as [number, number, number], size: [0.85, 0.02, 3.2] as [number, number, number] }));
const SKYLINE = Array.from({ length: 16 }, (_, i) => ({ at: [-65 + i * 9, 8 + (i % 4) * 3, -75] as [number, number, number], size: [7, 16 + (i % 4) * 6, 8] as [number, number, number] }));

/** Geometry and collision dimensions are unchanged; only the world-metric UV material changes. */
function MetricGround({at,size,surface,quality}:{at:[number,number,number];size:[number,number,number];surface:ReturnType<typeof makeGroundMaterial>;quality:'low'|'high'}){
  const [x,y,z]=at,[w,h,d]=size;
  const geometry=useRef<THREE.BoxGeometry>(null);
  useLayoutEffect(()=>{if(geometry.current)applyMetricGroundUV(geometry.current,[w,h,d],[x,y,z],surface.tileM)},[w,h,d,x,y,z,surface.tileM]);
  return <mesh position={at} material={quality==='low'?surface.lowMaterial:surface.material} castShadow receiveShadow><boxGeometry ref={geometry} args={size}/></mesh>;
}

const CURB_GEOMETRY={west:makeSidewalkCurbGeometry(-1),east:makeSidewalkCurbGeometry(1)};
function MetricSidewalk({side,surface,quality}:{side:SidewalkSide;surface:ReturnType<typeof makeGroundMaterial>;quality:'low'|'high'}){
 const data=side<0?CURB_GEOMETRY.west:CURB_GEOMETRY.east;
 return <mesh position={sidewalkCenter(side)} material={quality==='low'?surface.lowMaterial:surface.material} castShadow receiveShadow><bufferGeometry>
  <bufferAttribute attach="attributes-position" args={[data.positions,3]}/>
  <bufferAttribute attach="attributes-normal" args={[data.normals,3]}/>
  <bufferAttribute attach="attributes-uv" args={[data.uv,2]}/>
  <bufferAttribute attach="attributes-color" args={[data.colors,3]}/>
  <bufferAttribute attach="index" args={[data.indices,1]}/>
 </bufferGeometry></mesh>;
}
/** Provides a readable, walkable district and a walkable museum of the owner’s career. */
function District({ rooms, spanish, view, quality, cutaway }: Pick<SceneProps, 'rooms' | 'spanish' | 'view' | 'quality'> & { cutaway: boolean }) {
  const surfaces=useMemo(()=>({road:makeGroundMaterial('asphalt'),sidewalk:makeGroundMaterial('concrete')}),[]);
  const facades=useMemo(()=>({isometric:buildDistrictFacades(BUILDINGS,'isometric'),'third-person':buildDistrictFacades(BUILDINGS,'third-person')}),[]);
  const facade=facades[view];
  const facadeMaps=useFacadeMaps(view==='third-person',quality);
  useLayoutEffect(()=>{surfaces.road.setQuality(quality);surfaces.sidewalk.setQuality(quality)},[surfaces,quality]);
  useEffect(()=>()=>{surfaces.road.dispose();surfaces.sidewalk.dispose()},[surfaces]);
  return <>
    <color attach="background" args={['#b8bfc0']} />
    <fog attach="fog" args={['#c2c4be', 30, 112]} />
    <Environment resolution={128} frames={1} environmentIntensity={0.38}>
      <Lightformer form="ring" intensity={1.8} position={[0, 14, 0]} rotation={[Math.PI / 2, 0, 0]} scale={22} color="#dceaf2" />
      <Lightformer form="rect" intensity={2.4} position={[-18, 9, 14]} scale={[14, 6, 1]} color="#ffd5a6" />
      <Lightformer form="rect" intensity={1.1} position={[16, 4, -12]} scale={[18, 5, 1]} color="#89adc0" />
    </Environment>
    <hemisphereLight args={['#e4eaec', '#6c5a49', 1.55]} />
    <directionalLight position={[-15, 25, 18]} intensity={2.9} color="#ffd4a3" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-32} shadow-camera-right={32} shadow-camera-top={32} shadow-camera-bottom={-32} shadow-normalBias={0.04} shadow-bias={-0.0005} shadow-radius={2.5} />
    <MetricGround at={[0, -0.22, -5]} size={[100, 0.4, 120]} surface={surfaces.road} quality={quality} />
    <MetricSidewalk side={-1} surface={surfaces.sidewalk} quality={quality} />
    <MetricSidewalk side={1} surface={surfaces.sidewalk} quality={quality} />
    <Block at={[0, -0.02, GALLERY.z]} size={[GALLERY.width, 0.22, GALLERY.depth]} color="#cec7b6" />
    <InstancedBlocks items={ROAD_DASHES} color="#cdc2a2" receiveShadow />
    {[-1, 1].map((side) => <Block key={side} at={[side * 8.8, 0.04, 7]} size={[0.08, 0.03, 30]} color="#d6bb88" />)}
    <InstancedBlocks items={CROSSWALK} color="#e1dccb" receiveShadow />
    {BUILDINGS.map((building, index) => {
      const b = { ...building, height: view === 'isometric' ? Math.min(building.height, 6) : building.height };
      return <group key={index}>
      <FacadeWall key={view} data={facade.walls[index]} color={b.color} building={index} maps={facadeMaps} quality={quality} perspective={view==='third-person'} />
      <Block at={[b.x, b.height, b.z]} size={[b.width + 0.5, 0.35, b.depth + 0.5]} color="#b3b0a5" />
      <Block at={[b.x, 1.3, b.z + b.depth / 2 + 0.08]} size={[b.width, 2.6, 0.15]} color="#343e43" />
    </group>; })}
    <FacadeWindows key={view} frames={facade.frames} panes={facade.panes} />
    <PortenoCorner rooms={rooms} spanish={spanish} cutaway={cutaway} />
    <MuseumRooms rooms={rooms} spanish={spanish} cutaway={cutaway} />
    <Sign text="DISTRITO" at={[-17, view === 'isometric' ? 5.3 : 10.2, 14.1]} size={1.2} color="#d7ffb1" />
    <Sign text="BUENOS AIRES / 01" at={[-17, view === 'isometric' ? 4.7 : 8.9, 14.1]} size={0.22} />
    <Sign text="ESTUDIO" at={[17, 3.2, 16.1]} size={0.65} />
    <Sign text="LUCAS DIAZ CANO" at={[17, 2.2, 16.1]} size={0.25} color="#d7ffb1" />
    <Sign text="LABORATORIO" at={[18, 3.6, -1.4]} size={0.47} color="#d7ffb1" />
    <PlanterTroughs />
    {CITY_PLANTERS.map(([x,z]) => <group key={`planter-${x}`}>
      {[0,1,2].map(n => <mesh key={n} position={[x,1.2,z-1.2+n*1.2]} castShadow><icosahedronGeometry args={[.85,0]}/><meshStandardMaterial color="#586d55"/></mesh>)}
    </group>)}
    {/* Distant silhouettes are scenery outside the accessible district (instanced, no shadows). */}
    <InstancedBlocks items={SKYLINE} color="#7e8589" />
  </>;
}

/** Two genuine open planters in one opaque batch; existing plants preserved. */
const troughData=makeTroughGeometry();
function PlanterTroughs(){
 return <mesh castShadow receiveShadow><bufferGeometry>
  <bufferAttribute attach="attributes-position" args={[troughData.positions,3]} />
  <bufferAttribute attach="attributes-normal" args={[troughData.normals,3]} />
  <bufferAttribute attach="attributes-color" args={[troughData.colors,3]} />
  <bufferAttribute attach="index" args={[troughData.indices,1]} />
 </bufferGeometry><meshStandardMaterial vertexColors roughness={.91} metalness={0}/></mesh>;
}
/** Follows click routes or manual controls, opens rooms on arrival and preserves position across cameras. */
function Player({ input, onExhibit, marker, rooms, onReadRoom, onNavigate, onNavigationStatus, onInside, quality, view }: Omit<SceneProps, 'spanish' | 'interactive'> & { onInside: (inside: boolean) => void }) {
  const motion = useRef<Motion>({ ...SPAWN, vx: 0, vz: 0, heading: Math.PI, distance: 0, speed: 0 });
  const lastExhibit = useRef(-1);
  const lastView = useRef<CameraView | null>(null);
  const inside = useRef(false);
  const route = useRef<Waypoint[]>([]);
  const lastCommand = useRef<GameInput['command']>(null);
  const destination = useRef<THREE.Group>(null);
  const cameraReady = useRef(false);
  const lastReset = useRef(0);
  const target = useRef(new THREE.Vector3());
  const focus = useRef(new THREE.Vector3());
  useFrame(({ camera, size }, elapsed) => {
    const delta = Math.min(elapsed, 0.05);
    const control = input.current;
    if (control.reset !== lastReset.current) {
      Object.assign(motion.current, SPAWN, { vx: 0, vz: 0, heading: Math.PI, distance: 0, speed: 0 });
      lastReset.current = control.reset;
      cameraReady.current = false;
      route.current = [];
      onNavigate(null);
      onNavigationStatus('idle');
    }
    if (lastView.current !== control.view) {
      cameraReady.current = false;
      lastView.current = control.view;
      route.current = [];
      onNavigate(null);
      motion.current.vx = motion.current.vz = motion.current.speed = 0;
      onNavigationStatus('idle');
    }
    const keys = control.keys;
    let forward = 0;
    let side = 0;
    if (control.enabled) {
      forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
      side = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    }
    const touring = control.tour?.active ?? false;
    if (touring && control.tour) {
      forward = control.tour.direction(motion.current.x, motion.current.z, performance.now());
      side = 0;
    }
    const manual = forward !== 0 || side !== 0;
    if (manual && control.command) {
      onNavigate(null);
      route.current = [];
      onNavigationStatus('idle');
    }
    if (control.command !== lastCommand.current) {
      lastCommand.current = control.command;
      route.current = control.command ? findPath(motion.current, control.command) : [];
      if (control.command) {
        onNavigationStatus(route.current.length ? 'moving' : 'unreachable');
        if (!route.current.length) onNavigate(null);
      }
    }
    if (control.enabled && control.view === 'isometric' && control.command && route.current.length) {
      const safe = followPath(motion.current, route.current, delta, keys.has('ShiftLeft') || keys.has('ShiftRight'));
      if (!safe) { onNavigate(null); onNavigationStatus('unreachable'); }
      else if (!route.current.length) {
        const room = control.command.room;
        onNavigate(null);
        motion.current.vx = motion.current.vz = motion.current.speed = 0;
        onNavigationStatus('arrived');
        if (room !== null) onReadRoom(room);
      }
    } else {
      advanceMotion(motion.current, forward, side, control.view === 'isometric' ? Math.PI / 4 : control.yaw, !touring && (keys.has('ShiftLeft') || keys.has('ShiftRight')), control.enabled || touring, delta);
    }
    const { x, z } = motion.current;
    const inMuseum = Math.abs(x) < 9.5 && z < -7.8 && z > -47;
    if (inMuseum !== inside.current) { inside.current = inMuseum; onInside(inMuseum); }
    if (destination.current) {
      destination.current.visible = control.view === 'isometric' && control.command !== null;
      if (control.command) {
        destination.current.position.set(control.command.x, groundHeight(control.command.x, control.command.z) + 0.04, control.command.z);
        const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.14;
        destination.current.scale.set(pulse, 1, pulse);
      }
    }
    if (control.view === 'isometric') {
      if (camera instanceof THREE.OrthographicCamera) {
        const zoom = Math.min(size.width / 30, size.height / 24) * control.zoom;
        if (Math.abs(camera.zoom - zoom) > 0.001) { camera.zoom = zoom; camera.updateProjectionMatrix(); }
      }
      target.current.set(x + 18, 18.8, z + 18);
      if (!cameraReady.current) { camera.position.copy(target.current); focus.current.set(x, 0.8, z); cameraReady.current = true; }
      camera.position.lerp(target.current, 1 - Math.exp(-8 * delta));
      focus.current.lerp(target.current.set(x, 0.8, z), 1 - Math.exp(-8 * delta));
      camera.lookAt(focus.current);
    }
    const exhibit = nearbyExhibit(x, z, rooms.length);
    if (exhibit !== lastExhibit.current) { lastExhibit.current = exhibit; onExhibit(exhibit); }
    if (marker.current) {
      marker.current.style.setProperty('left', `${(x - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * 100}%`);
      marker.current.style.setProperty('top', `${(z - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) * 100}%`);
    }
    if (control.view === 'isometric') return;
    // Running opens the framing slightly; walls always take precedence over that distance.
    const distance = 4.8 + Math.max(0, (motion.current.speed - WALK_SPEED) / (RUN_SPEED - WALK_SPEED)) * 0.6;
    const camX = x + Math.sin(control.yaw) * distance;
    const camZ = z + Math.cos(control.yaw) * distance;
    const safe = cameraFraction(x, z, camX, camZ);
    target.current.set(x + (camX - x) * safe, 2.7 + control.pitch, z + (camZ - z) * safe);
    if (!cameraReady.current) {
      camera.position.copy(target.current);
      focus.current.set(x, 1.4, z);
      cameraReady.current = true;
    }
    camera.position.lerp(target.current, 1 - Math.exp(-10 * delta));
    const smoothedSafe = cameraFraction(x, z, camera.position.x, camera.position.z);
    camera.position.x = x + (camera.position.x - x) * smoothedSafe;
    camera.position.z = z + (camera.position.z - z) * smoothedSafe;
    focus.current.lerp(target.current.set(x, 1.4, z), 1 - Math.exp(-16 * delta));
    camera.lookAt(focus.current);
  });
  return <><Avatar motion={motion} quality={quality} isometric={view==='isometric'} /><group ref={destination} visible={false}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.27, 0.34, 32]} /><meshBasicMaterial color="#d7ff9e" depthWrite={false} /></mesh>
  </group></>;
}

/** Composes interchangeable cameras without remounting the player or resetting its position. */
export default function CityScene(props: SceneProps) {
  const [inside, setInside] = useState(false);
  const cutaway = props.view === 'isometric' && inside;
  return <>
    {props.view === 'isometric' ? <OrthographicCamera makeDefault position={[18, 18.8, 33]} zoom={30} near={0.1} far={200} /> : <PerspectiveCamera makeDefault fov={55} near={0.1} far={200} />}
    <District rooms={props.rooms} spanish={props.spanish} view={props.view} quality={props.quality} cutaway={cutaway} />
    <Player {...props} onInside={setInside} />
    {props.view === 'isometric' && <>
      <mesh position={[0, 0.15, -15]} rotation={[-Math.PI / 2, 0, 0]} onClick={(event) => {
        if (!props.input.current.enabled || props.input.current.tour?.active) return;
        event.stopPropagation();
        props.onNavigate({ x: event.point.x, z: event.point.z, room: null });
      }}>
        <planeGeometry args={[50, 78]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      {props.interactive && props.rooms.map((room, index) => <Html key={room.brandId} center position={[MUSEUM_ROOMS[index].x, 1.1, MUSEUM_ROOMS[index].z]} zIndexRange={[2, 0]}>
        <button className={styles.roomPin} style={{ borderColor: index === 0 ? '#c1d72f' : undefined }} aria-label={`${props.spanish ? 'Visitar' : 'Visit'} ${room.label}`} onClick={(event) => {
          event.stopPropagation();
          if (!props.input.current.enabled) return;
          props.onNavigate({ x: MUSEUM_ROOMS[index].x, z: MUSEUM_ROOMS[index].z, room: index });
        }}><span>{String(index + 1).padStart(2, '0')}</span>{room.label}<small>{props.spanish ? 'Visitar y leer' : 'Visit and read'} ↗</small></button>
      </Html>)}
    </>}
  </>;
}
