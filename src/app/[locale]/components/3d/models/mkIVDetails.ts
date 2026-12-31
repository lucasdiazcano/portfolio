import {BoxGeometry,BufferGeometry,CylinderGeometry,Euler,ExtrudeGeometry,Matrix4,Quaternion,Shape,Path,Vector3} from 'three';
import {TextGeometry,type Font} from 'three-stdlib';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

type P=readonly [number,number,number];
function transform(g:BufferGeometry,at:P,rotation:P=[0,0,0]){const geometry=g.index?g.toNonIndexed():g;if(geometry!==g)g.dispose();return geometry.applyMatrix4(new Matrix4().compose(new Vector3(...at),new Quaternion().setFromEuler(new Euler(...rotation)),new Vector3(1,1,1)));}
function batch(parts:BufferGeometry[]){try{const result=mergeGeometries(parts,false);if(!result)throw new Error('Incompatible Mk IV detail batch');result.computeBoundingBox();result.computeBoundingSphere();return result;}finally{for(const p of parts)p.dispose();}}
export function createMkIVFastenerBatches(anchors:readonly P[]){const collar:BufferGeometry[]=[],heads:BufferGeometry[]=[];for(let i=0;i<anchors.length;i++){
 const [x,y,z]=anchors[i];collar.push(transform(new CylinderGeometry(.062,.062,.024,16),[x,y,z],[Math.PI/2,0,0]));
 const s=new Shape();s.absarc(0,0,.043,0,Math.PI*2,false);const slot=new Path();slot.moveTo(-.031,-.008);slot.lineTo(-.031,.008);slot.lineTo(.031,.008);slot.lineTo(.031,-.008);slot.closePath();s.holes.push(slot);
 const head=new ExtrudeGeometry(s,{depth:.013,bevelEnabled:false,curveSegments:8});heads.push(transform(head,[x,y,z+.012],[0,0,.32+i*.61]));
 }return {collars:batch(collar),heads:batch(heads)};}
/** Actual individual louvers over a closed recess floor and latch reinforcing ribs.
 * The dark slots communicate recesses, not open ports through the housing. */
export function createMkIVLouverBatch(center:P,count:number,spacing:number,width:number){return batch(Array.from({length:count},(_,i)=>transform(new BoxGeometry(width,.022,.033),[center[0],center[1]+(i-(count-1)/2)*spacing,center[2]],[.13,0,0])));}
export function createMkIVClaspRibs(center:P){return batch(Array.from({length:4},(_,i)=>transform(new BoxGeometry(.035,.23,.07),[center[0]+(i-1.5)*.14,center[1],center[2]])));}
export function createMkIVGaugeTicks(radius:number){return batch(Array.from({length:9},(_,i)=>{const t=(225-i*270/8)*Math.PI/180,rr=radius*.66;return transform(new BoxGeometry(i%4===0?.013:.007,i%4===0?.039:.025,.003),[rr*Math.cos(t),rr*Math.sin(t),.047],[0,0,t-Math.PI/2]);}));}
export function gaugeCursorAngle(index:number,count:number){const t=Math.max(0,Math.min(1,index/Math.max(1,count-1)));return (225-270*t)*Math.PI/180;}

/** Longitudinal casing hinge along its rear split. All hardware is outside
 * the minimum wrist lumen; interleaved cast barrels and a visible steel pin. */
export function createMkIVHingeBatches(){const cast:BufferGeometry[]=[],pins:BufferGeometry[]=[];for(const cx of [-.86,.86]){for(const dx of [-.29,.29])cast.push(transform(new CylinderGeometry(.092,.092,.26,20),[cx+dx,-.015,-1.97],[0,0,Math.PI/2]));pins.push(transform(new CylinderGeometry(.072,.072,.34,20),[cx,-.015,-1.97],[0,0,Math.PI/2]));for(const y of [-.11,.11])cast.push(transform(new BoxGeometry(.82,.10,.065),[cx,y,-1.94]));}return {hinge:batch(cast),pins:batch(pins)};}
export function createMkIVItemScale(center:P){return batch(Array.from({length:9},(_,i)=>{const angle=(110+i*140/8)*Math.PI/180,r=.30;return transform(new BoxGeometry(.010,i%4===0?.045:.026,.004),[center[0]+r*Math.cos(angle),center[1]+r*Math.sin(angle),center[2]],[0,0,angle-Math.PI/2]);}));}

export const MKIV_LABELS=[
 {text:'KUKINO SYSTEMS',at:[-1.24,1.394,.923] as P,size:.079},{text:'MODE',at:[1.64,1.147,.708] as P,size:.047},
 {text:'STATS',at:[1.53,.986,.708] as P,size:.043},{text:'WORK',at:[1.53,.896,.708] as P,size:.043},{text:'SKILLS',at:[1.53,.806,.708] as P,size:.043},{text:'DATA',at:[1.53,.716,.708] as P,size:.043},
 {text:'INDEX',at:[1.49,.139,.708] as P,size:.055},{text:'ITEM',at:[1.46,-.171,.708] as P,size:.056},{text:'OPEN',at:[1.47,-.96,.708] as P,size:.053},
] as const;
/** Original raised legends, physically positioned and batched into one draw. */
export function createMkIVLabelBatch(font:Font){return batch(MKIV_LABELS.map(l=>transform(new TextGeometry(l.text,{font,size:l.size,height:.0025,curveSegments:2,bevelEnabled:false}),l.at)));}
