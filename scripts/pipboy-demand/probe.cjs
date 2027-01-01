/* eslint-disable @typescript-eslint/no-require-imports -- actual WebGL submission and input witness, no timer-query or readback */
async function instrument(page){await page.addInitScript(()=>{
 const S=window.__demandProbe={calls:0,scene:0,quad:0,outputs:0,groups:{},mark:null};const W=WebGL2RenderingContext.prototype,fb=new WeakMap(),vp=new WeakMap(),program=new WeakMap(),active=new WeakMap();
 const bind=W.bindFramebuffer;W.bindFramebuffer=function(target,value){if(target===this.FRAMEBUFFER||target===this.DRAW_FRAMEBUFFER)fb.set(this,value);return bind.apply(this,arguments);};
 const view=W.viewport;W.viewport=function(x,y,w,h){vp.set(this,w+'x'+h);return view.apply(this,arguments);};
 const loc=W.getUniformLocation;W.getUniformLocation=function(p,n){if(n==='uEye'||n==='uHorizon')program.set(p,'scene');if(n==='uScenicColor'||n==='uScenicDepth')program.set(p,'quad');return loc.apply(this,arguments);};
 const use=W.useProgram;W.useProgram=function(p){active.set(this,p);return use.apply(this,arguments);};
 const expected=m=>{if(!m?.expect)return true;const d=document.querySelector('canvas')?.dataset,e=m.expect;if(e.key)return d?.[e.key]===e.value;if(e.paintAfter!==undefined)return +(d?.mojavePaints||0)>e.paintAfter;if(e.selector)return !!document.querySelector(e.selector);return false;};
 for(const type of ['click','keydown','pointermove','wheel','change'])document.addEventListener(type,()=>{const m=S.mark;if(m&&m.event===type&&m.eventAt===null)m.eventAt=performance.now();},true);
 const stamp=()=>{const m=S.mark;if(m?.eventAt!==null&&m?.eventAt!==undefined&&expected(m)&&m.stateAt===null)m.stateAt=performance.now();};
 // Actual dataset/ARIA changes register a conservative state-ready timestamp.
 new MutationObserver(stamp).observe(document,{subtree:true,attributes:true,attributeFilter:['data-terminal-tab','data-terminal-index','data-terminal-detail','data-view-mode','data-phosphor','data-phosphor-brightness','data-mojave-paints','aria-pressed']});
 for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=W[n];W[n]=function(...a){S.calls++;const group=vp.get(this)||this.drawingBufferWidth+'x'+this.drawingBufferHeight;S.groups[group]=(S.groups[group]||0)+1;const kind=program.get(active.get(this));if(kind==='scene')S.scene++;if(kind==='quad')S.quad++;if(!fb.get(this)){S.outputs++;const m=S.mark;if(m?.eventAt!==null&&m?.eventAt!==undefined){const t=performance.now();if(m.firstOutput===null)m.firstOutput=t;if(expected(m)){if(m.stateAt===null)m.stateAt=t;if(m.outputAfterState===null)m.outputAfterState=t;}}}return f.apply(this,a);};}
 window.__demandSnapshot=()=>({calls:S.calls,scene:S.scene,quad:S.quad,outputs:S.outputs,groups:{...S.groups}});
 window.__demandArm=(event,expect)=>{S.mark={event,expect,eventAt:null,stateAt:null,firstOutput:null,outputAfterState:null};};
 window.__demandMeasure=()=>{const m=S.mark;if(!m||m.eventAt===null||m.firstOutput===null||m.stateAt===null)return null;return {...m,latency:Math.max(m.stateAt,m.outputAfterState??m.firstOutput)-m.eventAt,outputWasAfterState:m.outputAfterState!==null};};
});}
async function frames(p,n=6){await p.evaluate(n=>new Promise(r=>{let i=0;function f(){if(++i>=n)r();else requestAnimationFrame(f)}requestAnimationFrame(f)}),n);}
async function snap(p){return p.evaluate(()=>window.__demandSnapshot());}
async function measured(p,event,expect,action){await p.evaluate(([e,x])=>window.__demandArm(e,x),[event,expect]);await action();await p.waitForFunction(()=>window.__demandMeasure()!==null,{},{timeout:30000});await frames(p,3);return p.evaluate(()=>window.__demandMeasure());}
module.exports={instrument,frames,snap,measured};
