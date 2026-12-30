/** Camera-relative reflection-line inspection; no source material or mesh modification. */
export type SpatialReflectionControls={bands:4|8|16;axis:number;normal:'smooth'|'facet'};
export const SPATIAL_REFLECTION_DEFAULT:SpatialReflectionControls={bands:8,axis:0,normal:'smooth'};
export function readSpatialReflection(dataset?:DOMStringMap):SpatialReflectionControls|undefined{
 if(dataset?.stage!=='0'||dataset.reflectionEnabled!=='true'||dataset.studioEnabled==='true')return;
 const b=dataset.reflectionBands,a=dataset.reflectionAxis,n=dataset.reflectionNormal;
 if((b!=='4'&&b!=='8'&&b!=='16')||a===undefined||!(/^(?:0|[1-9]\d{0,2})$/).test(a)||(n!=='smooth'&&n!=='facet'))return;
 const axis=Number(a);if(axis>180)return;
 return {bands:Number(b) as 4|8|16,axis,normal:n};
}
export function reflectionAxis(degrees:number):readonly[number,number,number]{const a=degrees*Math.PI/180;return [Math.cos(a),Math.sin(a),0]}
type Vector=readonly[number,number,number];
const unit=(v:Vector):Vector=>{const l=Math.hypot(...v);if(!(l>0))throw new RangeError('zero vector');return [v[0]/l,v[1]/l,v[2]/l]};
export function reflectView(view:Vector,normal:Vector):Vector{
 const v=unit(view),n=unit(normal),d=v[0]*n[0]+v[1]*n[1]+v[2]*n[2];return [2*d*n[0]-v[0],2*d*n[1]-v[1],2*d*n[2]-v[2]];
}
export function reflectionCoordinate(view:Vector,normal:Vector,axis:number){const r=reflectView(view,normal),a=reflectionAxis(axis);return .5*(r[0]*a[0]+r[1]*a[1]+r[2]*a[2]+1)}
const integral=(x:number)=>Math.floor(x)*.5+Math.min(.5,Math.max(0,x-Math.floor(x)));
/** Fraction of bright stripe within a box footprint, exactly integrated for a 1D periodic square wave. */
export function stripeCoverage(phase:number,width:number){if(width===0)return phase-Math.floor(phase)<.5?1:0;return Math.max(0,Math.min(1,(integral(phase+width/2)-integral(phase-width/2))/width));}
