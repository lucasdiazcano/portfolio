/** Pure, bounded inputs for the opt-in shared GLB studio. */
export type SpatialStudioControls={azimuth:number;elevation:number;roughness:number};
export const SPATIAL_STUDIO_DEFAULT:SpatialStudioControls={azimuth:0,elevation:45,roughness:.29};
export const STUDIO_KEY_RADIUS=Math.hypot(2.8,5.4,5);
export const STUDIO_ORIGINAL_KEY=[2.8,5.4,5] as const;
export function readSpatialStudio(dataset?:DOMStringMap):SpatialStudioControls|undefined{
 if(dataset?.stage!=='0'||dataset.studioEnabled!=='true')return;
 const a=dataset.studioAzimuth,e=dataset.studioElevation,r=dataset.studioRoughness;
 if(a===undefined||e===undefined||r===undefined||!/^-?(?:0|[1-9]\d{0,2})$/.test(a)||!/^(?:[1-9]\d?)$/.test(e)||!/^(?:[1-9]\d{0,2})$/.test(r))return;
 const azimuth=Number(a),elevation=Number(e),roughness=Number(r)/100;
 if(azimuth< -180||azimuth>180||elevation<15||elevation>75||roughness<.15||roughness>.85)return;
 return {azimuth,elevation,roughness};
}
export function studioKeyPosition(cameraX:number,cameraZ:number,v:SpatialStudioControls):[number,number,number]{
 const a=Math.atan2(cameraX,cameraZ)+v.azimuth*Math.PI/180,b=v.elevation*Math.PI/180,r=STUDIO_KEY_RADIUS;
 return [r*Math.cos(b)*Math.sin(a),r*Math.sin(b),r*Math.cos(b)*Math.cos(a)];
}
