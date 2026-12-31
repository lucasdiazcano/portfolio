'use client';
import {useMemo,useEffect} from 'react';
import {useLocale} from 'next-intl';
import {BufferGeometry,Float32BufferAttribute,Color} from 'three';
import Text from '../PipBoyText';
import {PIPBOY_COLORS as C} from '../../types';
import {usePipBoyStore,selectSkills,selectSelectedIndex} from '../../store';
import {SKILL_LAYOUT as L,skillWindow,skillRowY,skillBarRects,skillLevelFraction} from '../pipBoySkillLayout';

const barColors={track:'#103625',fill:C.screenTextDim,active:C.screenText} as const;
function SkillBars({levels,start,selected}:{levels:readonly number[];start:number;selected:number}){
  const geometry=useMemo(()=>{
    const pos:number[]=[],colors:number[]=[];
    for(const rect of skillBarRects(levels,start,selected)){
      const a=rect.x,b=a+rect.width,y0=rect.y-rect.height/2,y1=rect.y+rect.height/2,z=rect.z;
      const color=new Color(barColors[rect.kind]);
      pos.push(a,y0,z,b,y0,z,b,y1,z,a,y0,z,b,y1,z,a,y1,z);
      for(let i=0;i<6;i++)colors.push(color.r,color.g,color.b);
    }
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('color',new Float32BufferAttribute(colors,3));g.computeBoundingSphere();return g;
  },[levels,start,selected]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry} raycast={()=>{}}><meshBasicMaterial vertexColors/></mesh>;
}

export default function SkillsView(){
 const es=useLocale()==='es',skills=usePipBoyStore(selectSkills),selected=usePipBoyStore(selectSelectedIndex),selectItem=usePipBoyStore(s=>s.selectItem);
 const win=skillWindow(selected,skills.length);
 const rows=useMemo(()=>skills.slice(win.start,win.start+win.count),[skills,win.start,win.count]);
 const levels=useMemo(()=>rows.map(s=>s.level),[rows]);
 const two=(n:number)=>String(n).padStart(2,'0');
 const category=(kind:string)=>kind==='core'?(es?'Técnica':'Technical'):kind==='tools'?(es?'Herramientas':'Tools'):(es?'Profesional':'Professional');
 if(!skills.length)return <Text fontSize={.18} color={C.screenTextDim}>{es?'Sin habilidades':'No skills'}</Text>;
 return <group>
  <Text position={[L.left,.99,0]} fontSize={.146} anchorX="left" color={C.screenText}>{es?'ATRIBUTOS':'SKILL ATTRIBUTES'}</Text>
  <Text position={[L.right,.99,0]} fontSize={.135} anchorX="right" color={C.screenTextDim}>{two(win.start+1)}–{two(win.start+win.count)} / {two(skills.length)}</Text>
  <mesh position={[0,.865,-.01]}><planeGeometry args={[L.right-L.left,.012]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
  <Text position={[L.categoryX,.79,0]} fontSize={.104} anchorX="left" color={C.screenTextMuted}>{es?'CATEGORÍA':'CATEGORY'}</Text>
  <Text position={[L.barLeft,.79,0]} fontSize={.104} anchorX="left" color={C.screenTextMuted}>{es?'NIVEL / 100':'LEVEL / 100'}</Text>
  {rows.map((s,i)=>{
    const index=win.start+i,y=skillRowY(i),active=index===selected;
    return <group key={s.name} onClick={()=>selectItem(index)}>
      <mesh position={[0,y,-.015]}><planeGeometry args={[L.right-L.left,L.rowHeight]}/><meshBasicMaterial color={active?C.screenAccent:C.screenBackground}/></mesh>
      {active&&<mesh position={[L.left+.015,y,0]}><planeGeometry args={[.03,L.rowHeight]}/><meshBasicMaterial color={C.screenText}/></mesh>}
      <Text position={[L.indexX,y,0]} fontSize={.126} anchorX="left" color={active?C.screenText:C.screenTextMuted}>{two(index+1)}</Text>
      <Text position={[L.nameX,y,0]} fontSize={L.nameSize} anchorX="left" color={active?C.screenText:C.screenTextDim}>{s.name}</Text>
      <Text position={[L.categoryX,y,0]} fontSize={L.categorySize} anchorX="left" color={C.screenTextMuted}>{category(s.category)}</Text>
      <Text position={[L.levelX,y,0]} fontSize={.142} anchorX="right" color={active?C.screenText:C.screenTextDim}>{Math.round(skillLevelFraction(s.level)*100)}%</Text>
    </group>;
  })}
  <SkillBars levels={levels} start={win.start} selected={selected}/>
  <Text position={[L.left,L.footerY,0]} fontSize={.126} anchorX="left" color={C.screenTextMuted}>{es?'[W/S] SELECCIÓN':'[W/S] SELECTION'}</Text>
  <Text position={[L.right,L.footerY,0]} fontSize={.126} anchorX="right" color={C.screenTextMuted}>{es?'AUTOEVALUACIÓN':'SELF-ASSESSMENT'} · {two(selected+1)}/{two(skills.length)}</Text>
 </group>;
}
