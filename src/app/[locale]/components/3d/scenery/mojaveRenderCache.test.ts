import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {makeScenicTarget,renderScenicPass,SCENIC_CACHE_MAX_BYTES,ScenicRevision,scenicTargetBudget,setScenicDepth,syncScenicTarget,verifyScenicTarget} from './mojaveRenderCache';
import {deviceFarDepth,localDepthBounds,sceneDepthAtEye,scenicScale,stageMatrix,updateVirtualCamera,virtualPose} from './mojaveStage';
import {makeMojaveGeometry} from './mojaveGeometry';
const near=(x:number,y:number,e=1e-10)=>assert.ok(Math.abs(x-y)<=e,`${x} vs ${y}`);

test('real linear color and DEPTH24 target matches composer metadata, effective MSAA and bounded estimated cache storage',()=>{
 const ref=new THREE.WebGLRenderTarget(1440,755,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,samples:8,depthBuffer:true,stencilBuffer:false});ref.texture.colorSpace=THREE.NoColorSpace;
 const b=scenicTargetBudget(ref,4);assert.deepEqual(b,{bytes:1440*755*60,effectiveSamples:4,supported:true,withinBudget:true});assert.equal(SCENIC_CACHE_MAX_BYTES,134217728);
 const target=makeScenicTarget();assert.equal(syncScenicTarget(target,ref),true);const alternate=ref.clone();assert.equal(syncScenicTarget(target,alternate),false,'identical alternating composer target identity must not dirty cache');alternate.dispose();assert.equal(target.width,1440);assert.equal(target.height,755);assert.equal(target.samples,8);assert.equal(target.resolveDepthBuffer,true);assert.equal(target.texture.type,THREE.HalfFloatType);assert.equal(target.texture.colorSpace,THREE.NoColorSpace);assert.equal(target.depthTexture?.type,THREE.UnsignedIntType);assert.equal(target.depthTexture?.format,THREE.DepthFormat);assert.equal(target.depthTexture?.minFilter,THREE.NearestFilter);assert.equal(target.depthTexture?.magFilter,THREE.NearestFilter);assert.equal(target.depthTexture?.image.width,1440);assert.equal(target.depthTexture?.image.height,755);
 ref.setSize(390,618);assert.equal(syncScenicTarget(target,ref),true);assert.equal(target.depthTexture?.image.width,390);assert.equal(target.depthTexture?.image.height,618);assert.equal(scenicTargetBudget(ref,4).bytes,390*618*60);assert.equal(syncScenicTarget(target,ref),false);
 ref.setSize(3840,2160);assert.equal(scenicTargetBudget(ref,8).withinBudget,false);ref.texture.colorSpace=THREE.SRGBColorSpace;assert.equal(scenicTargetBudget(ref,4).supported,false);ref.texture.colorSpace=THREE.NoColorSpace;ref.stencilBuffer=true;assert.equal(scenicTargetBudget(ref,4).supported,false);
 target.dispose();ref.dispose();
});

test('dirty revision uses actual virtual eye, scale, lens, depth planes, time and rain; a successful paint alone clears it',()=>{
 const rev=new ScenicRevision(),eye=new THREE.Vector3(.1,1.9,.2),args=[9,1.49,45,.1,5000,1,.0] as const;
 assert.equal(rev.dirty(eye,...args),true);assert.equal(rev.dirty(eye,...args),true);rev.didPaint(eye,...args);assert.equal(rev.dirty(eye.clone(),...args),false);eye.x+=.01;assert.equal(rev.dirty(eye,...args),true);eye.x-=.01;assert.equal(rev.dirty(eye,...args),false);
 for(let i=0;i<args.length;i++){const a=[...args] as number[];a[i]+=.01;assert.equal(rev.dirty(eye,a[0],a[1],a[2],a[3],a[4],a[5],a[6]),true);}
 rev.invalidate();assert.equal(rev.dirty(eye,...args),true);rev.didPaint(eye,...args);assert.equal(rev.dirty(eye,...args),false);
});

test('actual scaled B camera depth and x/y projection are equivalent to original stage embedding for variable poses',()=>{
 const g=makeMojaveGeometry(),local=localDepthBounds(Object.values(g)),bounds=new THREE.Box3(new THREE.Vector3(-4.119999885559082,-2.6612499997764827,-3.343000054359436),new THREE.Vector3(4.104999899864197,2.559999942779541,1.663975019454956)),center=bounds.getCenter(new THREE.Vector3()),B=new THREE.PerspectiveCamera(45,1,.1,500),eye=new THREE.Vector3(),look=new THREE.Vector3(),scratch=new THREE.Vector3(),matrix=new THREE.Matrix4(),tmp=new THREE.Matrix4();let n=0,max=0;
 for(const aspect of [.63,1,1.9,4])for(const yaw of [0,.5,1.7,3.1,5.4])for(const elevation of [-.8,0,.9])for(const distance of [5,10,24,55]){
  const d=new THREE.Vector3(Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(yaw)*Math.cos(elevation));const C=new THREE.PerspectiveCamera(45,aspect,.1,5000);C.position.copy(center).addScaledVector(d,distance);C.lookAt(center);C.updateMatrixWorld(true);virtualPose(d,distance,eye);updateVirtualCamera(B,C,eye,look);const scale=scenicScale(deviceFarDepth(bounds,C.matrixWorldInverse,scratch),sceneDepthAtEye(local,eye).min);setScenicDepth(B,C.near,C.far,scale);stageMatrix(C.matrixWorld,B.matrixWorldInverse,scale,matrix,tmp);
  for(const p of [new THREE.Vector3(-7.9,5.9,-14),new THREE.Vector3(-45,7,-108),new THREE.Vector3(0,0,-10),new THREE.Vector3(30,2,-100)]){const a=p.clone().applyMatrix4(matrix).project(C),b=p.clone().project(B);max=Math.max(max,a.distanceTo(b));near(a.x,b.x);near(a.y,b.y);near(a.z,b.z);n++;}
 }
 for(const x of Object.values(g))x.dispose();assert.equal(n,960);console.log('scenic exact staged NDC xyz',n,'max error',max);
 const file=readFileSync('src/app/[locale]/components/3d/scenery/MojaveScenery.tsx','utf8');assert.match(file,/gl_FragDepth=texture2D\(uScenicDepth,vUv\)\.r/);assert.match(file,/gl_FragColor=texture2D\(uScenicColor,vUv\)/);assert.match(file,/toneMapped:false,depthTest:true,depthWrite:true,depthFunc:LessEqualDepth/);assert.ok(!file.includes('#include <colorspace_fragment>'));
});

test('scenic offscreen renderer transaction restores original clear, target, face, mip, auto-clear components and XR even on throw',()=>{
 const prior=new THREE.WebGLRenderTarget(4,4),next=makeScenicTarget(),color=new THREE.Color(.2,.3,.4),clear=new THREE.Color();let active=prior,face=2,mip=1,alpha=.4,fail=false,called=0;
 const gl={autoClear:false,autoClearColor:false,autoClearDepth:false,autoClearStencil:true,xr:{enabled:true,isPresenting:true},getRenderTarget:()=>active,getActiveCubeFace:()=>face,getActiveMipmapLevel:()=>mip,getContext:()=>({isContextLost:()=>false}),getClearAlpha:()=>alpha,getClearColor:(out:THREE.Color)=>out.copy(color),setClearColor:(value:THREE.Color|number,a:number)=>{color.set(value);alpha=a;},setRenderTarget:(target:THREE.WebGLRenderTarget,f=0,m=0)=>{active=target;face=f;mip=m;},render:()=>{called++;assert.equal(active,next);assert.equal(alpha,1);assert.equal(color.getHex(),0);assert.equal(gl.autoClear,true);assert.equal(gl.autoClearDepth,true);assert.equal(gl.autoClearColor,true);assert.equal(gl.autoClearStencil,false);assert.equal(gl.xr.enabled,false);if(fail)throw Error('render failed');}};
 const R=gl as unknown as THREE.WebGLRenderer,scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();assert.equal(renderScenicPass(R,scene,camera,next,clear),true);fail=true;assert.throws(()=>renderScenicPass(R,scene,camera,next,clear),/render failed/);assert.equal(called,2);assert.equal(active,prior);assert.equal(face,2);assert.equal(mip,1);assert.equal(alpha,.4);near(color.r,.2);near(color.g,.3);near(color.b,.4);assert.equal(gl.autoClear,false);assert.equal(gl.autoClearColor,false);assert.equal(gl.autoClearDepth,false);assert.equal(gl.autoClearStencil,true);assert.equal(gl.xr.enabled,true);assert.equal(gl.xr.isPresenting,true);prior.dispose();next.dispose();
});

test('allocation attachment gate checks resolved texture and multisample depth renderbuffer, restores both bindings without draining unrelated GL errors',()=>{
 const target=makeScenicTarget(),resolved={},ms={},priorDraw={},priorRead={};let draw=priorDraw,read=priorRead,lost=false,depthBits=24,queries=0;
 const gl={DRAW_FRAMEBUFFER:1,READ_FRAMEBUFFER:2,DRAW_FRAMEBUFFER_BINDING:3,READ_FRAMEBUFFER_BINDING:4,FRAMEBUFFER_COMPLETE:5,DEPTH_ATTACHMENT:6,COLOR_ATTACHMENT0:7,FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE:8,FRAMEBUFFER_ATTACHMENT_DEPTH_SIZE:9,TEXTURE:10,RENDERBUFFER:11,NONE:0,isContextLost:()=>lost,getParameter:(x:number)=>x===3?draw:read,checkFramebufferStatus:()=>5,getFramebufferAttachmentParameter:(_t:number,attachment:number,p:number)=>{queries++;if(p===9)return depthBits;return attachment===6?(draw===ms?11:10):10;},getError:()=>{throw Error('must not consume shared GL errors')}};
 const r={getContext:()=>gl,properties:{get:()=>({__webglFramebuffer:resolved,__webglMultisampledFramebuffer:ms})},state:{bindFramebuffer:(t:number,f:object)=>{if(t===1)draw=f;else read=f;}}} as unknown as THREE.WebGLRenderer;
 assert.equal(verifyScenicTarget(r,target),true);assert.equal(queries,6);assert.equal(draw,priorDraw);assert.equal(read,priorRead);
 depthBits=16;assert.equal(verifyScenicTarget(r,target),false);assert.equal(draw,priorDraw);assert.equal(read,priorRead);
 lost=true;assert.equal(verifyScenicTarget(r,target),false);target.dispose();
});

test('damping tolerance is cumulative against last actual paint, bounds point projection and depth at multiple target sizes, keeps exact visual controls',()=>{
 for(const [width,height] of [[320,414],[390,618],[1440,755],[2880,1510]]){
  const aspect=width/height,scale=5,fov=45,nearPlane=.1,farPlane=5000,time=2,rain=0,minDepth=3,eye=new THREE.Vector3(),moved=new THREE.Vector3(),rev=new ScenicRevision();
  const fixed=[scale,aspect,fov,nearPlane,farPlane,time,rain] as const;
  rev.didPaint(eye,...fixed);
  let step=0;
  for(let i=1;i<=1000;i++){moved.set(i*1e-6,-i*5e-7,i*5e-7);if(rev.dirty(moved,...fixed,minDepth,height)){step=i;break;}}
  assert.ok(step>1&&step<1000,'tolerance eventually repaints cumulative motion');
  moved.set((step-1)*1e-6,-(step-1)*5e-7,(step-1)*5e-7);assert.equal(rev.dirty(moved,...fixed,minDepth,height),false);
  const a=new THREE.PerspectiveCamera(fov,aspect,nearPlane/scale,farPlane/scale),b=a.clone();b.position.copy(moved);b.updateMatrixWorld();a.updateMatrixWorld();
  for(const u of [-1,-.5,0,.5,1])for(const v of [-1,0,1])for(const d of [3,8,100]){
   const p=new THREE.Vector3(u*d*Math.tan(fov*Math.PI/360)*aspect,v*d*Math.tan(fov*Math.PI/360),-d),p0=p.clone().project(a),p1=p.clone().project(b);
   assert.ok(Math.hypot((p0.x-p1.x)*width/2,(p0.y-p1.y)*height/2)<=.1);
   assert.ok(Math.abs(p0.z-p1.z)/2<=4/16777215);
  }
  assert.equal(rev.dirty(eye,scale*(1+1.1e-5),aspect,fov,nearPlane,farPlane,time,rain,minDepth,height),true);
  assert.equal(rev.dirty(eye,scale*(1+1e-6),aspect,fov,nearPlane,farPlane,time,rain,minDepth,height),false);
  assert.equal(rev.dirty(eye,scale,aspect,fov,nearPlane,farPlane,time,rain+.000001,minDepth,height),true);
  assert.equal(rev.dirty(eye,scale,aspect,fov,nearPlane,farPlane,time+1,rain,minDepth,height),true);
  moved.set(step*1e-6,-step*5e-7,step*5e-7);rev.didPaint(moved,...fixed);assert.equal(rev.dirty(moved,...fixed,minDepth,height),false);
 }
});
