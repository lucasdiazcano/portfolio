import { Group, Mesh, Vector3, type BufferGeometry, type MeshPhysicalMaterial } from 'three';
import { optical, spindleGeometry } from './optical';
import { parametric } from './parametric';
import { architectural } from './architectural';
import { topology } from './topological';
import { fluid } from './fluid';
import { createPhaseMaterial, releasePhaseMaterial } from './materials';
import { docking, OPERATORS, phaseAt, PHASE_NAMES, PHASE_STEP } from './presets';

type Quality=0|1;
export type PhaseControls={pause?:boolean;quality?:Quality;engagement?:number;transmission?:boolean};
type Part={mesh:Mesh<BufferGeometry,MeshPhysicalMaterial>;rest:Vector3};
type State={index:number;group:Group;parts:Part[];owned:Set<BufferGeometry>;triangles:number};
type EngineOptions={quality?:Quality;transmission?:boolean};
const WORKING_SET=3;
function tri(g:BufferGeometry){
  return Math.floor((g.index?.count??g.getAttribute('position').count)/3);
}

export function createPrisma(options:EngineOptions={}) {
  let quality=options.quality??1;
  let glass=options.transmission??false;
  const root=new Group();
  root.name='Prisma — Phase Engine';
  const states=new Map<number,State>();
  const matrices=new Map<number,MeshPhysicalMaterial>();
  const coreMaterial=createPhaseMaterial(0,3,false);
  const core=new Mesh(spindleGeometry(quality),coreMaterial);
  core.name='Persistent optical spindle';
  root.add(core);
  let index=0;
  let elapsed=0,previous:number|undefined,wasPaused=false;
  let isDisposed=false;
  let baking=-1;
  let lab:{state:number;progress:number}|null=null;
  const material=(i:number,j:number,hasUv:boolean)=>{
    const role=Math.min(j,2);
    const key=i*6+2*role+Number(hasUv);
    let m=matrices.get(key);
    if(!m){
      m=createPhaseMaterial(i,role, glass && i<4 && role===0 && j===0, hasUv);
      matrices.set(key,m);
    }
    return m;
  };
  const destroy=(st:State)=>{
    root.remove(st.group);
    for(const g of st.owned)g.dispose();
    for(let k=st.index*6;k<st.index*6+6;k++){
      const m=matrices.get(k);if(m)releasePhaseMaterial(m);
      matrices.delete(k);
    }
    states.delete(st.index);
  };
  function get(i:number):State{
    const ready=states.get(i);
    if(ready)return ready;
    const geometry=i<4?optical(i,quality):i<8?parametric(i,quality):i<12?topology(i,quality):i<16?fluid(i,quality):architectural(i,quality);
    const group=new Group(); group.name=PHASE_NAMES[i]; group.visible=false;
    const owned=new Set(geometry);
    const parts=geometry.map((g,j)=>{
      // Builders return world-centered unique pieces. Centering each mesh
      // lets it fold on its own axis rather than dragging the entire crystal.
      g.computeBoundingBox();
      const rest=g.boundingBox!.getCenter(new Vector3());
      g.translate(-rest.x,-rest.y,-rest.z);
      const mesh=new Mesh(g,material(i,j,g.hasAttribute('uv')));
      mesh.name=PHASE_NAMES[i]+' / '+(j+1);
      group.add(mesh);
      return {mesh,rest};
    });
    const st={index:i,group,parts,owned,triangles:geometry.reduce((n,g)=>n+tri(g),0)};
    root.add(group); states.set(i,st);
    return st;
  }
  function clearStates(){
    for(const st of [...states.values()])destroy(st);
  }
  const fitParts=(state:State,p:number,enter:boolean,op:number,t:number,engagement:number)=>{
    state.group.visible=true;
    const kind=OPERATORS[op];
    const direction=op%2===0?1:-1;
    const effort=kind==='fold'||kind==='twist'?.9:kind==='perforate'||kind==='divide'?.52:.36;
    const breathing=(engagement*.017+.015)*Math.sin(t*1.4+state.index);
    const n=state.parts.length;
    for(let j=0;j<n;j++){
      const {mesh,rest}=state.parts[j];
      const {old,fresh}=docking(p,j,n);
      const z=p===0&&!enter?1:enter?fresh:old;
      // Hide only the docked packet, tiny and inside the opaque collar.
      mesh.visible=z>.035;
      if(!mesh.visible)continue;
      const r= Math.pow(z,.81);
      const phase=(j%4-1.5)*.08;
      mesh.position.copy(rest).multiplyScalar(r);
      const travel=Math.sin(Math.PI*z);
      const azimuth=j*2.39996;
      const spread = kind==='divide'||kind==='split' ? .15 : kind==='assemble'||kind==='reassemble' ? .06 : .10;
      mesh.position.x += Math.sin(azimuth)*travel*spread;
      mesh.position.z += Math.cos(azimuth)*travel*spread;
      if(kind==='reorder') mesh.position.y+=Math.sin(azimuth)*travel*.13;
      if(kind==='crystallize') mesh.position.y+=Math.sign(rest.y||j%2-.5)*travel*.12;
      if(kind==='ripple') mesh.position.z+=Math.cos(azimuth+t*2.2)*travel*.09;
      mesh.rotation.set((1-z)*direction*effort*.42+phase*breathing,
        (1-z)*direction*effort + breathing*(j%2?1:-1), phase*(1-z)*effort);
      const interior=.009+.991*r;
      mesh.scale.setScalar(interior);
      if (kind==='compress') mesh.scale.y*=.55+.45*z;
      if (kind==='expand'||kind==='perforate') mesh.scale.x*=.63+.37*z;
      if (kind==='fold') mesh.scale.z*=.52+.48*z;
      if (kind==='crystallize') mesh.scale.y*=.80+.20*z;
    }
  };
  const update=(t:number,activity:number,control:PhaseControls={})=>{
    if(isDisposed)return;
    const delta=previous===undefined?0:t-previous;
    previous=t;
    const paused=!!control.pause;
    if(!paused&&!wasPaused&&delta>0&&delta<.25)elapsed+=delta;
    wasPaused=paused;
    let sample=phaseAt(elapsed);
    if(lab)sample={i:lab.state,next:(lab.state+1)%PHASE_NAMES.length,p:lab.progress};
    if((control.quality!==undefined && control.quality!==quality || control.transmission!==undefined&&control.transmission!==glass)
      && sample.p===0){
      quality=control.quality??quality;
      glass=control.transmission??glass;
      clearStates();
      const before=core.geometry;core.geometry=spindleGeometry(quality); before.dispose();
      baking=-1;
    }
    index=sample.i;
    const active=get(index);
    if(states.size>=WORKING_SET){
      for(const [id,st] of states){
        if(id!==index && id!==sample.next && id!==(sample.next+1)%PHASE_NAMES.length){destroy(st);break;}
      }
    }
    for(const st of states.values()) st.group.visible=false;
    const engagement=Math.max(0,Math.min(1,control.engagement??activity));
    fitParts(active,sample.p,false,index,elapsed,engagement);
    if(sample.p>.47)fitParts(get(sample.next),sample.p,true,index,elapsed,engagement);
    if(baking!==sample.next && !states.has(sample.next) && !lab){
      baking=sample.next;
      const scheduled=sample.next, atQuality=quality;
      // Idle baking is optional; get() is the bounded fallback at the transition.
      if(typeof requestIdleCallback==='function') requestIdleCallback(()=>{
        if(!isDisposed && baking===scheduled && quality===atQuality) get(scheduled);
      },{timeout:1300});
      else get(scheduled);
    }
    if(!lab){
      root.rotation.y=.19+.37*Math.sin(elapsed*.62);
      root.rotation.x=.06*Math.sin(elapsed*.61);
    }
    core.rotation.y=-elapsed*.42;
  };
  get(0); fitParts(states.get(0)!,0,false,0,0,0);
  return {
    root, parts: [], update,
    variant:()=>index,
    metrics:()=>({cached:states.size,triangles:[...states.values()].filter(s=>s.group.visible).reduce((n,s)=>n+s.triangles,tri(core.geometry))}),
    inspect(state:number,progress=0){
      lab={state:Math.max(0,Math.min(PHASE_NAMES.length-1,Math.floor(state))),progress:Math.max(0,Math.min(1,progress))};
      elapsed=lab.state*PHASE_STEP; root.rotation.set(0,0,0);
      update(0,0,{pause:true});
    },
    dispose(){
      isDisposed=true;
      clearStates();matrices.clear();
      core.geometry.dispose();releasePhaseMaterial(coreMaterial);
    },
  };
}
