/** Reviewed 24 fps sampled-aperture focus rack; no image-space blur or interpolation in time. */
export const RACK_NEAR_MM=341.3;
export const RACK_FRAMES=48;
export type RackFrames={farMm:number;frames:readonly Uint8ClampedArray[];width:number;height:number;views:readonly {dxM:number;dyM:number}[]};
export function rackFarMm(variation:number){if(!Number.isFinite(variation)||variation<0||variation>1)throw new RangeError('Invalid far focus');return 370+30*variation;}
export function rackFocusMm(farMm:number,index:number){if(!Number.isFinite(farMm)||farMm<370||farMm>400||!Number.isInteger(index)||index<0||index>=RACK_FRAMES)throw new RangeError('Invalid focus frame');return RACK_NEAR_MM+(farMm-RACK_NEAR_MM)*index/(RACK_FRAMES-1);}
export function rackFrameIndex(frame:number){
 const i=Math.min(1439,Math.max(0,Math.floor(frame))),beat=Math.floor(i/240),offset=i%240;
 const step=Math.min(RACK_FRAMES-1,Math.max(0,offset-96));
 return beat<2?0:beat===2?step:beat===3?RACK_FRAMES-1:beat===4?RACK_FRAMES-1-step:0;
}
type Rect={x:number;y:number;w:number;h:number};
type Scratch={canvas:HTMLCanvasElement;index:number};
const buffers=new WeakMap<RackFrames,Scratch[]>();
function scratch(cache:RackFrames,slot:number){let slots=buffers.get(cache);if(!slots){slots=[];buffers.set(cache,slots)}let result=slots[slot];if(!result){const canvas=document.createElement('canvas');canvas.width=cache.width;canvas.height=cache.height;result={canvas,index:-1};slots[slot]=result}return result;}
function label(ctx:CanvasRenderingContext2D,s:string,x:number,y:number,size=13,color='#c5d7e7',weight=600){ctx.font=`${weight} ${size}px system-ui,sans-serif`;ctx.fillStyle=color;ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText(s,x,y);}
function panel(ctx:CanvasRenderingContext2D,r:Rect){ctx.fillStyle='#0b1725';ctx.strokeStyle='#304d62';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(r.x,r.y,r.w,r.h,8);ctx.fill();ctx.stroke();}
function draw(ctx:CanvasRenderingContext2D,cache:RackFrames,index:number,dest:Rect,crop?:Rect,slot=0){
 const buf=scratch(cache,slot),c=buf.canvas,sc=c.getContext('2d');if(!sc)throw new Error('Rack scratch unavailable');
 // Every source image is a computed full-resolution optical integration. No interpolation between focus steps.
 if(buf.index!==index){const im=sc.createImageData(cache.width,cache.height);im.data.set(cache.frames[index]);sc.putImageData(im,0,0);buf.index=index;}
 const a=crop??{x:0,y:0,w:cache.width,h:cache.height},scale=Math.min(dest.w/a.w,dest.h/a.h),w=a.w*scale,h=a.h*scale;
 ctx.drawImage(c,a.x,a.y,a.w,a.h,dest.x+(dest.w-w)/2,dest.y+(dest.h-h)/2,w,h);
}
export function paintRackFilm(ctx:CanvasRenderingContext2D,a:Rect,b:Rect,cache:RackFrames,frame:number){
 const beat=Math.floor(Math.min(1439,Math.max(0,frame))/240),index=rackFrameIndex(frame),mm=rackFocusMm(cache.farMm,index),compare=beat===5;
 if(compare){const portrait=a.x===b.x;const gap=12;const w=portrait?a.w:(b.x+b.w-a.x-gap)/2,h=portrait?(b.y+b.h-a.y-gap)/2:a.h;const near={x:a.x,y:a.y,w,h},far={x:portrait?a.x:a.x+w+gap,y:portrait?a.y+h+gap:a.y,w,h};for(const [slot,r,j] of [[0,near,0],[1,far,RACK_FRAMES-1]] as const){panel(ctx,r);label(ctx,slot?'SAME CAPTURE · FAR':'SAME CAPTURE · NEAR',r.x+12,r.y+9,12,'#78dce5');label(ctx,(slot?cache.farMm:RACK_NEAR_MM).toFixed(1)+' mm',r.x+12,r.y+27,18,'#e8c48b',700);draw(ctx,cache,j,{x:r.x+10,y:r.y+53,w:r.w-20,h:r.h-63},undefined,slot);}return;}
 panel(ctx,a);panel(ctx,b);label(ctx,'32-VIEW SAMPLED PUPIL',a.x+12,a.y+9,12,'#78dce5');
 label(ctx,`FOCUS  ${mm.toFixed(1)} mm`,a.x+12,a.y+27,18,'#e8c48b',700);
 draw(ctx,cache,index,{x:a.x+10,y:a.y+53,w:a.w-20,h:a.h-63});
 if(beat===1){
  label(ctx,'ACTUAL PUPIL SAMPLE POSITIONS',b.x+12,b.y+9,12,'#78dce5');const radius=64,cx=b.x+b.w*.29,cy=b.y+111,diameter=72/2.8;
  ctx.strokeStyle='#7397ad';ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,radius,0,2*Math.PI);ctx.stroke();
  for(const v of cache.views){ctx.fillStyle='#e8c48b';ctx.beginPath();ctx.arc(cx+v.dxM*2000/diameter*radius,cy-v.dyM*2000/diameter*radius,2.8,0,2*Math.PI);ctx.fill();}
  const tx=b.x+b.w*.54;label(ctx,'72 mm',tx,b.y+72,20,'#e7f3fd');label(ctx,'f/2.8',tx,b.y+103,20,'#e7f3fd');label(ctx,'Ø 25.7 mm',tx,b.y+135,16,'#e8c48b');
  label(ctx,'32 distinct pinhole viewpoints',b.x+12,b.y+195,14);label(ctx,'Same geometry and fixed exposure',b.x+12,b.y+219,13);label(ctx,'Align, decode to linear light, sum',b.x+12,b.y+243,13,'#78dce5');return;
 }
 const portrait=b.w>400;
 label(ctx,'DETAIL FROM THE SAME IMAGE',b.x+12,b.y+9,12,'#78dce5');
 const lens={x:58,y:101,w:136,h:120},dial={x:73,y:13,w:88,h:40};
 // Fixed crops of the foreground lens and rear dial, never independently sharpened or contrast-adjusted.
 const inner=b.w-24,gap=8,boxW=(inner-gap)/2,top=b.y+37,boxH=portrait?94:110;
 ctx.fillStyle='#152638';ctx.fillRect(b.x+12,top,boxW,boxH);ctx.fillRect(b.x+12+boxW+gap,top,boxW,boxH);
 draw(ctx,cache,index,{x:b.x+12,y:top,w:boxW,h:boxH},lens);draw(ctx,cache,index,{x:b.x+12+boxW+gap,y:top,w:boxW,h:boxH},dial);
 label(ctx,'Lens crop',b.x+12,top+boxH+5,12);label(ctx,'Dial crop',b.x+12+boxW+gap,top+boxH+5,12);
 let y=top+boxH+34;label(ctx,'72 mm · f/2.8 · pupil Ø 25.7 mm',b.x+12,y,14,'#e7f3fd');y+=26;
 const x=b.x+13,w=b.w-26,axisY=y+17,p=(mm-RACK_NEAR_MM)/(cache.farMm-RACK_NEAR_MM);
 ctx.fillStyle='#45627b';ctx.fillRect(x,axisY,w,3);ctx.fillStyle='#e8c48b';ctx.beginPath();ctx.arc(x+p*w,axisY+1.5,5,0,Math.PI*2);ctx.fill();
 label(ctx,RACK_NEAR_MM.toFixed(1),x,axisY+9,12);ctx.textAlign='right';ctx.fillStyle='#c5d7e7';ctx.font='600 12px system-ui,sans-serif';ctx.fillText(cache.farMm.toFixed(1)+' mm',x+w,axisY+9);
 label(ctx,beat===2?'2 s forward rack':beat===4?'2 s reverse rack':beat===1?'Fixed view positions':'Fixed camera and exposure',x,axisY+32,13,'#78dce5');
}
