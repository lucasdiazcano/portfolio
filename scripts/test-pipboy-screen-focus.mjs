import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/components/3d/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context)}});
import {Box3,Matrix4,PerspectiveCamera,Vector3,Quaternion,Euler,Mesh,PlaneGeometry,MeshBasicMaterial,Raycaster} from 'three';
const {fitScreenPlane,snapshotOrbit,restoredOrbit,SCREEN_FOCUS_FILL,focusedTabFromUv}=await import('../src/app/[locale]/components/3d/ui/pipBoyScreenFocus.ts');
let maxNdc=0,maxRound=0,maxZoom=0,probes=0;
for(let i=0;i<1000;i++){
 const a=.3+(i%41)/14,rot=new Quaternion().setFromEuler(new Euler(i*.013,i*.021,i*.007)),world=new Matrix4().compose(new Vector3(i%7-3,i%11-5,.225),rot,new Vector3(1.5,1.5,1.5)),fit=fitScreenPlane(world,3.5,2.2,a,45),c=new PerspectiveCamera(45,a,.1,1000);c.position.copy(fit.position);c.up.copy(fit.up);c.lookAt(fit.center);c.updateMatrixWorld(true);
 let localMax=0;for(let u of [-1,1])for(let v of [-1,1]){let p=new Vector3(u*1.75,v*1.1,0).applyMatrix4(world),n=p.project(c);localMax=Math.max(localMax,Math.abs(n.x),Math.abs(n.y));assert(Math.abs(n.x)<=.88+1e-12&&Math.abs(n.y)<=.88+1e-12);probes++}maxNdc=Math.max(maxNdc,Math.abs(localMax-.88));
 const b=new Box3(new Vector3(-3.925,-3.08,-1.074),new Vector3(3.925,3.105,.956)),dir=new Vector3(Math.sin(i*.043)*Math.cos(i*.018),Math.sin(i*.018),Math.cos(i*.043)*Math.cos(i*.018)).normalize(),ratio=.8+(i%37)/30,orig=restoredOrbit({direction:dir,relativeZoom:ratio},b,a,45),snap=snapshotOrbit(orig.position,orig.center,b,a,45),rest=restoredOrbit(snap,b,a,45),changed=restoredOrbit(snap,b,a*.7,45);maxRound=Math.max(maxRound,rest.position.distanceTo(orig.position));const second=snapshotOrbit(changed.position,changed.center,b,a*.7,45);if(changed.distance>changed.min+1e-10&&changed.distance<changed.max-1e-10)maxZoom=Math.max(maxZoom,Math.abs(snap.relativeZoom-second.relativeZoom));
}
assert(maxNdc<1e-12&&maxRound<1e-10&&maxZoom<1e-12);
const world=new Matrix4().makeScale(1.5,1.5,1.5);world.setPosition(0,0,.225);
for(const [w,h] of [[390,631],[320,388],[1440,750]]){const f=fitScreenPlane(world,3.5,2.2,w/h,45),px=h/(2*Math.tan(Math.PI/8)*f.distance),width=f.width*px,height=f.height*px;console.log({w,h,distance:f.distance,width,height,tabHitWidth:width*.88/(4.06*3.5/2.2),tabHitHeight:height*.6/4.06});assert(width<=w*SCREEN_FOCUS_FILL+1e-10&&height<=h*SCREEN_FOCUS_FILL+1e-10);assert(width*.88/(4.06*3.5/2.2)>=24&&height*.6/4.06>=24)}
// Actual screen mesh UV intersection and enlarged hit target, including gaps and misses.
const vw=4.06*3.5/2.2,vh=4.06,mat=new MeshBasicMaterial(),g=new PlaneGeometry(3.5,2.2),mesh=new Mesh(g,mat);
mesh.updateMatrixWorld(true);
function hit(localX,localY) {
 const ray=new Raycaster(new Vector3(localX*3.5/vw,localY*2.2/vh,5),new Vector3(0,0,-1));
 const [intersection]=ray.intersectObject(mesh);return intersection?focusedTabFromUv(intersection.uv.x,intersection.uv.y,vw,vh):null;
}
for(let i=0;i<4;i++)for(let x of [-.43,0,.43])for(let y of [1.21,1.5,1.79])assert.equal(hit((i-1.5)*.95+x,y),i);
for(let i=0;i<3;i++)assert.equal(hit((i-1)*.95,1.5),null);
for(const y of [1.19,1.81,0,-1.5])assert.equal(hit(-1.425,y),null);
assert.equal(focusedTabFromUv(NaN,.8,vw,vh),null);assert.equal(hit(4,1.5),null);mat.dispose();g.dispose();
console.log({probes,maxNdc,maxRound,maxZoom,hitArea:'physical mesh UV 0.88×0.60, 36 valid ray intersections and gaps/misses'});
// Preserve the existing intentional tab debounce; a rapid second intent does not
// bypass the transition, and a subsequent click works as soon as its timer fires.
const {usePipBoyStore}=await import('../src/app/[locale]/components/3d/store/usePipBoyStore.ts');
const originalTimeout=globalThis.setTimeout,scheduled=[];
try {
 globalThis.setTimeout=(fn,ms)=>{scheduled.push({fn,ms});return 0;};
 const store=usePipBoyStore;
 store.getState().setTab('PROJECTS');assert.equal(store.getState().currentTab,'PROJECTS');
 store.getState().setTab('DATA');assert.equal(store.getState().currentTab,'PROJECTS');
 assert.equal(scheduled.length,1);assert.equal(scheduled[0].ms,150);scheduled.shift().fn();
 store.getState().setTab('DATA');assert.equal(store.getState().currentTab,'DATA');
 assert.equal(scheduled.length,1);scheduled.shift().fn();assert.equal(store.getState().isTransitioning,false);
}finally{globalThis.setTimeout=originalTimeout;}
console.log({tabDebounce:'rapid intent rejected; accepted after exact 150ms timer'});
