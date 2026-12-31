'use client';
import {useSyncExternalStore} from 'react';
import {DEFAULT_DISPLAY,DISPLAY_KEY,parseDisplay,parseStoredDisplay,type DisplaySettings} from './phosphor';
let snapshot:DisplaySettings=DEFAULT_DISPLAY, loaded=false;
const subscribers=new Set<()=>void>();
function getSnapshot(){
 if(!loaded&&typeof window!=='undefined'){
   loaded=true;try{snapshot=parseStoredDisplay(window.localStorage.getItem(DISPLAY_KEY));}catch{snapshot=DEFAULT_DISPLAY;}
 }
 return snapshot;
}
function emit(){for(const f of subscribers)f();}
function onStorage(e:StorageEvent){
 if(e.key!==DISPLAY_KEY&&e.key!==null)return;
 snapshot=parseStoredDisplay(e.newValue);emit();
}
function subscribe(f:()=>void){
 if(!subscribers.size&&typeof window!=='undefined'){
   // If this route was unmounted when another tab changed the preference,
   // refresh once upon subscription while retaining a stable snapshot object.
   try{
     const stored=parseStoredDisplay(window.localStorage.getItem(DISPLAY_KEY));
     if(stored.phosphor!==snapshot.phosphor||stored.brightness!==snapshot.brightness)snapshot=stored;
   }catch{/* preserve in-memory preference in restricted storage */}
   window.addEventListener('storage',onStorage);
 }
 subscribers.add(f);return()=>{subscribers.delete(f);if(!subscribers.size&&typeof window!=='undefined')window.removeEventListener('storage',onStorage);};
}
export function setDisplaySettings(next:DisplaySettings){
 const value=parseDisplay(next);loaded=true;snapshot=value;
 try{window.localStorage.setItem(DISPLAY_KEY,JSON.stringify(value));}catch{/* display remains functional in restricted storage */}
 emit();
}
export function useDisplaySettings(){
 const settings=useSyncExternalStore(subscribe,getSnapshot,()=>DEFAULT_DISPLAY);
 return [settings,setDisplaySettings] as const;
}
