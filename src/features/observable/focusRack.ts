/** Cycles fixed-FOV perspective aperture, equivalent circular pupil diameter.
 * All object distances and focal/sensor dimensions use millimetres.
 * Geometrical prediction: not physical camera calibration/diffraction.
 */
export function circleOfConfusionPx(width:number,focalMm:number,sensorMm:number,fStop:number,depthMm:number,focusMm:number):number{
  if(![width,focalMm,sensorMm,fStop,depthMm,focusMm].every(v=>Number.isFinite(v)&&v>0))throw new RangeError('Positive finite optical parameters required');
  const detectorFocalPx=width*focalMm/sensorMm;
  const pupilDiameterMm=focalMm/fStop;
  const diameter=detectorFocalPx*pupilDiameterMm*Math.abs(1/depthMm-1/focusMm);
  if(!Number.isFinite(diameter))throw new RangeError('Unrepresentable optical blur');
  return diameter;
}
