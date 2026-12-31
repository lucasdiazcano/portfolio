import assert from 'node:assert/strict';
import {Group,Mesh,MeshBasicMaterial,PlaneGeometry,CylinderGeometry,BoxGeometry,PerspectiveCamera,Vector3} from 'three';
import {KNOB_LAYOUT,KNOB_X,KNOB_Z,KNOB_FRONT,KNOB_GESTURE_PX,knobDetent,approachKnobAngle,activateKnob,gestureDistance,enlargedKnob,pickKnob} from '../src/app/[locale]/components/3d/models/pipBoyKnobs.ts';
import {createKnurlGeometry,createPanelBatchGeometry,PIPBOY_PANEL_BATCHES} from '../src/app/[locale]/components/3d/models/pipBoyGeometry.ts';
import {usePipBoyStore} from '../src/app/[locale]/components/3d/store/usePipBoyStore.ts';
const root=new Group();root.scale.setScalar(1.5);const mat=new MeshBasicMaterial(),knurl=createKnurlGeometry();
for(const specs of Object.values(PIPBOY_PANEL_BATCHES))root.add(new Mesh(createPanelBatchGeometry(specs),mat));
const screen=new Mesh(new PlaneGeometry(3.5,2.2),mat);screen.position.z=.15;root.add(screen);
for(const {id,y} of KNOB_LAYOUT){
 const g=new Group();g.position.set(KNOB_X,y,KNOB_Z);g.userData.pipboyKnob=id;root.add(g);
 const carrier=new Mesh(new CylinderGeometry(.14,.14,.055,24),mat);carrier.rotation.x=Math.PI/2;g.add(carrier);
 const ridge=new Mesh(knurl,mat);ridge.position.z=.085;ridge.rotation.x=Math.PI/2;g.add(ridge);
 const cap=new Mesh(new CylinderGeometry(.086,.086,.025,24),mat);cap.position.z=.155;cap.rotation.x=Math.PI/2;g.add(cap);
 const mark=new Mesh(new BoxGeometry(.028,.055,.009),mat);mark.position.set(0,.068,.173);g.add(mark);
}
root.updateMatrixWorld(true);
function projected(camera,rect,x,y,z){const p=new Vector3(x,y,z).applyMatrix4(root.matrixWorld).project(camera);return {x:rect.left+(p.x+1)*rect.width/2,y:rect.top+(1-p.y)*rect.height/2};}
const rows=[];
for(const [width,height,distance] of [[320,384,13.859655],[390,588,17.249961],[1440,750,9.49905]]){
 const rect={left:11,top:37,width,height};const camera=new PerspectiveCamera(45,width/height,.1,100);camera.position.set(0,0,distance);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 for(const {id,y} of KNOB_LAYOUT){const p=projected(camera,rect,KNOB_X,y,KNOB_Z+KNOB_FRONT);assert.equal(pickKnob(root,camera,rect,p.x,p.y),id);let ring=0;for(let j=0;j<24;j++){const a=2*Math.PI*j/24;if(pickKnob(root,camera,rect,p.x+11.5*Math.cos(a),p.y+11.5*Math.sin(a))===id)ring++;}assert.equal(ring,24,`${width} ${id} ring`);const rim=projected(camera,rect,KNOB_X,y+.14,KNOB_Z+KNOB_FRONT);assert.equal(pickKnob(root,camera,rect,p.x,p.y+Math.max(19,Math.abs(rim.y-p.y)+5)),null);if(width<400){assert.equal(pickKnob(root,camera,rect,p.x-11,p.y),id);assert.equal(pickKnob(root,camera,rect,p.x-14,p.y),null);}rows.push({width,id,center:p,ring});}
 const mid=projected(camera,rect,0,0,.15);assert.equal(pickKnob(root,camera,rect,mid.x,mid.y),null);
 const right=projected(camera,rect,2.3,0,.25);assert.equal(pickKnob(root,camera,rect,right.x,right.y),null);
 // Rear-facing and actual device enclosure occlude all knobs even at their projected 2D center.
 camera.position.z=-distance;camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 for(const {y} of KNOB_LAYOUT){const p=projected(camera,rect,KNOB_X,y,KNOB_Z+KNOB_FRONT);assert.equal(pickKnob(root,camera,rect,p.x,p.y),null);}
 // An additional intentional front occluder denies both direct and enlarged hits.
 camera.position.z=distance;camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 const block=new Mesh(new BoxGeometry(.55,.55,.1),mat);block.position.set(KNOB_X,.78,.55);root.add(block);const p=projected(camera,rect,KNOB_X,.78,KNOB_Z+KNOB_FRONT);assert.equal(pickKnob(root,camera,rect,p.x,p.y),null);assert.equal(pickKnob(root,camera,rect,p.x-9,p.y),null);root.remove(block);block.geometry.dispose();
}
const rect={left:0,top:0,width:100,height:100};
assert.equal(enlargedKnob([{id:'tab',x:50,y:30,visible:true},{id:'item',x:50,y:45,visible:true}],rect,50,30),null);
assert.equal(enlargedKnob([{id:'tab',x:5,y:40,visible:true}],rect,5,40),null);
assert.equal(enlargedKnob([{id:'tab',x:50,y:40,visible:false}],rect,50,40),null);
assert.equal(enlargedKnob([{id:'tab',x:50,y:40,visible:true}],rect,61.9,40),'tab');
assert.equal(enlargedKnob([{id:'tab',x:50,y:40,visible:true}],rect,62.1,40),null);
// A returning drag retains maximum excursion, rather than accepting its small net displacement.
assert(gestureDistance({x:0,y:0},[{x:35,y:0},{x:1,y:1}])>KNOB_GESTURE_PX);
assert(gestureDistance({x:0,y:0},[{x:3,y:4},{x:0,y:0}])<KNOB_GESTURE_PX);
assert.equal(knobDetent('tab',3,0,false),Math.PI*1.5);assert.equal(knobDetent('item',0,3,false),Math.PI*.75);assert.equal(knobDetent('inspect',0,0,true),Math.PI/2);
let a=Math.PI*1.5;for(let i=0;i<120;i++)a=approachKnobAngle(a,0,1/60,false);assert(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<1e-4);assert.equal(approachKnobAngle(0,2,.01,true),2);
const store=usePipBoyStore,originalTimeout=globalThis.setTimeout,timers=[];
try{
 globalThis.setTimeout=(fn,ms)=>{timers.push({fn,ms});return 0;};
 store.getState().reset();store.getState().setProjects([0,1,2].map(id=>({id:String(id),title:`Project ${id}`,description:'',technologies:[],sector:'',client:'',location:''})));
 activateKnob(store.getState(),'tab',false);assert.equal(store.getState().currentTab,'PROJECTS');activateKnob(store.getState(),'tab',false);assert.equal(store.getState().currentTab,'PROJECTS');assert.equal(timers.shift().ms,150);store.getState().setTransitioning(false);
 activateKnob(store.getState(),'item',false);assert.equal(store.getState().selectedItemIndex,1);activateKnob(store.getState(),'item',true);assert.equal(store.getState().selectedItemIndex,0);
 activateKnob(store.getState(),'inspect',false);assert.equal(store.getState().isViewingDetail,true);activateKnob(store.getState(),'tab',false);assert.equal(store.getState().currentTab,'PROJECTS');activateKnob(store.getState(),'inspect',false);assert.equal(store.getState().isViewingDetail,false);
 activateKnob(store.getState(),'tab',true);assert.equal(store.getState().currentTab,'STATS');
}finally{globalThis.setTimeout=originalTimeout;}
root.traverse(o=>{if(o.isMesh&&o.geometry!==knurl)o.geometry.dispose()});knurl.dispose();mat.dispose();
console.log({rows,frontHits:9,rearRejected:9,occlusionRejected:6,gestureReturningDragRejected:true,storeDetentAndDebounce:true});
