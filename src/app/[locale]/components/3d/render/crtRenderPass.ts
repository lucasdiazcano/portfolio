import type {Camera,Scene,WebGLRenderer,WebGLRenderTarget} from 'three';
/** Explicit renderer transaction. No framebuffer size, camera, viewport or
 * texture filtering changes. setRenderTarget restores viewport/scissor for
 * the restored target according to Three's existing renderer contract. */
export function renderCrtPass(gl:WebGLRenderer,scene:Scene,camera:Camera,target:WebGLRenderTarget){
 if(gl.getContext().isContextLost())return false;
 const prior={target:gl.getRenderTarget(),face:gl.getActiveCubeFace(),mip:gl.getActiveMipmapLevel(),autoClear:gl.autoClear,xrEnabled:gl.xr.enabled,xrPresenting:gl.xr.isPresenting};
 try{
   gl.autoClear=true;gl.xr.enabled=false;gl.xr.isPresenting=false;
   gl.setRenderTarget(target);
   gl.render(scene,camera);
   return true;
 }finally{
   try{gl.setRenderTarget(prior.target,prior.face,prior.mip);}
   finally{gl.autoClear=prior.autoClear;gl.xr.enabled=prior.xrEnabled;gl.xr.isPresenting=prior.xrPresenting;}
 }
}
