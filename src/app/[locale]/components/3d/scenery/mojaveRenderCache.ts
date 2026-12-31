import {Color,DepthFormat,DepthTexture,HalfFloatType,FloatType,UnsignedByteType,UnsignedIntType,NearestFilter,NoColorSpace,LinearSRGBColorSpace,RGBAFormat,Vector3,WebGLRenderTarget,type PerspectiveCamera,type Camera,type Scene,type WebGLRenderer} from 'three';
import {renderCrtPass} from '../render/crtRenderPass';

export const SCENIC_CACHE_MAX_BYTES=128*1024*1024;
/** Approximate added target storage: resolved color+24-bit depth (aligned to
 * 4 bytes), plus a distinct multisample allocation when requested. Not a GPU
 * allocation query or total renderer memory estimate. */
export function scenicTargetBudget(reference:WebGLRenderTarget,maxSamples:number){
 const {width,height,texture,samples}=reference;
 const color=texture.type===HalfFloatType?8:texture.type===FloatType?16:texture.type===UnsignedByteType?4:0;
 const effectiveSamples=Math.min(samples,Math.max(0,maxSamples));
 const bytes=width*height*(color+4)*(1+effectiveSamples);
 const supported=width>0&&height>0&&Number.isSafeInteger(bytes)&&color>0&&texture.format===RGBAFormat&&reference.depthBuffer&&!reference.stencilBuffer&&!texture.generateMipmaps&&(texture.colorSpace===NoColorSpace||texture.colorSpace===LinearSRGBColorSpace);
 return {bytes,effectiveSamples,supported,withinBudget:supported&&bytes<=SCENIC_CACHE_MAX_BYTES};
}
export function makeScenicTarget(){
 const depth=new DepthTexture(1,1,UnsignedIntType);depth.format=DepthFormat;depth.minFilter=depth.magFilter=NearestFilter;depth.generateMipmaps=false;depth.colorSpace=NoColorSpace;
 return new WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false,depthTexture:depth,resolveDepthBuffer:true,generateMipmaps:false,type:HalfFloatType,format:RGBAFormat});
}
/** Match the *current live composer target* format, not its alternating
 * ping-pong identity. Reallocation only on actual configuration changes. */
export function syncScenicTarget(target:WebGLRenderTarget,reference:WebGLRenderTarget){
 const t=target.texture,r=reference.texture;
 const unchanged=target.width===reference.width&&target.height===reference.height&&target.samples===reference.samples&&t.type===r.type&&t.format===r.format&&t.internalFormat===r.internalFormat&&t.colorSpace===r.colorSpace&&t.minFilter===r.minFilter&&t.magFilter===r.magFilter&&t.generateMipmaps===r.generateMipmaps;
 if(unchanged)return false;
 const sizeChanged=target.width!==reference.width||target.height!==reference.height;if(!sizeChanged)target.dispose();target.samples=reference.samples;t.type=r.type;t.format=r.format;t.internalFormat=r.internalFormat;t.colorSpace=r.colorSpace;t.minFilter=r.minFilter;t.magFilter=r.magFilter;t.generateMipmaps=false;
 target.setSize(reference.width,reference.height);if(target.depthTexture){target.depthTexture.image.width=reference.width;target.depthTexture.image.height=reference.height;target.depthTexture.needsUpdate=true;}
 return true;
}
/** Embedded old camera-space point was S times local B-camera-space point.
 * Near/far scaled exactly the same yield identical normalized z as well as
 * x/y, allowing actual resolved scenic depth to be composed with device/rain. */
export function setScenicDepth(camera:PerspectiveCamera,near:number,far:number,scale:number){const n=near/scale,f=far/scale;if(camera.near!==n||camera.far!==f){camera.near=n;camera.far=f;camera.updateProjectionMatrix();return true;}return false;}
export class ScenicRevision {
 private valid=false;private eye=new Vector3();private scale=0;private aspect=0;private fov=0;private near=0;private far=0;private time=-1;private rain=-1;
 invalidate(){this.valid=false;}
 /** Orbit damping approaches its limit asymptotically. Compare to the last
  * actually painted pose, not the previous frame. Keep other dependencies exact.
  * Pixel bound uses actual framebuffer height (thus <=0.1 CSS px at DPR >=1)
  * and minimum real geometry depth. Scale changes depth only; separately bound
  * relative scale and a conservative normalized-depth displacement of a fixed
  * surface point. Edges can still change sample coverage; not bit equivalence. */
 dirty(eye:Vector3,scale:number,aspect:number,fov:number,near:number,far:number,time:number,rain:number,minDepth?:number,height?:number){
  if(!this.valid||this.aspect!==aspect||this.fov!==fov||this.near!==near||this.far!==far||this.time!==time||this.rain!==rain)return true;
  if(this.eye.equals(eye)&&this.scale===scale)return false;
  if(!minDepth||!height)return true;
  const delta=this.eye.distanceTo(eye),relativeScale=Math.abs(scale-this.scale)/Math.min(scale,this.scale),d=minDepth-delta;
  if(!(d>0&&relativeScale<=1e-5))return true;
  const tan=Math.tan(fov*Math.PI/360),focal=height/(2*tan);
  const pixels=focal*delta*(1+Math.hypot(aspect*tan,tan))/d;
  const depth=far/(far-near)*near/(Math.min(scale,this.scale)*d)*(relativeScale+delta/d);
  return pixels>.1||depth>4/16777215;
 }
 didPaint(eye:Vector3,scale:number,aspect:number,fov:number,near:number,far:number,time:number,rain:number){this.eye.copy(eye);this.scale=scale;this.aspect=aspect;this.fov=fov;this.near=near;this.far=far;this.time=time;this.rain=rain;this.valid=true;}
}
/** Scoped same-renderer pass. Existing CRT transaction restores previous
 * framebuffer/cube/mip, autoClear and XR; no explicit viewport/scissor override
 * is made (target owns its full viewport/scissor). Preserve clear state and
 * autoclear components that this pass changes. No work while cache is clean. */
export function renderScenicPass(renderer:WebGLRenderer,scene:Scene,camera:Camera,target:WebGLRenderTarget,clearScratch:Color){
 const priorAlpha=renderer.getClearAlpha(),priorColor=renderer.getClearColor(clearScratch);
 const priorColorClear=renderer.autoClearColor,priorDepthClear=renderer.autoClearDepth,priorStencilClear=renderer.autoClearStencil;
 try{renderer.setClearColor(0,1);renderer.autoClearColor=true;renderer.autoClearDepth=true;renderer.autoClearStencil=false;return renderCrtPass(renderer,scene,camera,target);}
 finally{renderer.setClearColor(priorColor,priorAlpha);renderer.autoClearColor=priorColorClear;renderer.autoClearDepth=priorDepthClear;renderer.autoClearStencil=priorStencilClear;}
}

/** Verify actual renderer-owned color/depth framebuffer attachments on each
 * allocation/context generation. Do not consume renderer-wide gl.getError():
 * unrelated old context objects in the existing composer can log INVALID_OPERATION
 * on resize even when this cache's target is valid. Three state binding tracks
 * each target and is restored to exact pre-check DRAW/READ handles. */
export function verifyScenicTarget(renderer:WebGLRenderer,target:WebGLRenderTarget){
 const gl=renderer.getContext() as WebGL2RenderingContext;if(gl.isContextLost())return false;
 const p=renderer.properties.get(target) as {__webglFramebuffer?:WebGLFramebuffer|WebGLFramebuffer[];__webglMultisampledFramebuffer?:WebGLFramebuffer};
 const resolved=Array.isArray(p.__webglFramebuffer)?p.__webglFramebuffer[0]:p.__webglFramebuffer;if(!resolved)return false;
 const oldDraw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer|null,oldRead=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer|null;
 const valid=(fb:WebGLFramebuffer,depthKind:number)=>{renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);return gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)===depthKind&&gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_DEPTH_SIZE)>=24&&gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)!==gl.NONE;};
 try{return valid(resolved,gl.TEXTURE)&&(!p.__webglMultisampledFramebuffer||valid(p.__webglMultisampledFramebuffer,gl.RENDERBUFFER));}
 finally{renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,oldDraw);renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER,oldRead);}
}
