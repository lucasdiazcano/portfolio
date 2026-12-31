'use client';
import {useLocale} from 'next-intl';
import {useLayoutEffect} from 'react';
import {useCrtInvalidation} from '../../render/crtInvalidationContext';
import {useTexture} from '@react-three/drei';
import Text from '../PipBoyText';
import {PIPBOY_COLORS as C} from '../../types';
import {useProfileData} from '../../hooks/usePortfolioData';
import {usePipBoyStore,selectSelectedIndex} from '../../store';
import {STATS_LAYOUT as L,statsRows,statsDetails,statsRowY,containedPortrait} from '../pipBoyStatsLayout';

/** Real existing local portrait, enlarged and framed without a decorative
 * per-frame overlay. Profile assets stay local. */
function ProfileImage(){
 const texture=useTexture('/profile.png'),revisions=useCrtInvalidation();
 useLayoutEffect(()=>{revisions?.mark();return()=>{revisions?.mark()}},[texture,revisions]);
 const image=texture.image as {width:number;height:number};
 const size=containedPortrait(image.width,image.height,L.photoSize);
 return <group position={[L.photoX,L.photoY,0]}>
  <mesh position={[0,0,-.012]}><planeGeometry args={[L.photoSize+.07,L.photoSize+.07]}/><meshBasicMaterial color={C.screenTextMuted}/></mesh>
  <mesh position={[0,0,-.006]}><planeGeometry args={[L.photoSize,L.photoSize]}/><meshBasicMaterial color={C.screenBackground}/></mesh>
  <mesh><planeGeometry args={[size.width,size.height]}/><meshBasicMaterial map={texture} transparent color={C.screenText}/></mesh>
 </group>;
}
export default function StatsView(){
 const es=useLocale()==='es',profile=useProfileData(),selected=usePipBoyStore(selectSelectedIndex),selectItem=usePipBoyStore(s=>s.selectItem);
 const rows=statsRows(profile,es),detail=statsDetails(profile,es,selected);
 return <group>
  <Text position={[L.left,.99,0]} fontSize={.146} anchorX="left" color={C.screenText}>{es?'PERFIL PERSONAL':'PERSONAL STATS'}</Text>
  <Text position={[L.right,.99,0]} fontSize={.135} anchorX="right" color={C.screenTextDim}>{String(selected+1).padStart(2,'0')} / 04</Text>
  <mesh position={[0,.865,-.01]}><planeGeometry args={[L.right-L.left,.012]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
  <ProfileImage/>
  {rows.map((row,i)=>{const y=statsRowY(i),active=i===selected;return <group key={row.label} onClick={()=>selectItem(i)}>
   <mesh position={[(L.left+L.rowRight)/2,y,-.015]}><planeGeometry args={[L.rowRight-L.left,L.rowHeight]}/><meshBasicMaterial color={active?C.screenAccent:C.screenBackground}/></mesh>
   {active&&<mesh position={[L.left+.015,y,0]}><planeGeometry args={[.03,L.rowHeight]}/><meshBasicMaterial color={C.screenText}/></mesh>}
   <Text position={[L.labelX,y,0]} fontSize={.112} anchorX="left" color={active?C.screenText:C.screenTextMuted}>{row.label}</Text>
   <Text position={[L.valueX,y,0]} fontSize={L.valueSize} anchorX="left" color={active?C.screenText:C.screenTextDim}>{row.value}</Text>
  </group>})}
  <mesh position={[0,L.dividerY,-.01]}><planeGeometry args={[L.right-L.left,.012]}/><meshBasicMaterial color={C.screenAccent}/></mesh>
  <Text position={[L.left,L.detailHeadingY,0]} fontSize={.115} anchorX="left" color={C.screenTextMuted}>{detail.label}</Text>
  {detail.lines.map((line,i)=><Text key={i} position={[line.x,line.y,0]} fontSize={line.size} anchorX="left" color={C.screenTextDim}>{line.text}</Text>)}
 </group>;
}
