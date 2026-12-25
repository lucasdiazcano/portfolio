/** Coordinates in the original, aligned 560 × 470 witness rasters.
 * This is an exact integer crop, never a geometry measurement or new render. */
export const INSPECT_WIDTH=560;
export const INSPECT_HEIGHT=470;
export const INSPECT_SIZES=[80,144] as const;
export type InspectSize=typeof INSPECT_SIZES[number];
export type InspectPoint={x:number;y:number};
export type InspectCrop={x:number;y:number;size:InspectSize};
export const INSPECT_PRESETS=[
  {id:'lens',x:365,y:165},
  {id:'grip',x:500,y:292},
  {id:'housing',x:220,y:29},
] as const;

export function inspectCrop(point:InspectPoint,size:InspectSize):InspectCrop{
  if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||!INSPECT_SIZES.includes(size))throw new RangeError('Valid witness point and crop size required');
  const clip=(value:number,limit:number)=>Math.max(0,Math.min(limit-size,Math.round(value-size/2)));
  return {x:clip(point.x,INSPECT_WIDTH),y:clip(point.y,INSPECT_HEIGHT),size};
}
export function inspectPercent(rect:InspectCrop){
  return {
    width:100*INSPECT_WIDTH/rect.size,height:100*INSPECT_HEIGHT/rect.size,
    left:-100*rect.x/rect.size,top:-100*rect.y/rect.size,
  };
}
/** Exact local maximum RGB channel delta, inclusive threshold, on opaque aligned pixels. */
export function inspectDelta(a:Uint8ClampedArray,b:Uint8ClampedArray,rect:InspectCrop,threshold=24){
  if(a.length!==INSPECT_WIDTH*INSPECT_HEIGHT*4||b.length!==a.length)throw new RangeError('Aligned witness dimensions required');
  if(!Number.isInteger(rect.x)||!Number.isInteger(rect.y)||!INSPECT_SIZES.includes(rect.size)||rect.x<0||rect.y<0||rect.x+rect.size>INSPECT_WIDTH||rect.y+rect.size>INSPECT_HEIGHT||!Number.isInteger(threshold)||threshold<0||threshold>255)throw new RangeError('Valid local crop required');
  let count=0;
  for(let y=rect.y;y<rect.y+rect.size;y++)for(let x=rect.x;x<rect.x+rect.size;x++){
    const i=4*(y*INSPECT_WIDTH+x);
    if(a[i+3]!==255||b[i+3]!==255)throw new RangeError('Opaque witness pixels required');
    if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>=threshold)count++;
  }
  return {count,total:rect.size**2};
}
