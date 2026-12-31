import {DEM_GRID,DEM_I16_LE_BASE64} from './mojaveDemData';
// Explicit binary little-endian signed relief, 0.1m actual quantization. No runtime network.
const raw=atob(DEM_I16_LE_BASE64);
const data=new Int16Array(DEM_GRID.width*DEM_GRID.height);
for(let i=0;i<data.length;i++){const n=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);data[i]=n>32767?n-65536:n;}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export function actualDemHeight(x:number,d:number){
 const u=clamp((x-DEM_GRID.minX)/(DEM_GRID.maxX-DEM_GRID.minX),0,1)*(DEM_GRID.width-1),v=clamp((d-DEM_GRID.minD)/(DEM_GRID.maxD-DEM_GRID.minD),0,1)*(DEM_GRID.height-1);
 const i=Math.min(DEM_GRID.width-2,Math.floor(u)),j=Math.min(DEM_GRID.height-2,Math.floor(v)),a=u-i,b=v-j,k=j*DEM_GRID.width+i;
 const h=(data[k]*(1-a)+data[k+1]*a)*(1-b)+(data[k+DEM_GRID.width]*(1-a)+data[k+DEM_GRID.width+1]*a)*b;
 return h*.1*DEM_GRID.scale;
}
export function demQuantizedBytes(){return Uint8Array.from(raw,c=>c.charCodeAt(0));}
