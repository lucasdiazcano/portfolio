import {THERMAL_PLATE as P,THERMAL_MODES,THERMAL_TIMES,THERMAL_FLUX_REFERENCE,thermalPoint,thermalState,thermalTimeAt,type ThermalState} from './browserThermal';
type Rect={x:number;y:number;w:number;h:number};
type Point=[number,number];
const W=144,H=86;
const C={ink:'#edf7fc',sub:'#b5c9d5',ice:'#91e3ec',gold:'#f2d4a1',edge:'#708ba2',panel:'#0c1925'};
const stops=[[8,[12,28,67]],[17,[29,97,151]],[25,[64,167,176]],[30,[139,190,175]],[37,[209,187,116]],[45,[240,137,73]],[52,[255,228,170]]] as const;
// Fixed illustrative temperature-to-display-code mapping, not blackbody radiance.
function palette(t:number):[number,number,number]{
 const v=Math.max(8,Math.min(52,t));let i=0;while(i<stops.length-2&&v>stops[i+1][0])i++;
 const [a,c]=stops[i],[b,d]=stops[i+1],u=(v-a)/(b-a);
 return [Math.round(c[0]+u*(d[0]-c[0])),Math.round(c[1]+u*(d[1]-c[1])),Math.round(c[2]+u*(d[2]-c[2]))];
}
const LUT=Array.from({length:1025},(_,i)=>palette(8+44*i/1024));
const basis=THERMAL_MODES.map(({m,n})=>Float32Array.from({length:W*H},(_,i)=>Math.cos(m*Math.PI*((i%W)+.5)/W)*Math.cos(n*Math.PI*(Math.floor(i/W)+.5)/H)));
type Texture={canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;image:ImageData};
const textures=new WeakMap<CanvasRenderingContext2D,Texture>();
function texture(g:CanvasRenderingContext2D,state:ThermalState){
 let tex=textures.get(g);
 if(!tex){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d')!;tex={canvas,ctx,image:ctx.createImageData(W,H)};textures.set(g,tex);}
 const a=state.modes[0].amplitude,b=state.modes[1].amplitude,c=state.modes[2].amplitude,data=tex.image.data;
 for(let i=0;i<W*H;i++){const t=30+a*basis[0][i]+b*basis[1][i]+c*basis[2][i],rgb=LUT[Math.max(0,Math.min(1024,Math.round((t-8)*1024/44)))],k=4*i;data[k]=rgb[0];data[k+1]=rgb[1];data[k+2]=rgb[2];data[k+3]=255;}
 tex.ctx.putImageData(tex.image,0,0);return tex.canvas;
}
function txt(g:CanvasRenderingContext2D,v:string,x:number,y:number,size=13,color=C.ink,weight=500,align:CanvasTextAlign='left'){g.fillStyle=color;g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='top';g.fillText(v,x,y);}
function poly(g:CanvasRenderingContext2D,p:Point[],fill:string|CanvasGradient,stroke?:string){g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke()}}
function line(g:CanvasRenderingContext2D,a:Point,b:Point,c:string,w=1){g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
function box(g:CanvasRenderingContext2D,r:Rect){g.fillStyle=C.panel;g.strokeStyle='#3b5368';g.lineWidth=1;g.beginPath();g.roundRect(r.x,r.y,r.w,r.h,10);g.fill();g.stroke();}
function arrow(g:CanvasRenderingContext2D,p:Point,q:Point,alpha:number){
 const len=Math.hypot(q[0]-p[0],q[1]-p[1]);if(len<2)return;
 const ux=(q[0]-p[0])/len,uy=(q[1]-p[1])/len,head=Math.min(5,len*.35);
 g.globalAlpha=alpha;line(g,p,q,'#081820',3.8);line(g,p,q,'#f8f5df',1.6);
 poly(g,[q,[q[0]-head*ux+head*.6*uy,q[1]-head*uy-head*.6*ux],[q[0]-head*ux-head*.6*uy,q[1]-head*uy+head*.6*ux]],'#fff6d9');g.globalAlpha=1;
}
function label(g:CanvasRenderingContext2D,v:string,p:Point,color=C.ink){
 g.font='650 12px system-ui,sans-serif';const w=g.measureText(v).width+14;g.fillStyle='#081821ed';g.beginPath();g.roundRect(p[0]-w/2,p[1]-10,w,23,5);g.fill();txt(g,v,p[0],p[1]-6,12,color,650,'center');
}
function slab(g:CanvasRenderingContext2D,r:Rect,state:ThermalState,beat:number,u:number){
 box(g,r);
 const portrait=r.w<550;
 const top=r.y+42,availableH=r.h-145,width=Math.min(r.w*.87,availableH*2.5),height=Math.min(availableH-20,width*.40);
 const vx:Point=[width*.90,height*.18],vy:Point=[-height*.46,height*.83];
 const origin:Point=[r.x+(r.w-vx[0]+vy[0])/2-vy[0],top+6];
 const to=(x:number,y:number):Point=>[origin[0]+vx[0]*x/P.length+vy[0]*y/P.width,origin[1]+vx[1]*x/P.length+vy[1]*y/P.width];
 const corners=[to(0,0),to(P.length,0),to(P.length,P.width),to(0,P.width)];
 const thick=13,lower=corners.map(([x,y])=>[x,y+thick] as Point);
 const shadow=g.createRadialGradient(r.x+r.w*.52,top+height*.75,12,r.x+r.w*.52,top+height*.75,width*.65);shadow.addColorStop(0,'#000c');shadow.addColorStop(1,'#030c1600');
 g.fillStyle=shadow;g.fillRect(r.x+4,top-10,r.w-8,height+54);
 const side=g.createLinearGradient(0,origin[1],0,lower[2][1]);side.addColorStop(0,'#738697');side.addColorStop(.52,'#425b6c');side.addColorStop(1,'#142330');
 poly(g,[corners[1],corners[2],lower[2],lower[1]],'#283d4e','#57758b');
 poly(g,[corners[2],corners[3],lower[3],lower[2]],side,'#6d8797');
 g.save();g.translate(...origin);g.transform(vx[0]/W,vx[1]/W,vy[0]/H,vy[1]/H,0,0);g.imageSmoothingEnabled=true;g.drawImage(texture(g,state),0,0);g.restore();
 g.beginPath();corners.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.strokeStyle=beat===2?'#f1d39e':'#a9c4cb';g.lineWidth=beat===2?2:1;g.stroke();
 // The only arrow motion is the continuously evaluated local conductive flux.
 // Projection is applied after physical vector scaling; lengths are not normalized.
 if(beat>=3){
  const nx=30,ny=18,values=Array.from({length:(nx+1)*(ny+1)},(_,i)=>thermalPoint(state,((i%(nx+1))/nx)*P.length,(Math.floor(i/(nx+1))/ny)*P.width).temperature);
  for(const level of [20,30,40]){
   g.beginPath();
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const pts:Point[]=[[(i/nx)*P.length,(j/ny)*P.width],[((i+1)/nx)*P.length,(j/ny)*P.width],[((i+1)/nx)*P.length,((j+1)/ny)*P.width],[(i/nx)*P.length,((j+1)/ny)*P.width]];
    const ids=[j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i],cross:Point[]=[];
    for(let k=0;k<4;k++){const l=(k+1)%4,a=values[ids[k]],b=values[ids[l]];if((a<level)===(b<level))continue;const u=(level-a)/(b-a);cross.push(to(pts[k][0]+u*(pts[l][0]-pts[k][0]),pts[k][1]+u*(pts[l][1]-pts[k][1])))}
    for(let k=0;k+1<cross.length;k+=2){g.moveTo(...cross[k]);g.lineTo(...cross[k+1]);}
   }
   g.strokeStyle=level===30?'#fafff2b0':'#0b243cb0';g.lineWidth=1.1;g.stroke();
  }
 }
 const alpha=beat===0?.15+.60*u:beat===1?1:beat===2?.54:beat===3?.86:.72;
 for(let j=0;j<4;j++)for(let i=0;i<6;i++){
  const x=(i+.5)*P.length/6,y=(j+.5)*P.width/4,{flux:q}=thermalPoint(state,x,y);
  const f=.030/THERMAL_FLUX_REFERENCE,p=to(x,y),end=to(x+q[0]*f,y+q[1]*f);
  arrow(g,p,end,alpha);
 }
 if(beat===0){
  const hot=thermalPoint(state,0,0).temperature,center=thermalPoint(state,P.length/2,P.width/2).temperature;
  line(g,to(0,0),to(.024,.018),'#fff0d0',1);label(g,'Corner '+hot.toFixed(1)+'°C',to(.044,.025),C.gold);label(g,'Center '+center.toFixed(1)+'°C',to(P.length*.50,P.width*.54),C.ink);
 }
 if(beat===2){label(g,'q · n = 0',to(P.length*.53,P.width),C.gold)}
 const bottom=r.y+r.h-71,legendX=r.x+16,legendW=r.w-32,legendH=10;
 txt(g,'FALSE-COLOR TEMPERATURE · 20 × 12 cm',r.x+14,r.y+10,portrait?11:12,C.ice,700);
 txt(g,'Heat flux q · 16 kW/m² → 3 cm',legendX,bottom-17,12,C.sub,550);
 const grad=g.createLinearGradient(legendX,0,legendX+legendW,0);for(const [t,rgb] of stops)grad.addColorStop((t-8)/44,'rgb('+rgb.join(',')+')');
 g.fillStyle=grad;g.fillRect(legendX,bottom,legendW,legendH);
 for(const t of [8,19,30,41,52]){const x=legendX+(t-8)/44*legendW;line(g,[x,bottom+legendH],[x,bottom+legendH+5],'#b0c7d4');txt(g,t+'°C',x,bottom+legendH+7,11,C.sub,600,t===8?'left':t===52?'right':'center')}
 txt(g,beat>=3?'Isotherms: 20, 30, 40°C · insulated edges':'Insulated edge · no heat crosses boundary',legendX,r.y+r.h-19,11,C.sub,500);
}
let contrastCache:{variation:number;values:number[];modes:number[][]}|null=null;
function contrast(g:CanvasRenderingContext2D,r:Rect,state:ThermalState,variation:number,beat:number){
 box(g,r);const large=r.w>400;
 txt(g,'THERMAL DIFFUSION / EXACT MODES',r.x+14,r.y+10,11,C.ice,700);
 txt(g,state.time.toFixed(1)+' s',r.x+14,r.y+29,large?28:24,C.ink,650);
 txt(g,'physical time · variable time compression',r.x+14,r.y+61,11,C.sub);
 const plot={x:r.x+42,y:r.y+94,w:r.w-60,h:r.h*.27};
 const modal=beat===3,limit=modal?200:THERMAL_TIMES[6],max=modal?12:10;
 const X=(t:number)=>plot.x+plot.w*t/limit,Y=(v:number)=>plot.y+plot.h*(1-v/max);
 for(const v of [0,max/2,max]){line(g,[plot.x,Y(v)],[plot.x+plot.w,Y(v)],'#314b5e');txt(g,v.toString(),plot.x-8,Y(v)-6,10,C.sub,500,'right')}
 for(const t of [0,limit/2,limit]){const x=X(t);line(g,[x,plot.y],[x,Y(0)],'#293e50');txt(g,t+'s',x,Y(0)+4,10,C.sub,500,t===limit?'right':t===0?'left':'center')}
 if(!contrastCache||contrastCache.variation!==variation)contrastCache={variation,values:Array.from({length:81},(_,i)=>thermalState(i*15,variation).rms),modes:Array.from({length:81},(_,i)=>thermalState(i*2.5,variation).modes.map(q=>q.amplitude))};
 const colors=[C.gold,C.ice,'#c9aef0'];
 if(modal){
  for(let m=0;m<3;m++){g.beginPath();for(let i=0;i<=80;i++){const pt:Point=[X(i*2.5),Y(contrastCache.modes[i][m])];if(i)g.lineTo(...pt);else g.moveTo(...pt)}g.strokeStyle=colors[m];g.lineWidth=2;g.stroke();g.beginPath();g.arc(X(state.time),Y(state.modes[m].amplitude),3,0,Math.PI*2);g.fillStyle=colors[m];g.fill();}
  txt(g,'Mode amplitude (K)',r.x+14,Y(0)+24,11,C.sub,550);
  for(let m=0;m<3;m++)txt(g,['A10','A01','A22'][m],r.x+r.w-14-(2-m)*32,Y(0)+24,10.5,colors[m],650,'right');
 }else{
  g.beginPath();for(let i=0;i<=80;i++){const t=i*15,pt:Point=[X(t),Y(contrastCache.values[i])];if(i)g.lineTo(...pt);else g.moveTo(...pt)}g.strokeStyle=C.ice;g.lineWidth=2;g.stroke();
  g.beginPath();g.arc(X(state.time),Y(state.rms),3.8,0,Math.PI*2);g.fillStyle=C.gold;g.fill();
  txt(g,'RMS temperature contrast (K)',r.x+14,Y(0)+24,11,C.sub,550);
 }
 const y=r.y+r.h*.76;
 txt(g,'Mean '+state.mean.toFixed(1)+'°C',r.x+14,y,large?20:18,C.gold,650);
 txt(g,'RMS '+state.rms.toFixed(2)+' K',r.x+r.w-14,y,large?20:18,C.ice,650,'right');
 const detail=beat===3?'Fine mode: '+state.modes[2].amplitude.toFixed(3)+' K · α = '+(state.alpha*1e5).toFixed(2)+' × 10⁻⁵ m²/s':'α = '+(state.alpha*1e5).toFixed(2)+' × 10⁻⁵ m²/s';
 txt(g,detail,r.x+14,y+29,11.5,C.sub,550);
}
export function paintThermal(g:CanvasRenderingContext2D,a:Rect,b:Rect,variation:number,frame:number){
 const state=thermalState(thermalTimeAt(frame),variation),beat=Math.floor(frame/240),u=(frame%240)/239;
 slab(g,a,state,beat,u);contrast(g,b,state,variation,beat);
}
