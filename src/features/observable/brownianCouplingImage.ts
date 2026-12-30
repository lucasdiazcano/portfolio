import type {Point} from './brownianTrap';
export const COUPLING_IMAGE={width:360,height:200,ppu:60,tile:256};
const {width:W,height:H,ppu:P,tile:T}=COUPLING_IMAGE;
export function opticalFallback(){
 const a=new Uint8ClampedArray(T*T);const sigma=Math.sqrt(.5**2/5+(.514*.53/.65/2.355)**2)*P;
 for(let y=0;y<T;y++)for(let x=0;x<T;x++)a[y*T+x]=Math.round(250*Math.exp(-.5*((x+.5-T/2)**2+(y+.5-T/2)**2)/sigma**2));return a;
}
export function atlasAlpha(image:HTMLImageElement){
 if(image.naturalWidth!==1792||image.naturalHeight!==T)throw new Error('Invalid focus atlas');
 const tile=document.createElement('canvas');tile.width=T;tile.height=T;const g=tile.getContext('2d')!;g.drawImage(image,0,0,T,T,0,0,T,T);const d=g.getImageData(0,0,T,T).data;return Uint8ClampedArray.from({length:T*T},(_,i)=>d[4*i+3]);
}
const linearToSrgb=(x:number)=>Math.round(255*(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055));
const LUT=Array.from({length:1025},(_,i)=>{const v=i/1024;return [linearToSrgb(.003+.31*v),linearToSrgb(.007+.85*v),linearToSrgb(.013+.88*v)]});
export const pixelPos=(p:Point,side:-1|1,d:number):Point=>[W/2+(side*d/2+p[0])*P,H/2-p[1]*P];
/** Two projected spots add in linear alpha intensity before a single fixed
 * display map. Bilinear atlas samples, no peak-normalization or alpha-over. */
export function renderCoupledBeads(sprite:Uint8ClampedArray,pair:readonly [Point,Point],d:number,target:ImageData){
 const [x1,y1]=pixelPos(pair[0],-1,d),[x2,y2]=pixelPos(pair[1],1,d),pixels=target.data;
 const sample=(x:number,y:number)=>{const i=Math.floor(x),j=Math.floor(y);if(i<0||j<0||i>=T-1||j>=T-1)return 0;const a=x-i,b=y-j,k=j*T+i;return (sprite[k]*(1-a)+sprite[k+1]*a)*(1-b)+(sprite[k+T]*(1-a)+sprite[k+T+1]*a)*b};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=sample(x-x1+T/2,y-y1+T/2)+sample(x-x2+T/2,y-y2+T/2),c=LUT[Math.min(1024,Math.round(q*1024/255))],i=(y*W+x)*4;pixels[i]=c[0];pixels[i+1]=c[1];pixels[i+2]=c[2];pixels[i+3]=255;}
}
