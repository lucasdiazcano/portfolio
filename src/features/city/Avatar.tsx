'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { FACE_TEXTURE } from './assets';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HumanAvatarRig, disposeHumanModel } from './avatarHumanRig';
import { AvatarResourceOwner, OptionalAvatarResource } from './avatarResourceOwner';
import { makeOriginalAvatarHead } from './avatarOriginalHead';
import { makeAvatarTorso } from './avatarTorsoGeometry';
import { makeAvatarFootwear } from './avatarFootwearGeometry';
import { RUN_SPEED, WALK_SPEED, type Motion } from './locomotion';
import { advanceFeet, bodyHeight, createFeet, HIP_HEIGHT, solveLeg } from './gait';

/** Rounded low-poly garment or limb, aligned vertically around its center. */
function Segment({ at, radius, length, color, roughness = 0.88 }: { at: [number, number, number]; radius: number; length: number; color: string; roughness?: number }) {
  return <mesh position={at} castShadow receiveShadow><capsuleGeometry args={[radius, length, 3, 8]} /><meshStandardMaterial color={color} roughness={roughness} /></mesh>;
}

/** Original authored stylized head. The known portrait is not stretched
 * over unobserved skull geometry, and is shown separately as an ID badge. */
function OriginalHead(){
 const geometry=useMemo(()=>makeOriginalAvatarHead(),[]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} dispose={null} castShadow><meshStandardMaterial vertexColors roughness={.76} metalness={0}/></mesh>;
}
/** Fitted rigid garment/equipment assembly shares the existing torso group;
 * geometry is generated once, with no per-frame skin/texture work. */
function OriginalTorso(){
 const geometry=useMemo(()=>makeAvatarTorso(),[]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} dispose={null} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={.87} metalness={0}/></mesh>;
}
/** Each original shoe remains under its existing independently animated foot
 * transform. Only geometry/material changed, not gait or ground anchors. */
function OriginalFootwear({side}:{side:-1|1}){
 const geometry=useMemo(()=>makeAvatarFootwear(side),[side]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} dispose={null} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={.88} metalness={0}/></mesh>;
}
function PortraitBadge(){
 const [portrait,setPortrait]=useState<THREE.Texture|null>(null);
 useEffect(()=>{
  const lease=new OptionalAvatarResource<THREE.Texture>();
  void lease.load(()=>new THREE.TextureLoader().loadAsync(FACE_TEXTURE)).then(texture=>{
   if(texture&&lease.isActive)setPortrait(texture);
  });
  return ()=>lease.dispose();
 },[]);
 if(!portrait)return null;
 return <mesh position={[.17,1.29,.190]}>
  <planeGeometry args={[.105,.105*557/384]}/>
  <meshBasicMaterial map={portrait} toneMapped={false} side={THREE.FrontSide}/>
 </mesh>;
}
/** Creates a soft radial contact shadow texture once per avatar instance. */
function useContactShadowTexture() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(18, 22, 26, 0.48)');
      grad.addColorStop(0.55, 'rgba(18, 22, 26, 0.18)');
      grad.addColorStop(1, 'rgba(18, 22, 26, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function releaseHuman(rig:HumanAvatarRig){
  if(!rig.model.getObjectByName('CityPortraitBadge'))rig.badgeGeometry.dispose();
  disposeHumanModel(rig.model);
}
/** Local articulated rig with world-anchored foot contacts, two-bone legs and a relaxed breathing idle. */
export default function Avatar({ motion, quality, isometric }: { motion: MutableRefObject<Motion>; quality:'low'|'high'; isometric:boolean }) {
  const width=useThree(state=>state.size.width);
  const asset=quality==='low'||isometric||width<600?'/city/avatar/human-low.glb':'/city/avatar/human-mid.glb';
  const [human,setHuman]=useState<HumanAvatarRig|null>(null);
  const humanRef=useRef<HumanAvatarRig|null>(null);
  const ownedHumans=useMemo(()=>new AvatarResourceOwner(releaseHuman),[]);

  // Keep the previous loaded appearance during quality/camera changes. The
  // controller remains mounted, so no position, phase or anchor reset occurs.
  useEffect(()=>{
    let active=true;
    async function load(){
      let scene:THREE.Object3D|undefined,rig:HumanAvatarRig|undefined,portrait:THREE.Texture|undefined;
      try{
        scene=(await new GLTFLoader().loadAsync(asset)).scene;
        if(!active){disposeHumanModel(scene);return;}
        rig=new HumanAvatarRig(scene);
        try{
          portrait=await new THREE.TextureLoader().loadAsync(FACE_TEXTURE);
          portrait.colorSpace=THREE.SRGBColorSpace;
        }catch{ /* The model remains usable if the local ID image is unavailable. */ }
        if(!active){portrait?.dispose();rig.badgeGeometry.dispose();disposeHumanModel(scene);return;}
        if(portrait){const badge=rig.makeBadge(portrait);badge.name='CityPortraitBadge';scene.add(badge);}
        scene.name='CityLicensedHuman';scene.userData.avatarAsset=asset;scene.userData.avatarReach=rig.reach;
        // Register before scheduling React state: even an uncommitted async
        // result is owned and released during a superseding commit/unmount.
        ownedHumans.register(rig);
        setHuman(rig);
      }catch(error){
        if(!scene?.getObjectByName('CityPortraitBadge')){portrait?.dispose();rig?.badgeGeometry.dispose();}
        if(scene)disposeHumanModel(scene);
        if(active)console.warn('City human model unavailable; keeping the current avatar.',error);
      }
    }
    void load();
    return ()=>{active=false;};
  },[asset,ownedHumans]);
  useLayoutEffect(()=>{
    humanRef.current=human;
    if(human)ownedHumans.commit(human);
    return ()=>{if(humanRef.current===human)humanRef.current=null;};
  },[human,ownedHumans]);
  useEffect(()=>()=>ownedHumans.disposeAll(),[ownedHumans]);
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const hips = useRef<THREE.Group>(null);
  const thighs = useRef<(THREE.Group | null)[]>([]);
  const knees = useRef<(THREE.Group | null)[]>([]);
  const feet = useRef<(THREE.Group | null)[]>([]);
  const arms = useRef<(THREE.Group | null)[]>([]);
  const elbows = useRef<(THREE.Group | null)[]>([]);
  const anchors = useRef(createFeet(motion.current));
  const previous = useRef({ x: motion.current.x, z: motion.current.z, distance: motion.current.distance });
  const rig = useRef({ down: new THREE.Vector3(0, -1, 0), upper: new THREE.Vector3(), lower: new THREE.Vector3(), upperQ: new THREE.Quaternion(), lowerQ: new THREE.Quaternion(), footQ: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) });
  const activity = useRef(0);
  const clock = useRef(0);
  const shadowTexture = useContactShadowTexture();
  useFrame((_, elapsed) => {
    const dt = Math.min(elapsed, 0.05);
    const state = motion.current;
    if (state.distance < previous.current.distance || Math.hypot(state.x - previous.current.x, state.z - previous.current.z) > 1) anchors.current = createFeet(state);
    Object.assign(previous.current, { x: state.x, z: state.z, distance: state.distance });
    advanceFeet(anchors.current, state, dt);
    const baseHeight = bodyHeight(state, anchors.current);
    clock.current += dt;
    activity.current = THREE.MathUtils.damp(activity.current, Math.min(state.speed / WALK_SPEED, 1), 14, dt);
    const weight = activity.current;
    const run = THREE.MathUtils.clamp((state.speed - WALK_SPEED) / (RUN_SPEED - WALK_SPEED), 0, 1);
    const stride = (anchors.current[0].x - anchors.current[1].x) * Math.sin(state.heading) + (anchors.current[0].z - anchors.current[1].z) * Math.cos(state.heading);
    if (root.current) {
      root.current.position.set(state.x, baseHeight, state.z);
      root.current.rotation.y = state.heading;
    }
    if(humanRef.current){
      humanRef.current.pose(state,anchors.current,baseHeight,weight,run,stride,clock.current);
      return;
    }
    if (hips.current) hips.current.rotation.y = 0;
    if (torso.current) {
      torso.current.rotation.set(0.07 * weight + run * 0.1, -stride * 0.12 * weight, (anchors.current[0].y - anchors.current[1].y) * 0.15 * weight);
      torso.current.position.y = Math.sin(clock.current * 2) * 0.009 * (1 - weight);
    }
    for (let index = 0; index < 2; index++) {
      const anchor = anchors.current[index];
      const cos = Math.cos(state.heading);
      const sin = Math.sin(state.heading);
      const offsetX = anchor.x - state.x;
      const offsetZ = anchor.z - state.z;
      const localX = cos * offsetX - sin * offsetZ - (index === 0 ? -0.155 : 0.155);
      const localZ = sin * offsetX + cos * offsetZ;
      const localY = anchor.y - baseHeight - HIP_HEIGHT;
      const swing = Math.atan2(localZ, -localY) * weight;
      const solution = solveLeg(localX, localY, localZ);
      const vectors = rig.current;
      vectors.upper.fromArray(solution.knee).normalize();
      vectors.lower.set(solution.ankle[0] - solution.knee[0], solution.ankle[1] - solution.knee[1], solution.ankle[2] - solution.knee[2]).normalize();
      vectors.upperQ.setFromUnitVectors(vectors.down, vectors.upper);
      vectors.lowerQ.setFromUnitVectors(vectors.down, vectors.lower);
      const thigh = thighs.current[index];
      const knee = knees.current[index];
      const foot = feet.current[index];
      const arm = arms.current[index];
      const elbow = elbows.current[index];
      if (thigh) thigh.quaternion.copy(vectors.upperQ);
      if (knee) knee.quaternion.copy(vectors.upperQ).invert().multiply(vectors.lowerQ);
      if (foot) {
        vectors.footQ.setFromAxisAngle(vectors.up, anchor.yaw - state.heading);
        foot.quaternion.copy(vectors.lowerQ).invert().multiply(vectors.footQ);
      }
      if (arm) arm.rotation.x = swing * 0.75;
      if (elbow) elbow.rotation.x = -0.18 - run * 0.85 - Math.max(0, -swing) * 0.2 * weight;
    }
  });
  return <group ref={root}>
    <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[1.05, 1.05]} />
      <meshBasicMaterial map={shadowTexture} transparent depthWrite={false} />
    </mesh>
    {human?<primitive object={human.model} dispose={null} />:<>
    <group ref={hips}>
      <Segment at={[0, 0.85, 0]} radius={0.18} length={0.08} color="#293f4c" />
      {[-1, 1].map((side, index) => <group key={side} ref={(value) => { thighs.current[index] = value; }} position={[side * 0.155, 0.86, 0]}>
        <Segment at={[0, -0.19, 0]} radius={0.115} length={0.22} color="#293f4c" />
        <group ref={(value) => { knees.current[index] = value; }} position={[0, -0.38, 0]}>
          <Segment at={[0, -0.19, 0]} radius={0.095} length={0.23} color="#243746" />
          <group ref={(value) => { feet.current[index] = value; }} position={[0, -0.37, 0]}>
            <OriginalFootwear side={side===-1?-1:1} />
          </group>
        </group>
      </group>)}
    </group>
    <group ref={torso}>
      <OriginalTorso />
      <PortraitBadge />
      <Segment at={[0, 1.53, 0]} radius={0.09} length={0.12} color="#c39a7d" />
      {[-1, 1].map((side, index) => <group key={side}>
        <group ref={(value) => { arms.current[index] = value; }} position={[side * 0.34, 1.39, 0]} rotation={[0, 0, side * 0.08]}>
          <Segment at={[0, -0.14, 0]} radius={0.105} length={0.15} color="#b96846" />
          <group ref={(value) => { elbows.current[index] = value; }} position={[0, -0.29, 0]}>
            <Segment at={[0, -0.12, 0]} radius={0.085} length={0.15} color="#ad603f" />
            <Segment at={[0, -0.28, 0]} radius={0.073} length={0.04} color="#c39a7d" />
          </group>
        </group>
      </group>)}
      <OriginalHead />
    </group>
    </>}
  </group>;
}
