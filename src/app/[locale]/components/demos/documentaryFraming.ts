/** Integer-pixel extraction from the published documentary's 960×540 reference stills. */
export const STILL = {width:960,height:540} as const;
export const RATIOS = {'9:16':[9,16],'4:5':[4,5],'1:1':[1,1],'16:9':[16,9]} as const;
export type Ratio=keyof typeof RATIOS;
export type Crop={x:number;y:number;width:number;height:number};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function frameCrop(ratio:Ratio,centerX:number,centerY:number):Crop{
 if(!Object.hasOwn(RATIOS,ratio)||!Number.isFinite(centerX)||!Number.isFinite(centerY))throw Error('Invalid framing');
 const [rx,ry]=RATIOS[ratio];
 const scale=Math.floor(Math.min(STILL.width/rx,STILL.height/ry));
 const width=rx*scale,height=ry*scale;
 return {x:clamp(Math.round(centerX-width/2),0,STILL.width-width),y:clamp(Math.round(centerY-height/2),0,STILL.height-height),width,height};
}
export function areaKept(crop:Crop){return crop.width*crop.height/(STILL.width*STILL.height)*100;}
