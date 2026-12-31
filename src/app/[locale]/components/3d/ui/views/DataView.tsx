'use client';
import {useLocale} from 'next-intl';
import Text from '../PipBoyText';
import {PIPBOY_COLORS as C} from '../../types';
import {usePipBoyStore,selectSelectedIndex} from '../../store';
import {useDataTabContent} from '../../hooks/usePortfolioData';
import {DATA_LAYOUT as L,archiveItems,dataRowY,archiveDetailLines} from '../pipBoyDataLayout';

export default function DataView(){
 const es=useLocale()==='es',data=useDataTabContent(),selected=usePipBoyStore(selectSelectedIndex),selectItem=usePipBoyStore(s=>s.selectItem);
 const records=archiveItems(data,es),current=records[selected]??records[0],detail=archiveDetailLines(current);
 return <group>
  <Text position={[L.left,.99,0]} fontSize={.146} anchorX="left" color={C.screenText}>{es?'ARCHIVOS DE DATOS':'DATA ARCHIVES'}</Text>
  <Text position={[L.right,.99,0]} fontSize={.135} anchorX="right" color={C.screenTextDim}>{String(selected+1).padStart(2,'0')} / 03</Text>
  <mesh position={[0,.855,-.01]}><planeGeometry args={[L.right-L.left,.012]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
  <mesh position={[-.25,-.35,-.01]}><planeGeometry args={[.012,2.35]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
  {records.map((item,i)=>{const y=dataRowY(i),active=i===selected;return <group key={item.label} onClick={()=>selectItem(i)}>
   <mesh position={[L.rowX,y,-.015]}><planeGeometry args={[L.rowWidth,L.rowHeight]}/><meshBasicMaterial color={active?C.screenAccent:C.screenBackground}/></mesh>
   {active&&<mesh position={[L.left+.015,y,0]}><planeGeometry args={[.03,L.rowHeight]}/><meshBasicMaterial color={C.screenText}/></mesh>}
   <Text position={[L.left+.07,y,0]} fontSize={.13} anchorX="left" color={active?C.screenText:C.screenTextMuted}>{String(i+1).padStart(2,'0')}</Text>
   <Text position={[L.rowTitleX,y+.09,0]} fontSize={.155} anchorX="left" color={active?C.screenText:C.screenTextDim}>{item.label}</Text>
   <Text position={[L.rowTitleX,y-.09,0]} fontSize={.123} anchorX="left" color={C.screenTextMuted}>{item.summary}</Text>
  </group>})}
  <Text position={[L.column,.73,0]} fontSize={.125} anchorX="left" color={C.screenTextMuted}>{current.label}</Text>
  {detail.map((line,i)=><Text key={i} position={[line.x,line.y,0]} fontSize={line.size} anchorX="left" color={line.primary?C.screenText:C.screenTextDim}>{line.text}</Text>)}
  <Text position={[L.left,L.footerY,0]} fontSize={.126} anchorX="left" color={C.screenTextMuted}>{es?'[W/S] SELECCIÓN':'[W/S] SELECTION'}</Text>
 </group>;
}
