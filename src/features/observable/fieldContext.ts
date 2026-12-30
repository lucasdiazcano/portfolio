/** Same context attributes as the existing Three r182 constructor.
 * Request only on the actual renderer canvas: no temporary context or probe GPU allocation. */
export function fieldContextAttributes(width:number):WebGLContextAttributes{
 return {alpha:true,depth:true,stencil:false,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false,
  powerPreference:width<680?'low-power':'high-performance',failIfMajorPerformanceCaveat:false};
}
export function acquireFieldContext(canvas:HTMLCanvasElement,width:number):WebGL2RenderingContext|null{
 try{return canvas.getContext('webgl2',fieldContextAttributes(width));}catch{return null;}
}
/** Release an acquired context if it never became owned by a mounted renderer.
 * The existing renderer disposer owns release after a successful mount. */
export function releaseFieldContext(context:WebGL2RenderingContext){
 try{if(!context.isContextLost())context.getExtension('WEBGL_lose_context')?.loseContext();}catch{/* Browser owns final reclamation. */}
}
