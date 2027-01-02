'use client';
import Text from './PipBoyText';
import { PIPBOY_COLORS } from '../types';
import { COMPACT, compactTabX, type CompactItem } from './pipBoyCompact';

type Props={es:boolean; tabIndex:number; detail:boolean; project:boolean; visit?:boolean; item:CompactItem|null; index:number; count:number; page:number};
const bright=PIPBOY_COLORS.screenText;
function Plate({x,y,w,h,active=false}:{x:number;y:number;w:number;h:number;active?:boolean}){
  return <mesh position={[x,y,-.015]}><planeGeometry args={[w,h]}/><meshBasicMaterial color={active?'#184b2e':'#14392a'}/></mesh>;
}
/** Content is rendered into the existing physical screen's RenderTexture.
 * No new DOM, Canvas, camera, material, or translucent overlay. */
export default function CompactTerminal({es,tabIndex,detail,project,visit=false,item,index,count,page}:Props){
  const labels=es?['PERFIL','PROY.','HAB.','DATOS']:['STATS','PROJ.','SKILLS','DATA'];
  const rows=item?.pages[page]??[];
  const meta=item?`${item.label} ${index+1}/${count} ${page+1}/${item.pages.length}`:es?'CARGANDO':'LOADING';
  return <group>
    {detail?visit?<group>
      <Text position={[COMPACT.visitLabelX,COMPACT.tabY,0]} fontSize={.34} anchorX="center" color={bright}>LAB</Text>
      <Plate x={COMPACT.visitX} y={COMPACT.tabY} w={COMPACT.visitWidth} h={COMPACT.tabHeight} active/>
      <Text position={[COMPACT.visitX,COMPACT.tabY,0]} fontSize={.34} anchorX="center" color={bright}>{es?'[L] VISITAR':'[L] VISIT'}</Text>
    </group>:<Text position={[0,COMPACT.tabY,0]} fontSize={.38} anchorX="center" color={bright}>{es?'INSPECCIÓN':'INSPECT'}</Text>:
      labels.map((label,i)=><group key={label}><Plate x={compactTabX(i)} y={COMPACT.tabY} w={COMPACT.tabWidth} h={COMPACT.tabHeight} active={i===tabIndex}/><Text position={[compactTabX(i),COMPACT.tabY,0]} fontSize={.34} anchorX="center" color={bright}>{label}</Text></group>)}
    <Text position={[COMPACT.bodyLeft,COMPACT.metaY,0]} fontSize={.29} anchorX="left" color="#b3f8d0">{meta}</Text>
    {rows.map((line,i)=><Text key={i} position={[COMPACT.bodyLeft,COMPACT.bodyY-i*COMPACT.lineHeight,0]} fontSize={COMPACT.fontSize} anchorX="left" color={bright}>{line}</Text>)}
    <Plate x={-COMPACT.footerX} y={COMPACT.footerY} w={COMPACT.footerWidth} h={COMPACT.footerHeight}/>
    <Plate x={COMPACT.footerX} y={COMPACT.footerY} w={COMPACT.footerWidth} h={COMPACT.footerHeight}/>
    <Text position={[-COMPACT.footerX,COMPACT.footerY,0]} anchorX="center" color={bright} fontSize={.33}>{es?'< ANT':'< PREV'}</Text>
    <Text position={[COMPACT.footerX,COMPACT.footerY,0]} anchorX="center" color={bright} fontSize={.33}>{es?'SIG >':'NEXT >'}</Text>
    {(project&&item||detail)?<group><Plate x={0} y={COMPACT.footerY} w={COMPACT.centerWidth} h={COMPACT.footerHeight} active/><Text position={[0,COMPACT.footerY,0]} anchorX="center" fontSize={.4} color={bright}>{detail?(es?'VOLVER':'BACK'):(es?'ABRIR':'OPEN')}</Text></group>:
      <Text position={[0,COMPACT.footerY,0]} anchorX="center" color="#b3f8d0" fontSize={.32}>{'W / S'}</Text>}
  </group>;
}
