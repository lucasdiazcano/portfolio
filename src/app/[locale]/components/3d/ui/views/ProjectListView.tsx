'use client';
import {useLocale} from 'next-intl';
import Text from '../PipBoyText';
import {PIPBOY_COLORS as C} from '../../types';
import {usePipBoyStore,selectProjects,selectSelectedIndex} from '../../store';
import {careerBoundary,labCase} from '../pipBoyLabDirectory';
import {PROJECT_LAYOUT as L,monoLines,projectListTitle,projectWindow,projectRow} from '../pipBoyProjectLayout';

function Rule({position,width,height=.012}:{position:[number,number,number];width:number;height?:number}){
  return <mesh position={position}><planeGeometry args={[width,height]}/><meshBasicMaterial color={C.screenAccent}/></mesh>;
}

export default function ProjectListView(){
  const es=useLocale()==='es',projects=usePipBoyStore(selectProjects),selected=usePipBoyStore(selectSelectedIndex);
  const openDetail=usePipBoyStore(s=>s.openDetail),selectItem=usePipBoyStore(s=>s.selectItem);
  const current=projects[selected],lab=!!labCase(current),window=projectWindow(selected,projects.length,careerBoundary(projects));
  if(!current)return <Text position={[0,0,0]} fontSize={.18} color={C.screenTextDim}>{es?'Inventario vacío':'Inventory empty'}</Text>;
  const title=monoLines(current.title,2.70,.183),meta=monoLines([current.client,current.location,current.sector].filter(Boolean).join(' · '),2.7,.132);
  const tech=monoLines(current.technologies.join(' / '),2.70,.132);
  let y=.72;
  return <group>
    <Text position={[L.left,.99,0]} fontSize={.146} anchorX="left" color={C.screenText}>{lab?(es?'LAB / MOTORES':'LAB / PROJECT DIRECTORY'):(es?'PROYECTOS':'PROJECT INVENTORY')}</Text>
    <Text position={[L.right,.99,0]} fontSize={.135} anchorX="right" color={C.screenTextDim}>{String(selected+1).padStart(2,'0')} / {String(projects.length).padStart(2,'0')}</Text>
    <Rule position={[(L.left+L.right)/2,.855,-.01]} width={L.right-L.left}/>
    <Rule position={[L.divider,-.35,-.01]} width={.012} height={2.35}/>
    {projects.slice(window.start,window.start+window.count).map((p,i)=>{
      const index=window.start+i,active=index===selected,row=projectRow(i,lab),rowY=row.y,rows=projectListTitle(p.title);
      return <group key={p.id} onClick={()=>active?openDetail():selectItem(index)}>
        <mesh position={[L.rowX,rowY,-.012]}><planeGeometry args={[L.rowWidth,row.height]}/><meshBasicMaterial color={active?C.screenAccent:C.screenBackground}/></mesh>
        {active&&<mesh position={[L.left+.015,rowY,0]}><planeGeometry args={[.03,row.height]}/><meshBasicMaterial color={C.screenText}/></mesh>}
        <Text position={[L.left+.07,rowY,0]} fontSize={.13} anchorX="left" color={active?C.screenText:C.screenTextMuted}>{String(index+1).padStart(2,'0')}</Text>
        {rows.map((row,j)=><Text key={j} position={[L.titleX,rowY+(rows.length-1)*.093-j*.186,0]} fontSize={L.titleSize} anchorX="left" color={active?C.screenText:C.screenTextDim}>{row}</Text>)}
      </group>;
    })}
    {title.map((row,i)=><Text key={i} position={[L.column,y-=.225,0]} fontSize={.183} anchorX="left" color={C.screenText}>{row}</Text>)}
    {meta.map((row,i)=><Text key={i} position={[L.column,y-=.175,0]} fontSize={.132} anchorX="left" color={C.screenTextDim}>{row}</Text>)}
    <Text position={[L.column,y-=.22,0]} fontSize={.115} anchorX="left" color={C.screenTextMuted}>{lab?(es?'FICHA LAB':'LAB FACTS'):(es?'TECNOLOGÍAS':'TECH STACK')}</Text>
    {tech.map((row,i)=><Text key={i} position={[L.column,y-=.165,0]} fontSize={.132} anchorX="left" color={C.screenTextDim}>{row}</Text>)}
    <group position={[L.openX,L.detailButtonY,0]} onClick={openDetail}>
      <mesh position={[0,0,-.012]}><planeGeometry args={[L.openWidth,L.detailButtonHeight]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
      <Text fontSize={.141} color={C.screenText}>{es?'ABRIR [ENTER]':'OPEN [ENTER]'}</Text>
    </group>
    <Text position={[L.left,L.detailButtonY,0]} fontSize={.13} anchorX="left" color={C.screenTextMuted}>{es?'[W/S] SELECCIÓN':'[W/S] SELECTION'}</Text>
  </group>;
}
