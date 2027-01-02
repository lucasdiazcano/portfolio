'use client';
import {useLocale} from 'next-intl';
import Text from '../PipBoyText';
import {PIPBOY_COLORS as C} from '../../types';
import {usePipBoyStore} from '../../store';
import {labCase} from '../pipBoyLabDirectory';
import {PROJECT_LAYOUT as L,projectDetailLines} from '../pipBoyProjectLayout';

/** Immediate full project data, including reduced-motion. No blank waiting
 * for a decorative animation and no truncation of the source description. */
export default function ProjectDetailView({screenFocused=false}:{screenFocused?:boolean}){
  const locale=useLocale(),es=locale==='es',project=usePipBoyStore(s=>s.getCurrentProject()),close=usePipBoyStore(s=>s.closeDetail);
  if(!project)return null;
  const lab=!!labCase(project);
  return <group>
    <Text position={[L.left,1.77,0]} fontSize={.128} anchorX="left" color={C.screenTextMuted}>{lab?(es?'ARCHIVO / LAB':'ARCHIVE / LAB'):(es?'ARCHIVO / PROYECTO':'ARCHIVE / PROJECT')}</Text>
    <mesh position={[0,1.56,-.01]}><planeGeometry args={[L.right-L.left,.012]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
    {projectDetailLines(project,es).map((line,i)=><Text key={i} position={[line.x,line.y,0]} fontSize={line.size} anchorX="left" color={line.kind==='label'?C.screenTextMuted:line.kind==='title'?C.screenText:C.screenTextDim}>{line.text}</Text>)}
    <group position={[lab?L.labBackX:0,L.detailButtonY,0]} onClick={close}>
      <mesh position={[0,0,-.012]}><planeGeometry args={[lab?L.labButtonWidth:L.backWidth,L.detailButtonHeight]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
      <Text fontSize={.141} color={C.screenText}>{es?'[ESC] VOLVER':'[ESC] BACK TO LIST'}</Text>
    </group>
    {lab&&<group position={[L.labVisitX,L.detailButtonY,0]}>
      <mesh position={[0,0,-.012]}><planeGeometry args={[L.labButtonWidth,L.detailButtonHeight]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
      <Text fontSize={.141} color={C.screenText}>{screenFocused?(es?'[L] VISITAR':'[L] VISIT'):(es?'ENFOCAR / [L] VISITAR':'FOCUS / [L] VISIT')}</Text>
    </group>}
  </group>;
}
