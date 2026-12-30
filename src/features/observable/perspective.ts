// Pinhole camera projection. World depth is relative to the subject reference
// plane, positive toward the camera. Focal length and sensor width share units.
export const FOCALS=[24,50,85] as const;
export type Focal=typeof FOCALS[number];
export const MARKERS=['Near','Plane','Rear'] as const;
export type Marker=typeof MARKERS[number];
export type ProjectionMarker={center:number[];width:number};
export type PerspectiveState={distanceM:number;mark:Record<Marker,ProjectionMarker>;subjectBoundsPx:number[][]};
export type PerspectiveManifest={asset_sha256:string;mesh_count:number;bounds_m:number[][];sensor_mm:number;ref_plane_width_m:number;marker_diameter_m:number;marker_depth_m:Record<Marker,number>;width:number;height:number;samples:number;states:Record<Focal,PerspectiveState>};
export function horizontalFov(focalMm:number,sensorMm:number){
 if(!(focalMm>0&&sensorMm>0))throw new RangeError('Invalid camera');
 return 2*Math.atan(sensorMm/(2*focalMm))*180/Math.PI;
}
export function cameraDistance(focalMm:number,sensorMm:number,referenceWidthM:number){
 if(!(focalMm>0&&sensorMm>0&&referenceWidthM>0))throw new RangeError('Invalid reference plane');
 return referenceWidthM*focalMm/sensorMm;
}
export function projectedWidth(focalMm:number,sensorMm:number,widthPx:number,diameterM:number,distanceM:number,depthM:number){
 if(!(focalMm>0&&sensorMm>0&&widthPx>0&&diameterM>0&&distanceM>depthM))throw new RangeError('Invalid projection');
 return focalMm/sensorMm*widthPx*diameterM/(distanceM-depthM);
}
export function projectionRatio(distanceM:number,depthM:number){
 if(!(distanceM>0&&distanceM>depthM))throw new RangeError('Invalid projection ratio');
 return distanceM/(distanceM-depthM);
}
export function subjectExtent(state:PerspectiveState){return [state.subjectBoundsPx[0][1]-state.subjectBoundsPx[0][0],state.subjectBoundsPx[1][1]-state.subjectBoundsPx[1][0]] as const}
