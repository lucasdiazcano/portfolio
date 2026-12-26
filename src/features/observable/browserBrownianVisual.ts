// Original scientific visual recipe using public deterministic Brownian model and scalar diffraction sprite.
// All physical trajectories are fixed before a random-access render. No camera movement or invented molecular collisions.
import { brownianFilmFor } from './browserBrownian';
type Rect={x:number;y:number;w:number;h:number};
type BrownianPlan=Readonly<{variation:number}>;
type Series=ReturnType<typeof brownianFilmFor>;
const ranges=new WeakMap<BrownianPlan,{extent:number;maxRms:number}>();
function range(plan:BrownianPlan,cache:Series){
 let value=ranges.get(plan);if(value)return value;let extent=5,maxRms=1;
 for(let i=0;i<1440;i++){const m=cache.at(1,i);extent=Math.max(extent,Math.abs(m.free[0])+1,Math.abs(m.free[1])+1,Math.abs(m.trap[0])+1,Math.abs(m.trap[1])+1);maxRms=Math.max(maxRms,m.freeRms,m.trapRms,m.expectedFree,m.expectedTrap,cache.at(0,i).freeRms,cache.at(2,i).freeRms,cache.at(2,i).expectedFree)}
 value={extent:Math.ceil(extent),maxRms};ranges.set(plan,value);return value;
}
const C={bg:'#08131f',ink:'#e7f3fd',sub:'#aac3d4',accent:'#e8c48b',teal:'#78dce5',panel:'#102333',free:'#78d8bc',trap:'#f0bb86',cold:'#78cfff',hot:'#edb481'};
function txt(g:CanvasRenderingContext2D,s:string,x:number,y:number,k=15,color=C.ink,b=500,align:CanvasTextAlign='left'){
 g.font=b+' '+k+'px system-ui,sans-serif';g.fillStyle=color;g.textAlign=align;g.textBaseline='top';g.fillText(s,x,y);
}
function box(g:CanvasRenderingContext2D,r:Rect,c=C.panel){
 g.fillStyle=c;g.strokeStyle='#2b485c';g.lineWidth=1.1;g.beginPath();g.roundRect(r.x,r.y,r.w,r.h,8);g.fill();g.stroke();
}
function line(g:CanvasRenderingContext2D,a:readonly [number,number],b:readonly [number,number],col:string,w=1){
 g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=col;g.lineWidth=w;g.stroke();
}
function curve(g:CanvasRenderingContext2D,n:number,at:(i:number)=>readonly [number,number],color:string,width=1.4){
 if(n<2)return;g.beginPath();for(let i=0;i<n;i++){const p=at(i);if(i===0)g.moveTo(...p);else g.lineTo(...p);}g.lineWidth=width;g.strokeStyle=color;g.stroke();
}
function fixedMicroscope(g:CanvasRenderingContext2D,p:Rect,series:Series,frame:number,trap:boolean,extent:number,atlas:HTMLImageElement,beat:number){
 const name=trap?'HARMONIC TRAP':'FREE DIFFUSION',color=trap?C.trap:C.free;
 box(g,p,'#08111b');txt(g,name,p.x+9,p.y+8,14,color,700);
 const r={x:p.x+7,y:p.y+28,w:p.w-14,h:p.h-56};const side=Math.min(r.w,r.h),pp=side/(2*extent),cx=r.x+r.w/2,cy=r.y+r.h/2;
 const motion=trap?'trap':'free';
 // Same optics, fixed center/physical scale in the panels; no clamping or recentering.
 const to=(j:number):[number,number]=>{const p=series.point(1,motion,j);return [cx+p[0]*pp,cy-p[1]*pp]};
 g.save();g.beginPath();g.rect(r.x,r.y,r.w,r.h);g.clip();
 const grad=g.createRadialGradient(cx,cy,0,cx,cy,side*.7);grad.addColorStop(0,'#122131');grad.addColorStop(1,'#080e16');
 g.fillStyle=grad;g.fillRect(r.x,r.y,r.w,r.h);
 // Mark center and meaningful 2σ region of stationary trap.
 line(g,[cx-4,cy],[cx+4,cy],'#526a80');line(g,[cx,cy-4],[cx,cy+4],'#526a80');
 if(trap){
  g.strokeStyle=beat>=4?'#f4d3a0':'#718da4';g.setLineDash([3,3]);g.lineWidth=1;g.beginPath();g.arc(cx,cy,2*Math.sqrt(series.conditions[1].variance)*pp,0,Math.PI*2);g.stroke();g.setLineDash([]);
 }
 // A bounded historical trace and recent moving section. Full trajectory remains data-identical.
 const start=Math.max(0,frame-480),recent=Math.max(0,frame-72);
 g.globalAlpha=.33;curve(g,frame-start+1,j=>to(start+j),color,1);g.globalAlpha=.9;
 curve(g,frame-recent+1,j=>to(recent+j),color,1.6);g.globalAlpha=1;
 const pt=to(frame),size=256/60*pp;
 // The atlas is the existing public ideal, in-focus fluorescent sphere, at same physical scale.
 g.drawImage(atlas,0,0,256,256,pt[0]-size/2,pt[1]-size/2,size,size);
 // A scale bar in real model coordinates.
 const len=extent<=6?1:2;
 line(g,[r.x+10,r.y+r.h-11],[r.x+10+len*pp,r.y+r.h-11],'#e8f3fc',2);
 txt(g,len+' μm',r.x+10,r.y+r.h-27,10,C.sub,600);
 g.restore();
 // Explicit magnifier: trap stays centered, the free-bead detail follows the particle. Main view is fixed.
 {
  const m=Math.min(92,Math.floor(r.w*.38)),ix=r.x+r.w-m-5,iy=r.y+5,mx=ix+m/2,my=iy+m/2,zoom=4*pp;
  g.save();g.beginPath();g.rect(ix,iy,m,m);g.clip();g.fillStyle='#0b1928';g.fillRect(ix,iy,m,m);
  const center=trap?[0,0]:series.point(1,'free',frame);
  const ip=(j:number):[number,number]=>{const q=series.point(1,motion,j);return [mx+(q[0]-center[0])*zoom,my-(q[1]-center[1])*zoom]};
  if(trap){g.strokeStyle='#7794aa';g.setLineDash([2,3]);g.beginPath();g.arc(mx,my,2*Math.sqrt(series.conditions[1].variance)*zoom,0,Math.PI*2);g.stroke();g.setLineDash([])}
  const beg=Math.max(0,frame-100);curve(g,frame-beg+1,j=>ip(beg+j),color,1.1);
  const q=ip(frame),size=256/60*zoom;g.drawImage(atlas,0,0,256,256,q[0]-size/2,q[1]-size/2,size,size);
  g.restore();g.strokeStyle='#68849a';g.lineWidth=1;g.strokeRect(ix,iy,m,m);txt(g,trap?'4× INSET':'4× TRACKED',ix+4,iy+3,9,C.accent,650);
 }
 const current=series.point(1,motion,frame);const outside=Math.abs(current[0])>r.w/(2*pp)||Math.abs(current[1])>r.h/(2*pp);
 txt(g,outside?'Outside the field':trap?'Restoring force toward center':'No restoring force',p.x+9,p.y+p.h-19,11,C.sub,500);
}
export function paintBrownian(g:CanvasRenderingContext2D,a:Rect,b:Rect,plan:BrownianPlan,atlas:HTMLImageElement,frame:number){
 const series=brownianFilmFor(plan,plan.variation),cold=series.conditions[0],hot=series.conditions[2],view=range(plan,series);
 const beat=Math.floor(frame/240),temperature=beat===5;
 box(g,a);box(g,b);
 const p1={x:a.x+10,y:a.y+35,w:(a.w-30)/2,h:a.h-45},p2={...p1,x:a.x+20+p1.w};
 txt(g,'SYNTHETIC MICROSCOPY · 25°C · 1 μm DIAMETER',a.x+12,a.y+10,12,C.teal,700);
 fixedMicroscope(g,p1,series,frame,false,view.extent,atlas,beat);
 fixedMicroscope(g,p2,series,frame,true,view.extent,atlas,beat);
 const t=frame/120;
 txt(g,'128 SIMULATED TRAJECTORIES / CASE',b.x+12,b.y+10,11,C.teal,700);
 txt(g,'Physical time '+t.toFixed(2)+' s',b.x+12,b.y+30,17,C.ink,650);
 const plot={x:b.x+38,y:b.y+67,w:b.w-55,h:b.h*.32}, x0=plot.x,y0=plot.y+plot.h;
 // One global graph scale; both theoretical and sampled radial RMS measured from the origin/center.
 const ymax=Math.max(1,Math.ceil(view.maxRms*1.08));
 const X=(f:number)=>x0+plot.w*f/1439,Y=(v:number)=>y0-plot.h*v/ymax;
 for(const f of [0,.5,1]){const y=Y(ymax*f);line(g,[x0,y],[x0+plot.w,y],'#35546a');txt(g,(f*ymax).toFixed(1),x0-7,y-7,10,C.sub,500,'right');}
 for(const f of [0,.5,1]){const x=X(f*1439);line(g,[x,plot.y],[x,y0],'#263e50');txt(g,(f*12).toFixed(0),x,y0+4,10,C.sub,500,'center');}
 txt(g,'μm',b.x+10,plot.y-17,10,C.sub);
 const A=temperature?C.cold:C.free,B=temperature?C.hot:C.trap;
 const actual1=(i:number)=>temperature?series.at(0,i).freeRms:series.at(1,i).freeRms;
 const actual2=(i:number)=>temperature?series.at(2,i).freeRms:series.at(1,i).trapRms;
 const theory1=(i:number)=>temperature?series.at(0,i).expectedFree:series.at(1,i).expectedFree;
 const theory2=(i:number)=>temperature?series.at(2,i).expectedFree:series.at(1,i).expectedTrap;
 g.setLineDash([4,3]);curve(g,145,j=>[X(j*1439/144),Y(theory1(Math.round(j*1439/144)))],A,1.2);curve(g,145,j=>[X(j*1439/144),Y(theory2(Math.round(j*1439/144)))],B,1.2);g.setLineDash([]);
 const stride=6;const n=Math.floor(frame/stride)+1;
 curve(g,n,j=>[X(j*stride),Y(actual1(j*stride))],A,1.5);curve(g,n,j=>[X(j*stride),Y(actual2(j*stride))],B,1.5);
 for(const [v,col] of [[actual1(frame),A],[actual2(frame),B]] as const){g.fillStyle=col;g.beginPath();g.arc(X(frame),Y(v),3,0,2*Math.PI);g.fill()}
 txt(g,'Radial RMS · solid model / dashed theory',b.x+12,y0+17,b.w>400?12:10,C.sub);
 const y=b.y+b.h*.70;
 txt(g,(temperature?'15°C ':'Free ')+actual1(frame).toFixed(2)+' μm',b.x+12,y,b.w>400?18:15,A,650);
 txt(g,(temperature?'35°C ':'Trap ')+actual2(frame).toFixed(2)+' μm',b.x+b.w-12,y,b.w>400?18:15,B,650,'right');
 txt(g,'15°C D='+cold.D.toFixed(3)+' · 35°C D='+hot.D.toFixed(3)+' μm²/s',b.x+12,y+29,Math.min(13,b.w/22),temperature?C.accent:C.sub,600);
 txt(g,temperature?'Paired runs share the same seeded fluctuations':'Free motion grows; confinement stays bounded',b.x+12,y+48,Math.min(11,b.w/30),C.sub);
}
