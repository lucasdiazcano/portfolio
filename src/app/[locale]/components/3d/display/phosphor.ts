/** Original CRT display palette; linear-light luminance mapping preserves the
 * relative intensity of the existing physically rendered green terminal.
 * This is a display appearance model, not measured phosphor spectrum. */
export const PHOSPHORS = {
  green: '#91ffb6',
  amber: '#ffc979',
  ice: '#a8d9ff',
  white: '#edf3f5',
} as const;
export type Phosphor = keyof typeof PHOSPHORS;
export type DisplaySettings=Readonly<{phosphor:Phosphor;brightness:number}>;
export const DEFAULT_DISPLAY:DisplaySettings=Object.freeze({phosphor:'green',brightness:1});
export const DISPLAY_KEY='pipboy-display-v1';
export const MIN_BRIGHTNESS=.8, MAX_BRIGHTNESS=1.15;
export const LUMA=[.2126,.7152,.0722] as const;
export const LEGACY_TINT=[.96,1,.98] as const;
export const srgbToLinear=(v:number)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export function hexLinear(hex:string):[number,number,number]{
  return [1,3,5].map(i=>srgbToLinear(parseInt(hex.slice(i,i+2),16)/255)) as [number,number,number];
}
export function luminance(rgb:readonly number[]){return rgb.reduce((y,v,i)=>y+v*LUMA[i],0);}
export function parseDisplay(value:unknown):DisplaySettings{
  if(value===null||typeof value!=='object')return DEFAULT_DISPLAY;
  const v=value as Partial<DisplaySettings>;
  const phosphor=typeof v.phosphor==='string'&&Object.hasOwn(PHOSPHORS,v.phosphor)?v.phosphor:'green';
  const brightness=typeof v.brightness==='number'&&Number.isFinite(v.brightness)?Math.max(MIN_BRIGHTNESS,Math.min(MAX_BRIGHTNESS,Math.round(v.brightness*20)/20)):1;
  return phosphor==='green'&&brightness===1?DEFAULT_DISPLAY:{phosphor,brightness};
}
export function parseStoredDisplay(value:string|null):DisplaySettings{
  try{return parseDisplay(value?JSON.parse(value):null);}catch{return DEFAULT_DISPLAY;}
}
const REFERENCE_Y=luminance(hexLinear(PHOSPHORS.green).map((v,i)=>v*LEGACY_TINT[i]));
/** Amber/ice preserve source linear luminance until the gamut knee; white
 * preserves its deliberately brighter artistic target relative to green. */
export function linearPhosphor(theme:Phosphor):[number,number,number]{
  const target=hexLinear(PHOSPHORS[theme]);
  const scale=theme==='amber'||theme==='ice'?luminance(target):REFERENCE_Y;
  return target.map(v=>v/scale) as [number,number,number];
}
/** CPU oracle of the shader's bounded gamut mapper. Black is exact; uniform
 * peak compression of only highlights preserves hue without abrupt channel clipping. */
export function displayPixel(legacy:readonly number[],settings:DisplaySettings):number[]{
  if(settings.phosphor==='green'&&settings.brightness===1)return [...legacy];
  const gain=settings.brightness;
  const rgb=settings.phosphor==='green'?legacy.map(v=>v*gain):linearPhosphor(settings.phosphor).map(v=>v*luminance(legacy)*gain);
  const peak=Math.max(...rgb,1);return rgb.map(v=>Math.max(0,v/peak));
}
