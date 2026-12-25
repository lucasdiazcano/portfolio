// Public portfolio-only display model. Actual far-field intensity is supplied by
// the independent numerical module; aperture drawing is schematic, not a near-field ray trace.
import { screenIntensity, frameAt, fringeSpacingNearAxisM, envelopeWidthNearAxisM, type DiffractionParameters } from './browserDiffraction';
type DiffractionState=DiffractionParameters & {screenHalfWidthMm:number;probeMm:number};
const interferenceIntensity=(xMm:number,p:DiffractionState)=>screenIntensity(xMm/1000,p)/(1+p.secondAmplitude)**2;
type Rect={x:number;y:number;w:number;h:number};
const ink='#e9f3f8',sub='#aec4d1',gold='#e8c48b',teal='#87dbff';
function note(ctx:CanvasRenderingContext2D,s:string,x:number,y:number,n:number,c=ink,align:CanvasTextAlign='left',weight=500){
 ctx.font=weight+' '+n+'px system-ui,sans-serif';ctx.fillStyle=c;ctx.textAlign=align;ctx.textBaseline='top';ctx.fillText(s,x,y);
}
function line(ctx:CanvasRenderingContext2D,ps:readonly [number,number][],color:string,width=1.2){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ps.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()}
function panel(ctx:CanvasRenderingContext2D,b:Rect){ctx.fillStyle='#0b1b2b';ctx.strokeStyle='#304b60';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(b.x,b.y,b.w,b.h,10);ctx.fill();ctx.stroke()}
function clamp(x:number,a=0,b=1){return Math.max(a,Math.min(b,x))}
function displayColor(nm:number):[number,number,number]{
 // illustrative RGB display hue only (not CIE wavelength photometry or perceived luminance).
 if(nm<480)return [85,130+2*(nm-450),255];
 if(nm<510)return [70,200,255-4*(nm-480)];
 if(nm<570)return [110+2*(nm-510),245,130];
 if(nm<610)return [255,195-2*(nm-570),65];
 return [255,100-1.05*(nm-610),58];
}
function l2s(x:number){return x<=.0031308?12.92*x:1.055*Math.pow(Math.max(x,0),1/2.4)-.055}
function spectrumScreen(ctx:CanvasRenderingContext2D,b:Rect,p:DiffractionState,beat:number,u:number){
 panel(ctx,b);note(ctx,'FAR-FIELD SCREEN · COMPUTED INTENSITY',b.x+15,b.y+11,12,teal,'left',700);
 const c=displayColor(p.wavelengthNm);
 const sx=b.x+b.w*.27,sy=b.y+39,sw=b.w*.69,sh=b.h*.65;
 // A recessed optical screen drawn in the exhibit, not a fabricated photograph.
 const border=ctx.createLinearGradient(sx,sy,sx+sw,sy+sh);border.addColorStop(0,'#496678');border.addColorStop(.4,'#1e3547');border.addColorStop(1,'#0e202c');
 ctx.fillStyle=border;ctx.beginPath();ctx.roundRect(sx-8,sy-8,sw+16,sh+16,7);ctx.fill();
 ctx.fillStyle='#030a14';ctx.fillRect(sx,sy,sw,sh);
 // Both axes are screen coordinates: fringes vertical for vertical slit orientation.
 // Value is calculated for each horizontal column; a faint vignette is display only.
 ctx.save();ctx.beginPath();ctx.rect(sx,sy,sw,sh);ctx.clip();
 const N=Math.ceil(sw*1.2),maxX=p.screenHalfWidthMm;
 for(let j=0;j<N;j++){
  const x=maxX*(2*(j+.5)/N-1);
  const I=interferenceIntensity(x,p);const amp=l2s(clamp(I));
  const g=ctx.createLinearGradient(0,sy,0,sy+sh);
  const rgb=(f:number)=>'rgb('+Math.round(4+c[0]*amp*f)+','+Math.round(6+c[1]*amp*f)+','+Math.round(11+c[2]*amp*f)+')';
  g.addColorStop(0,rgb(.35));g.addColorStop(.16,rgb(.87));g.addColorStop(.5,rgb(.96));g.addColorStop(.84,rgb(.87));g.addColorStop(1,rgb(.35));
  ctx.fillStyle=g;ctx.fillRect(sx+sw*j/N,sy,sw/N+.45,sh);
 }
 // Selected physical screen position: center/order/extinction progression.
 const xp=sx+sw*(.5+.5*p.probeMm/maxX);ctx.strokeStyle='#d7ebf499';ctx.lineWidth=1;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(xp,sy);ctx.lineTo(xp,sy+sh);ctx.stroke();ctx.restore();
 note(ctx,'−'+maxX.toFixed(0)+' mm',sx,sy+sh+12,11,sub);note(ctx,'0',sx+sw/2,sy+sh+12,11,sub,'center');note(ctx,'+'+maxX.toFixed(0)+' mm',sx+sw,sy+sh+12,11,sub,'right');
 // Schematic vertical slits; their relative separation/width follow state, not optical display scale.
 const mx=b.x+16,my=sy+10,mw=b.w*.19,mh=sh-20,mid=mx+mw*.5;
 const met=ctx.createLinearGradient(mx,my,mx+mw,my+mh);met.addColorStop(0,'#364958');met.addColorStop(.3,'#1c3244');met.addColorStop(1,'#101c29');ctx.fillStyle=met;ctx.beginPath();ctx.roundRect(mx,my,mw,mh,5);ctx.fill();ctx.strokeStyle='#4b6175';ctx.stroke();
 const apertureW=Math.max(2,p.slitWidthUm/60*mw*.067),sep=Math.min(mw*.58,p.separationUm/240*mw*.47);
 const slit=(cx:number,amp:number)=>{ctx.fillStyle='#050914';ctx.fillRect(cx-apertureW/2,my+mh*.13,apertureW,mh*.74);if(amp>0){ctx.globalAlpha=.32+.68*amp;ctx.shadowColor='rgb('+c.join(',')+')';ctx.shadowBlur=8;ctx.fillStyle='rgb('+c.join(',')+')';ctx.fillRect(cx-apertureW*.35,my+mh*.15,apertureW*.7,mh*.70);ctx.shadowBlur=0;ctx.globalAlpha=1;}};
 slit(mid-sep/2,1);slit(mid+sep/2,p.secondAmplitude);
 note(ctx,'SLIT MASK',mid,my+mh+11,11,sub,'center',650);note(ctx,'not to scale',mid,my+mh+26,10,sub,'center');
 // Tiny drawn wavefront cue: phase speed deliberately exaggerated, no claim actual visible beam.
 const yy=b.y+b.h-17;note(ctx,'Phase cue (slow schematic)',b.x+16,yy-3,11,sub);
 const x0=b.x+b.w*.42,x1=b.x+b.w*.94;
 ctx.save();ctx.beginPath();ctx.rect(x0,yy-4,x1-x0,17);ctx.clip();
 for(let j=0;j<15;j++){const x=x0+((j+u*2)%15)/15*(x1-x0);ctx.strokeStyle='rgba('+c.join(',')+',.55)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,yy-3);ctx.lineTo(x,yy+9);ctx.stroke();}
 ctx.restore();if(beat===2)note(ctx,'Phase comparison',sx+sw*.5,sy+10,11,'#eef7fb','center',600);
}
function chart(ctx:CanvasRenderingContext2D,b:Rect,p:DiffractionState){
 panel(ctx,b);note(ctx,'NORMALIZED INTENSITY',b.x+13,b.y+11,12,teal,'left',700);
 const x0=b.x+19,x1=b.x+b.w-16,y0=b.y+45,y1=b.y+b.h*.65;
 for(const t of [0,.5,1]){const y=y1-(y1-y0)*t;line(ctx,[[x0,y],[x1,y]],'#28465c',1);note(ctx,t.toFixed(1),x0,y-13,10,sub)}
 const N=240,pts:[number,number][]=[];for(let j=0;j<=N;j++){const x=-p.screenHalfWidthMm+2*p.screenHalfWidthMm*j/N;const I=interferenceIntensity(x,p);pts.push([x0+(x1-x0)*j/N,y1-(y1-y0)*clamp(I)])}
 const fill=ctx.createLinearGradient(0,y0,0,y1);fill.addColorStop(0,'#5ccfe788');fill.addColorStop(1,'#12354933');
 ctx.beginPath();ctx.moveTo(x0,y1);pts.forEach(q=>ctx.lineTo(...q));ctx.lineTo(x1,y1);ctx.closePath();ctx.fillStyle=fill;ctx.fill();line(ctx,pts,'#86def0',1.5);
 const px=x0+(x1-x0)*(.5+.5*p.probeMm/p.screenHalfWidthMm);line(ctx,[[px,y0],[px,y1]],gold,1.3);
 note(ctx,'−'+p.screenHalfWidthMm.toFixed(0),x0,y1+5,10,sub);note(ctx,'0 mm',(x0+x1)/2,y1+5,10,sub,'center');note(ctx,'+'+p.screenHalfWidthMm.toFixed(0),x1,y1+5,10,sub,'right');
 const middle=b.x+b.w*.5,spacing=fringeSpacingNearAxisM(p)*1000,envelope=envelopeWidthNearAxisM(p)*1000;
 note(ctx,p.secondAmplitude<.01?'Central lobe ≈ '+envelope.toFixed(1)+' mm':'Fringe spacing ≈ '+spacing.toFixed(2)+' mm',middle,b.y+b.h*.76,Math.min(15,b.w/18),gold,'center',700);
 note(ctx,'λ '+p.wavelengthNm.toFixed(0)+' nm  ·  d '+p.separationUm.toFixed(0)+' μm',middle,b.y+b.h*.83,Math.min(13,b.w/22),sub,'center');
 note(ctx,'Slit '+p.slitWidthUm.toFixed(0)+' μm   ·   L '+p.screenDistanceM.toFixed(1)+' m',middle,b.y+b.h*.90,Math.min(13,b.w/22),sub,'center');
}
export function paintDiffraction(ctx:CanvasRenderingContext2D,r:Rect,d:Rect,beat:number,u:number,variation:number){
 const p=frameAt(beat*10+u*10).parameters;const max=40+8*variation;const state={...p,screenHalfWidthMm:max,probeMm:Math.sin((beat+u)*Math.PI*.62)*max*.65};spectrumScreen(ctx,r,state,beat,u);chart(ctx,d,state);
}
