/** Explicitly loaded only by the new reviewed rack recipe. Bounded 48-image cache. */
import manifest from './generated/lightfieldFocus.json';
import {fetchLightField,prepareLightField,lightFieldRows} from './lightfieldFocus';
import {RACK_FRAMES,rackFocusMm,type RackFrames} from './browserRackVisual';
const asset='/observable/lightfield-focus/';
export async function prepareRackFrames(farMm:number,signal:AbortSignal,onProgress:(done:number,stage:'load'|'compute')=>void):Promise<RackFrames>{
 rackFocusMm(farMm,0);
 const stopped=()=>{if(signal.aborted)throw new DOMException('Aborted','AbortError');};
 stopped();const bank=await fetchLightField(manifest,asset,signal,v=>onProgress(v,'load'));
 const frames:Uint8ClampedArray[]=[];
 for(let i=0;i<RACK_FRAMES;i++){
  stopped();const output=new Uint8ClampedArray(manifest.width*manifest.height*4),samples=prepareLightField(manifest,rackFocusMm(farMm,i));
  for(let y=0;y<manifest.height;y+=48){stopped();lightFieldRows(manifest,bank,samples,output,y,Math.min(y+48,manifest.height));await new Promise<void>(resolve=>setTimeout(resolve,0));}
  stopped();frames.push(output);onProgress((i+1)/RACK_FRAMES,'compute');
 }
 return {farMm,frames,width:manifest.width,height:manifest.height,views:manifest.views};
}
