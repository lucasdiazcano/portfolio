export const MOTION_FRAMES=96, MOTION_FPS=24, PHYSICAL_RATE=240;
export function frameAtTime(seconds:number){
 if(!Number.isFinite(seconds))throw new RangeError('Invalid media time');
 return Math.max(0,Math.min(MOTION_FRAMES-1,Math.floor(seconds*MOTION_FPS+1e-5)));
}
export function seekTime(frame:number){
 if(!Number.isInteger(frame)||frame<0||frame>=MOTION_FRAMES)throw new RangeError('Invalid caustic frame');
 // Seek inside the frame, not at a potentially rounded decoder boundary.
 return (frame+.5)/MOTION_FPS;
}
export function physicalTime(frame:number){
 if(!Number.isInteger(frame)||frame<0||frame>=MOTION_FRAMES)throw new RangeError('Invalid caustic frame');
 return frame/PHYSICAL_RATE;
}
