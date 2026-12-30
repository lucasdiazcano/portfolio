import {MIRAGE,mirageRaster,mirageProfile,traceMirage,inferiorImages} from './thermalMirage';
type Rect={x:number;y:number;w:number;h:number};
const C={ink:'#eaf5ff',muted:'#a9c5d1',gold:'#f1d19c',cyan:'#84e4ef',bg:'#091c2b'};
export function mirageFilmDelta(beat:number,u:number,variation:number){const max=40+10*variation;return beat===0?0:beat===1?max*u:beat===4?max*(1-u):max}
type Raster={canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;img:ImageData;delta:number};
const cache=new WeakMap<CanvasRenderingContext2D,{uniform?:Raster;warm?:Raster}>();
function raster(g:CanvasRenderingContext2D,delta:number){let buffers=cache.get(g);if(!buffers){buffers={};cache.set(g,buffers)}const key=delta===0?'uniform':'warm';let item=buffers[key];if(!item){const canvas=document.createElement('canvas');canvas.width=MIRAGE.width;canvas.height=MIRAGE.height;const ctx=canvas.getContext('2d')!;item={canvas,ctx,img:ctx.createImageData(canvas.width,canvas.height),delta:NaN};buffers[key]=item}if(item.delta!==delta){mirageRaster(delta,400,item.img.data);item.ctx.putImageData(item.img,0,0);item.delta=delta}return item.canvas}
function text(g:CanvasRenderingContext2D,s:string,x:number,y:number,n=13,color=C.ink,weight=550){g.fillStyle=color;g.font=weight+' '+n+'px system-ui,sans-serif';g.textAlign='left';g.textBaseline='top';g.fillText(s,x,y)}
function box(g:CanvasRenderingContext2D,r:Rect){g.fillStyle=C.bg;g.strokeStyle='#33556c';g.lineWidth=1;g.beginPath();g.roundRect(r.x,r.y,r.w,r.h,10);g.fill();g.stroke()}
function view(g:CanvasRenderingContext2D,r:Rect,delta:number,final:boolean){
 box(g,r);text(g,'CAMERA VIEW / EXACT RAY MAPPING',r.x+14,r.y+10,12,C.cyan,700);
 const w=r.w-24,h=w*MIRAGE.height/MIRAGE.width,x=r.x+12,y=r.y+44;
 if(final&&r.h>320){
  const ww=300,hh=ww*MIRAGE.height/MIRAGE.width,xx=r.x+r.w-ww-12,yy=r.y+34;
  g.drawImage(raster(g,0),xx,yy,ww,hh);g.drawImage(raster(g,delta),xx,yy+hh+7,ww,hh);
  text(g,'Uniform air',r.x+14,yy+38,15,C.muted,650);text(g,'20°C ground',r.x+14,yy+61,13,C.muted);
  text(g,'Hot lower layer',r.x+14,yy+hh+45,15,C.gold,650);text(g,(20+delta).toFixed(0)+'°C ground',r.x+14,yy+hh+68,13,C.gold);
  text(g,'Same camera · landmark · 400 m distance',r.x+14,r.y+r.h-16,11,C.muted);return;
 }
 if(final){const ww=Math.min(w/2-5,(r.h-78)*MIRAGE.width/MIRAGE.height),hh=ww*MIRAGE.height/MIRAGE.width,xx=r.x+(r.w-2*ww-10)/2,yy=r.y+66;
  g.drawImage(raster(g,0),xx,yy,ww,hh);g.drawImage(raster(g,delta),xx+ww+10,yy,ww,hh);
  text(g,'20°C ground',xx,yy-22,12,C.muted);text(g,(20+delta).toFixed(0)+'°C ground',xx+ww+10,yy-22,12,C.gold);
  text(g,'Same camera · same landmark · same 400 m distance',r.x+14,r.y+r.h-25,12,C.muted);return;
 }
 const hh=Math.min(h,r.h-90),ww=hh*MIRAGE.width/MIRAGE.height,xx=x+(w-ww)/2;
 g.drawImage(raster(g,delta),xx,y,ww,hh);
 text(g,'Synthetic landscape · fixed camera at 1.20 m',r.x+14,r.y+r.h-27,12,C.muted);
}
function paths(g:CanvasRenderingContext2D,r:Rect,delta:number,beat:number,u:number){
 box(g,r);text(g,beat===2?'RAY TRACE / VERTICAL SCALE EXAGGERATED':'RAY CROSS-SECTION',r.x+14,r.y+10,12,C.cyan,700);
 text(g,'Ground '+(20+delta).toFixed(1)+'°C  /  air 20°C',r.x+14,r.y+31,16,C.gold,650);
 const p=mirageProfile(delta),D=400,top=r.y+72,bottom=r.y+r.h-75,left=r.x+25,right=r.x+r.w-17;
 const X=(d:number)=>left+(right-left)*d/D,Y=(h:number)=>bottom-(bottom-top)*h/2.3;
 g.fillStyle='#b28a4b44';g.fillRect(left,Y(.1),right-left,Y(0)-Y(.1));g.strokeStyle='#aa8b65';g.beginPath();g.moveTo(left,bottom);g.lineTo(right,bottom);g.stroke();
 // Distinct direct ray to the exact same target and returning branch only when it exists.
 const target=1.8,direct=Math.atan2(target-MIRAGE.eye,D),inv=inferiorImages(target,D,delta)[0];
 const ray=(theta:number,col:string,dashed=false,reveal=1)=>{g.strokeStyle=col;g.lineWidth=2;g.setLineDash(dashed?[4,4]:[]);g.beginPath();let n=0;for(let j=0;j<=200;j++){const d=D*reveal*j/200,q=traceMirage(theta,d,p);if(n++===0)g.moveTo(X(q.x),Y(q.y));else g.lineTo(X(q.x),Y(q.y));if(q.kind==='ground')break}g.stroke();g.setLineDash([])};
 ray(direct,C.cyan);if(inv!==undefined){ray(inv*Math.PI/180,C.gold,false,beat===2?Math.min(1,.08+1.4*u):1);const q=traceMirage(inv*Math.PI/180,D,p);if(q.turnX!==null&&q.turnY!==null&&(beat!==2||q.turnX<=D*Math.min(1,.08+1.4*u))){g.beginPath();g.arc(X(q.turnX),Y(q.turnY),3.5,0,Math.PI*2);g.fillStyle=C.gold;g.fill()}}if(beat===0||beat===2)ray(-.55*Math.PI/180,'#a8b8c4',true);
 for(const [x,y,c] of [[left,Y(MIRAGE.eye),C.cyan],[right,Y(target),C.gold]] as const){g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fillStyle=c;g.fill()}
 text(g,'Eye',left,top+3,11,C.muted);text(g,'Target',right-38,top+3,11,C.muted);
 text(g,'0 m',left,bottom+5,10,C.muted);text(g,'400 m',right-36,bottom+5,10,C.muted);
 text(g,beat===2?'Path reveal · not light travel time':'Vertical scale exaggerated · 10 cm layer',r.x+14,r.y+r.h-49,11,C.muted);
 text(g,inv!==undefined?'Returning view '+inv.toFixed(3)+'°':'No inverted target image',r.x+14,r.y+r.h-27,14,C.gold,650);
}
export function paintMirage(g:CanvasRenderingContext2D,a:Rect,b:Rect,beat:number,u:number,variation:number){const delta=mirageFilmDelta(beat,u,variation);view(g,a,delta,beat===5);paths(g,b,delta,beat,u)}
