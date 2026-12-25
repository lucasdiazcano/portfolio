/** Display-referred 8-bit RGB waveform, not radiometric luminance or legal-range IRE. */
export const BINS=128;
export const LEVELS=256;
export type ScopeChannel=0|1|2|3; // luma-like display code, R, G, B
export type FilmScopes={width:number;height:number;bins:number;counts:Uint32Array;total:number;low:number;high:number;mean:number};
export function displayCode(r:number,g:number,b:number){return Math.round(.2126*r+.7152*g+.0722*b)}
export function filmScopes(rgba:Uint8ClampedArray|Uint8Array,width:number,height:number,bins=BINS):FilmScopes{
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>4_194_304||!Number.isInteger(bins)||bins<1||bins>256||bins>width||rgba.length!==width*height*4)throw Error('Invalid scope dimensions');
 const stride=bins*LEVELS,counts=new Uint32Array(stride*4),xb=new Uint16Array(width);
 for(let x=0;x<width;x++)xb[x]=Math.floor(x*bins/width)*LEVELS;
 let low=0,high=0,sum=0;
 for(let i=0;i<rgba.length;){
  for(let x=0;x<width;x++,i+=4){
   const r=rgba[i],g=rgba[i+1],b=rgba[i+2],y=displayCode(r,g,b),j=xb[x];
   counts[j+y]++;counts[stride+j+r]++;counts[stride*2+j+g]++;counts[stride*3+j+b]++;
   low+=Number(y<=16);high+=Number(y>=239);sum+=y;
  }
 }
 return {width,height,bins,counts,total:width*height,low,high,mean:sum/(width*height)};
}
export function columnStats(data:FilmScopes,column:number,channel:ScopeChannel){
 if(!Number.isInteger(column)||column<0||column>=data.bins||channel<0||channel>3)throw Error('Invalid scope column');
 const start=(channel*data.bins+column)*LEVELS;let count=0;
 for(let i=0;i<LEVELS;i++)count+=data.counts[start+i];
 const out:number[]=[];let n=0;
 for(let i=0;i<LEVELS;i++){
  n+=data.counts[start+i];
  while(out.length<3&&n>=Math.ceil(count*[.1,.5,.9][out.length]))out.push(i);
 }
 return out as [number,number,number];
}
/** Same fixed occupancy transfer for all frames, normalized by samples in each x bin. */
export function scopeRaster(data:FilmScopes,channel:ScopeChannel){
 const {width,height,bins,counts}=data,out=new Uint8ClampedArray(bins*LEVELS*4);
 const tint=[[166,230,249],[255,126,138],[126,235,170],[130,180,255]][channel];
 for(let x=0;x<bins;x++){
  const population=(Math.ceil((x+1)*width/bins)-Math.ceil(x*width/bins))*height;
  for(let y=0;y<LEVELS;y++){
   const n=counts[(channel*bins+x)*LEVELS+y],a=Math.min(1,Math.log1p(1023*n/population)/Math.log(1024));
   const i=((255-y)*bins+x)*4;
   out[i]=Math.round(6+(tint[0]-6)*a);out[i+1]=Math.round(14+(tint[1]-14)*a);out[i+2]=Math.round(23+(tint[2]-23)*a);out[i+3]=255;
  }
 }
 return out;
}
