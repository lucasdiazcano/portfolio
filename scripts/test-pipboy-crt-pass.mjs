import assert from 'node:assert/strict';
import {renderCrtPass} from '../src/app/[locale]/components/3d/render/crtRenderPass.ts';
const old={},target={},scene={},camera={};
for(const failure of ['none','render','lost']){
 let current=old,face=3,mip=2,draws=0;const calls=[];
 const gl={autoClear:false,xr:{enabled:true,isPresenting:true},getContext:()=>({isContextLost:()=>failure==='lost'}),getRenderTarget:()=>current,getActiveCubeFace:()=>face,getActiveMipmapLevel:()=>mip,setRenderTarget:(t,f=0,m=0)=>{current=t;face=f;mip=m;calls.push([t,f,m]);},render:(s,c)=>{assert.equal(s,scene);assert.equal(c,camera);assert.equal(current,target);assert.equal(gl.autoClear,true);assert.equal(gl.xr.enabled,false);assert.equal(gl.xr.isPresenting,false);draws++;if(failure==='render')throw Error('fixture')}};
 if(failure==='render')assert.throws(()=>renderCrtPass(gl,scene,camera,target),/fixture/);else assert.equal(renderCrtPass(gl,scene,camera,target),failure!=='lost');
 assert.equal(current,old);assert.equal(face,3);assert.equal(mip,2);assert.equal(gl.autoClear,false);assert.equal(gl.xr.enabled,true);assert.equal(gl.xr.isPresenting,true);
 assert.equal(draws,failure==='lost'?0:1);assert.equal(calls.length,failure==='lost'?0:2);
}
console.log('CRT render transaction PASS success/failure/context-lost; exact target face/mip & state restoration');
