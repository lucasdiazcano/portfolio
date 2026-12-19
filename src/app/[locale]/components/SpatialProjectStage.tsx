'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import styles from './SpatialProjectStage.module.css';

type Project = 'documentary-engine' | 'wiel' | 'city';
type Props = { locale: 'es' | 'en'; activeProject?: Project; className?: string };
const tones: Record<Project, number> = {
  'documentary-engine': 0x5aaefc,
  wiel: 0xb9ddff,
  city: 0x8d9bf6,
};

function solid(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material,
  x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function rail(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material,
  x: number, y: number, z: number, angle: number) {
  const mesh = solid(parent, geometry, material, x, y, z);
  mesh.rotation.z = angle;
  return mesh;
}

export function SpatialProjectStage({ locale, activeProject = 'documentary-engine', className }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const selected = useRef(activeProject);
  const redraw = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    selected.current = activeProject;
    redraw.current?.();
  }, [activeProject]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = matchMedia('(pointer: fine)');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    const focus = new THREE.Vector3(0, 0.165, 0);
    camera.position.set(3.65, 2.05, 7.25);
    camera.lookAt(focus);

    const dark = new THREE.MeshStandardMaterial({ color: 0x182535, metalness: .55, roughness: .36 });
    const black = new THREE.MeshStandardMaterial({ color: 0x080f19, metalness: .36, roughness: .57 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x607389, metalness: .66, roughness: .29 });
    const matte = new THREE.MeshStandardMaterial({ color: 0x273447, metalness: .38, roughness: .73 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x94aac0, metalness: .7, roughness: .37 });
    const signalColor = new THREE.Color(tones[selected.current]);
    const signal = new THREE.MeshStandardMaterial({
      color: signalColor, emissive: signalColor, emissiveIntensity: .43, metalness: .15, roughness: .46,
    });
    const optic = new THREE.MeshPhysicalMaterial({
      color: 0x122c48, metalness: .54, roughness: .24, clearcoat: .7, clearcoatRoughness: .19,
    });
    const lightBlue = new THREE.MeshBasicMaterial({color: signalColor});
    const instrument = new THREE.Group();
    scene.add(instrument);
    instrument.rotation.y = -.19;
    instrument.rotation.z = -.07;

    // A cast footing, not a luminous UI card.
    const stand = new THREE.Group();
    instrument.add(stand);
    const foot = solid(stand, new THREE.CylinderGeometry(.97, 1.13, .16, 10), dark, 0, -1.27, -.12);
    foot.rotation.y = Math.PI / 10;
    const deck = solid(stand, new THREE.CylinderGeometry(.78, .87, .10, 10), steel, 0, -1.145, -.12);
    deck.rotation.y = Math.PI / 10;
    const support = solid(stand, new THREE.BoxGeometry(.48, .52, .52), dark, 0, -.94, -.18);
    support.rotation.x = .18;
    for (const x of [-.44, .44]) {
      const bearing = solid(stand, new THREE.CylinderGeometry(.235,.26,.47,12), matte, x, -.97, -.12);
      bearing.rotation.z = Math.PI * .5;
      const cap = solid(stand, new THREE.CylinderGeometry(.16,.16,.04,12), steel, x * 1.55,-.97,-.12);
      cap.rotation.z = Math.PI * .5;
    }

    const head = new THREE.Group();
    head.position.y = .22;
    instrument.add(head);
    const chassis = solid(head, new THREE.CylinderGeometry(1,1.12,.43,12), dark, 0,0,-.22);
    chassis.rotation.x = Math.PI / 2;
    const back = solid(head, new THREE.CylinderGeometry(.85,.93,.29,12), black, 0,0,-.55);
    back.rotation.x = Math.PI / 2;

    const gimbal = new THREE.Group();
    const cage = new THREE.Group();
    head.add(gimbal,cage);
    cage.rotation.set(.36,-.49,-.36);
    for (let i=0; i<4; i++) {
      const segment = solid(cage, new THREE.TorusGeometry(1.34,.067,8,24,Math.PI*.392), steel);
      segment.rotation.z = i * Math.PI / 2 + .11;
      const seam = solid(cage, new THREE.TorusGeometry(1.39,.012,6,14,Math.PI*.22), trim);
      seam.rotation.z = i * Math.PI / 2 + .18;
    }
    const joint = new THREE.CylinderGeometry(.125,.15,.19,10);
    for (let i=0; i<4; i++) {
      const a = i * Math.PI/2;
      const pivot = solid(cage,joint,dark,Math.cos(a)*1.33,Math.sin(a)*1.33,0);
      pivot.rotation.z=a+Math.PI/2;
    }
    gimbal.rotation.set(-.16,.16,.06);
    solid(gimbal,new THREE.TorusGeometry(1.087,.109,10,64),dark,0,0,.012);
    solid(gimbal,new THREE.TorusGeometry(1.125,.021,6,64),trim,0,0,.091);
    solid(gimbal,new THREE.TorusGeometry(.985,.052,8,64),black,0,0,.11);
    solid(gimbal,new THREE.TorusGeometry(.951,.011,5,64),steel,0,0,.15);
    for (let i=0; i<18; i++) {
      const a=i*Math.PI/9;
      const key=new THREE.BoxGeometry(i%3===0 ? .17 : .10,.033,.09);
      rail(gimbal,key,i%3===0?steel:matte,1.126*Math.cos(a),1.126*Math.sin(a),.12,a);
    }
    const barrel = solid(gimbal,new THREE.CylinderGeometry(.82,.90,.24,48),black,0,0,.11);
    barrel.rotation.x=Math.PI/2;
    const lens = solid(gimbal,new THREE.SphereGeometry(.81,40,24),optic,0,0,.22);
    lens.scale.z=.215;
    solid(gimbal,new THREE.TorusGeometry(.803,.03,8,64),steel,0,0,.24);
    solid(gimbal,new THREE.TorusGeometry(.748,.012,6,64),signal,0,0,.26);
    const spectral = new THREE.Group();
    spectral.position.z=.39;
    gimbal.add(spectral);
    const field = solid(spectral,new THREE.TorusGeometry(.58,.009,6,72,Math.PI*.64),lightBlue);
    field.rotation.z=.4;
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      rail(spectral,new THREE.BoxGeometry(i%3===0?.038:.019,.008,.01),lightBlue,.61*Math.cos(a),.61*Math.sin(a),.01,a);
    }

    const symbols: Record<Project, THREE.Group> = {
      'documentary-engine':new THREE.Group(), wiel:new THREE.Group(), city:new THREE.Group()
    };
    Object.values(symbols).forEach(node=>{node.position.set(0,0,.47);gimbal.add(node);});
    const frame=symbols['documentary-engine'];
    rail(frame,new THREE.BoxGeometry(.62,.025,.028),lightBlue,0,.205,0,0);
    rail(frame,new THREE.BoxGeometry(.62,.025,.028),lightBlue,0,-.205,0,0);
    rail(frame,new THREE.BoxGeometry(.40,.025,.028),lightBlue,-.297,0,0,Math.PI/2);
    rail(frame,new THREE.BoxGeometry(.40,.025,.028),lightBlue,.297,0,0,Math.PI/2);
    const reel=solid(frame,new THREE.TorusGeometry(.137,.017,8,28),signal,0,0,.018);
    reel.rotation.z=.2;
    for(let i=0;i<3;i++){const a=2*Math.PI*i/3;solid(frame,new THREE.SphereGeometry(.022,8,6),lightBlue,.079*Math.cos(a),.079*Math.sin(a),.035);}
    const chain=symbols.wiel;
    for(let i=0;i<3;i++){
      const link=solid(chain,new THREE.TorusGeometry(.135,.019,8,30),signal,(i-1)*.195,(i-1)*.073,.019);
      link.rotation.z=-.25;link.scale.x=1.2;
    }
    const grid=symbols.city;
    for(let i=0;i<5;i++){
      const n=[.21,.36,.50,.32,.24][i];
      solid(grid,new THREE.BoxGeometry(.062,n,.035),signal,(i-2)*.112,n*.5-.24,0);
    }

    const projector = new THREE.Group();
    projector.position.set(1.88,.62,.83);
    projector.rotation.set(-.11,.26,.075);
    instrument.add(projector);
    const glassMat=new THREE.MeshBasicMaterial({color:0x315473, transparent:true, opacity:.32,
      depthWrite:false, side:THREE.DoubleSide});
    const backMat=new THREE.MeshBasicMaterial({color:0x1e3851, transparent:true, opacity:.21,
      depthWrite:false, side:THREE.DoubleSide});
    solid(projector,new THREE.PlaneGeometry(1.51,.76),glassMat,0,0,0);
    const trailing=new THREE.Group();
    trailing.position.set(.085,.086,-.16);
    projector.add(trailing);
    solid(trailing,new THREE.PlaneGeometry(1.38,.74),backMat);
    const stroke = new THREE.LineBasicMaterial({color:0x9ccbf0,transparent:true,opacity:.68,depthWrite:false});
    const faint = new THREE.LineBasicMaterial({color:0x83afd4,transparent:true,opacity:.36,depthWrite:false});
    const strokeAt = (holder: THREE.Object3D, coordinates: number[], material=stroke) => {
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(coordinates,3));
      const line=new THREE.LineSegments(g,material);
      holder.add(line);
      return line;
    };
    for(const x of [-1,1]) for(const y of [-1,1]){
      strokeAt(projector,[x*.754,y*.38,.016,x*.624,y*.38,.016,x*.754,y*.38,.016,x*.754,y*.273,.016]);
      strokeAt(trailing,[x*.69,y*.37,.016,x*.57,y*.37,.016,x*.69,y*.37,.016,x*.69,y*.30,.016],faint);
    }
    strokeAt(projector,[-.635,-.117,.024,.635,-.117,.024],faint);
    for(let i=0;i<24;i++){
      const x=-.636+i*.055;
      strokeAt(projector,[x,-.278,.029,x,-.278+(i%4===0?.045:.021),.029],faint);
    }
    const textCanvas=document.createElement('canvas');
    textCanvas.width=512;textCanvas.height=220;
    const ctx=textCanvas.getContext('2d');
    const texture=new THREE.CanvasTexture(textCanvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.minFilter=THREE.LinearFilter;
    const textMat=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
    solid(projector,new THREE.PlaneGeometry(1.37,.588),textMat,0,.026,.037);
    const marks:Record<Project,[string,string,string,string]> = {
      'documentary-engine':['01','Documentary','Engine','FILM / PIPELINE'],
      wiel:['02','Wiel','Product demo','FINTECH / PRODUCT'],
      city:['03','City','Lab studies','WEBGL / LAB'],
    };
    let painted: Project | undefined;
    function paint(id: Project) {
      if(id===painted||!ctx) return;
      painted=id;
      const [num,title,second,code]=marks[id];
      ctx.clearRect(0,0,512,220);
      ctx.font='22px monospace';
      ctx.fillStyle='#add8fb';
      ctx.fillText(locale==='es'? 'REGISTRO': 'PROJECT LOG',0,27);
      ctx.fillText('LC/'+num,432,27);
      ctx.fillStyle='#eaf7ff';
      ctx.font='600 49px system-ui';
      ctx.fillText(title,0,82);
      ctx.fillText(second,0,135);
      ctx.font='22px monospace';
      ctx.fillStyle='#a4bfd7';
      ctx.fillText(code,0,201);
      texture.needsUpdate=true;
    }
    function eraseProjector() {
      texture.dispose();
      for(const material of [glassMat,backMat,stroke,faint,textMat,beamMat])material.dispose();
    }
    const beamMat=new THREE.LineBasicMaterial({color:0x7cc9ff, transparent:true, opacity:.38,
      blending:THREE.AdditiveBlending,depthWrite:false});
    const beamGeom=new THREE.BufferGeometry();
    const beamPoints=new Float32Array(12);
    beamGeom.setAttribute('position',new THREE.BufferAttribute(beamPoints,3));
    beamGeom.boundingSphere=new THREE.Sphere(new THREE.Vector3(1.2,.35,.5),3);
    instrument.add(new THREE.LineSegments(beamGeom,beamMat));
    const aBeam=new THREE.Vector3(),bBeam=new THREE.Vector3();
    function pulseProjection(){
      projector.updateMatrix();
      aBeam.set(.79,.318,.83); bBeam.set(-.754,-.38,.01).applyMatrix4(projector.matrix);
      beamPoints.set([aBeam.x,aBeam.y,aBeam.z,bBeam.x,bBeam.y,bBeam.z],0);
      bBeam.set(-.754,.38,.01).applyMatrix4(projector.matrix);
      beamPoints.set([aBeam.x,aBeam.y,aBeam.z,bBeam.x,bBeam.y,bBeam.z],6);
      beamGeom.attributes.position.needsUpdate=true;
    }

    // Feather the platform into the room; there is no hard horizon line.
    const floorMat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{},
      vertexShader:`varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`varying vec2 p;void main(){float d=length(p);float feather=(1.-smoothstep(0.8,4.3,d));gl_FragColor=vec4(.06,.10,.17,feather*.85);}`,
    });
    const floor = solid(scene,new THREE.CircleGeometry(5,64),floorMat,0,-1.36,0);
    floor.rotation.x=-Math.PI/2;
    const plinthMark = solid(scene,new THREE.RingGeometry(1.34,1.353,72),
      new THREE.MeshBasicMaterial({color:0x617b94,transparent:true,opacity:.42}),0,-1.35,-.12);
    plinthMark.rotation.x=-Math.PI/2;
    scene.add(new THREE.HemisphereLight(0xaed6ff,0x1a2842,2.12));
    const key = new THREE.DirectionalLight(0xe2efff,3.7);
    key.position.set(-3,6,4);scene.add(key);
    const rim = new THREE.DirectionalLight(0x659dff,4.3);
    rim.position.set(0,2,-5);scene.add(rim);
    const fill = new THREE.PointLight(0xa8bed9, 14,8,2);
    fill.position.set(4,-.3,3);scene.add(fill);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'});
    } catch {
      scene.traverse(object=>{ if(object instanceof THREE.Mesh || object instanceof THREE.LineSegments) object.geometry.dispose(); });
      for (const material of [dark,black,steel,matte,trim,signal,optic,lightBlue,floor.material,plinthMark.material]) material.dispose();
      eraseProjector();
      return;
    }
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1;
    renderer.setClearColor(0x091321,0);
    el.prepend(renderer.domElement);
    el.dataset.live='true';
    renderer.domElement.setAttribute('aria-hidden','true');

    let inView = true;
    let raf = 0;
    let elapsed = 0;
    let previous = 0;
    let measurable = false;
    const aim = new THREE.Vector2();
    const smooth = new THREE.Vector2();
    const wanted = new THREE.Color();
    const cameraBase = new THREE.Vector3();
    const playing = () => inView && !document.hidden && measurable;
    const frameLoop = (now: number) => {
      raf=0;
      if (!playing()) return;
      elapsed += reduced.matches ? 0 : previous>0 ? Math.min(.05,(now-previous)/1000) : 0;
      previous=now;
      smooth.lerp(reduced.matches ? aim.set(0,0) : aim,.075);
      head.rotation.y = smooth.x*.16 + Math.sin(elapsed*.36)*.067;
      head.rotation.x = smooth.y*.085;
      cage.rotation.y = -.49+Math.sin(elapsed*.42)*.115;
      cage.rotation.z = -.36+Math.sin(elapsed*.32)*.083;
      reel.rotation.z = elapsed*.48;
      spectral.rotation.z = elapsed*-.28;
      camera.position.copy(cameraBase);
      camera.position.x+=smooth.x*.24;
      camera.position.y+=smooth.y*.13;
      camera.lookAt(focus);
      wanted.setHex(tones[selected.current]);
      signal.color.lerp(wanted,reduced.matches?1:.09);
      signal.emissive.copy(signal.color);
      lightBlue.color.copy(signal.color);
      for(const id of Object.keys(symbols) as Project[]) symbols[id].visible=id===selected.current;
      projector.position.y = .65 + (reduced.matches ? 0 : Math.sin(elapsed*.62)*.048);
      projector.rotation.y = .26-smooth.x*.10;
      pulseProjection();
      paint(selected.current);
      renderer.render(scene,camera);
      if(!reduced.matches) raf=requestAnimationFrame(frameLoop);
    };
    const restart = () => {
      if(raf) cancelAnimationFrame(raf);
      raf=0;
      previous=0;
      if(playing()) raf=requestAnimationFrame(frameLoop);
    };
    redraw.current=restart;
    const resize = () => {
      const {clientWidth:width,clientHeight:height}=el;
      measurable=width>0&&height>0;
      if(!measurable) { restart(); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, width<560?1.3:1.7));
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      const distance=width/height < .9 ? Math.max(1,.88/(width/height)):1;
      const small=width<510;
      trailing.visible=!small;
      projector.scale.setScalar(small?.83:1);
      projector.position.x=small?1.98:1.88;
      projector.position.z=small?.88:.83;
      instrument.position.x=small?-.57:-.57;
      cameraBase.set(2.30*distance,(small?1.84:1.62)*distance,(small?7.74:7.07)*distance);
      camera.updateProjectionMatrix();
      restart();
    };
    const move=(event: PointerEvent)=>{
      if(!pointer.matches || reduced.matches) return;
      const bounds=el.getBoundingClientRect();
      aim.set((event.clientX-bounds.left)/bounds.width*2-1,-((event.clientY-bounds.top)/bounds.height*2-1));
    };
    const leave=()=>aim.set(0,0);
    const lost = () => { el.dataset.live='false'; inView=false; restart(); };
    const ro=new ResizeObserver(resize);
    const io=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;restart();});
    ro.observe(el);io.observe(el);
    el.addEventListener('pointermove',move);
    el.addEventListener('pointerleave',leave);
    renderer.domElement.addEventListener('webglcontextlost',lost);
    document.addEventListener('visibilitychange',restart);
    reduced.addEventListener('change',restart);
    resize();
    return ()=>{
      cancelAnimationFrame(raf);redraw.current=undefined;
      delete el.dataset.live;
      reduced.removeEventListener('change',restart);
      document.removeEventListener('visibilitychange',restart);
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      el.removeEventListener('pointermove',move);
      el.removeEventListener('pointerleave',leave);
      ro.disconnect();io.disconnect();
      scene.traverse(object=>{if(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)object.geometry.dispose();});
      for(const material of [dark,black,steel,matte,trim,signal,optic,lightBlue,floor.material,plinthMark.material])material.dispose();
      eraseProjector();
      renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
    };
  }, [locale]);

  return (
    <div aria-hidden="true" className={[styles.stage, className].filter(Boolean).join(' ')} ref={host}>
      <div className={styles.fallback}><i /><i /><i /><b /></div>
      <div className={styles.identity}><span />{locale === 'es' ? 'OBSERVATORIO' : 'OBSERVATORY'}<small>01 / LC</small></div>
    </div>
  );
}
export default SpatialProjectStage;
