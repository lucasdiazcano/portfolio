/* Actual WebGL cube face attachment/clear/draw witness. No readback or gl.finish.
 * Existing parent rerenders can recapture the same target; record identities and
 * face sets, not a synthetic six-call counter. */
async function instrumentStudio(page){
 await page.addInitScript(()=>{
  const W=WebGL2RenderingContext.prototype,bound=new WeakMap(),attachments=new WeakMap(),ids=new WeakMap(),views=new WeakMap();
  let next=1;const id=t=>{if(!ids.has(t))ids.set(t,next++);return ids.get(t);};
  const S=window.__studioProbe={events:[],lost:0,restored:0,nullAttributes:0,created:0,deleted:0,draws:0,outputs:[]};
  const bind=W.bindFramebuffer;W.bindFramebuffer=function(target,fb){if(target===this.FRAMEBUFFER||target===this.DRAW_FRAMEBUFFER)bound.set(this,fb);return bind.apply(this,arguments);};
  const viewport=W.viewport;W.viewport=function(x,y,w,h){views.set(this,[w,h]);return viewport.apply(this,arguments);};
  const attach=W.framebufferTexture2D;W.framebufferTexture2D=function(target,attachment,face,texture){const fb=bound.get(this);if(fb&&target!==this.READ_FRAMEBUFFER&&attachment===this.COLOR_ATTACHMENT0){if(texture&&face>=this.TEXTURE_CUBE_MAP_POSITIVE_X&&face<=this.TEXTURE_CUBE_MAP_NEGATIVE_Z){attachments.set(fb,{texture:id(texture),face:face-this.TEXTURE_CUBE_MAP_POSITIVE_X});}else attachments.delete(fb);}return attach.apply(this,arguments);};
  const make=W.createTexture;W.createTexture=function(){const t=make.apply(this,arguments);if(t){id(t);S.created++;}return t;};
  const del=W.deleteTexture;W.deleteTexture=function(t){if(t)S.deleted++;return del.apply(this,arguments);};
  const attrs=W.getContextAttributes;W.getContextAttributes=function(){const a=attrs.call(this);if(a===null)S.nullAttributes++;return a;};
  document.addEventListener('webglcontextlost',()=>{S.lost++;S.events.push({kind:'lost',t:performance.now(),created:S.created,deleted:S.deleted});},true);
  document.addEventListener('webglcontextrestored',()=>{S.restored++;S.events.push({kind:'restored',t:performance.now(),created:S.created,deleted:S.deleted});},true);
  const record=(gl,kind)=>{const face=attachments.get(bound.get(gl));if(face){const v=views.get(gl);if(v&&v[0]===128&&v[1]===128)S.events.push({kind,...face,t:performance.now(),generation:document.querySelector('canvas')?.dataset.studioEnvironmentGeneration??null});}};
  const clear=W.clear;W.clear=function(){record(this,'clear');return clear.apply(this,arguments);};
  let prior=0;for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=W[n];W[n]=function(...a){S.draws++;record(this,'draw');if(!bound.get(this)){S.outputs.push(S.draws-prior);prior=S.draws;}return f.apply(this,a);};}
  window.__studioSnapshot=()=>({events:S.events.slice(),lost:S.lost,restored:S.restored,nullAttributes:S.nullAttributes,created:S.created,deleted:S.deleted,draws:S.draws,outputs:S.outputs.slice()});
 });
}
module.exports={instrumentStudio};
