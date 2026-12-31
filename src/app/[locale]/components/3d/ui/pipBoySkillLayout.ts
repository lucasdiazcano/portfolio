import {CRT_TYPE} from './pipBoyTypography';
/** Standard physical CRT skill rows, fixed pages so clicking a visible row
 * never causes that row to jump under the pointer. The compact UI is separate. */
export const SKILL_LAYOUT={
  left:CRT_TYPE.left,right:CRT_TYPE.right,rowY:.51,rowStep:.43,rowHeight:.34,rows:5,
  indexX:-2.66,nameX:-2.30,categoryX:-.80,nameSize:.151,categorySize:.117,
  barLeft:.78,barWidth:1.36,barHeight:.105,levelX:2.66,
  footerY:-1.56,
} as const;
export function skillWindow(selected:number,count:number){
  if(count<=0)return {start:0,count:0};
  const index=Math.max(0,Math.min(count-1,Math.floor(selected)));
  const start=Math.floor(index/SKILL_LAYOUT.rows)*SKILL_LAYOUT.rows;
  return {start,count:Math.min(SKILL_LAYOUT.rows,count-start)};
}
export function skillRowY(row:number){return SKILL_LAYOUT.rowY-row*SKILL_LAYOUT.rowStep;}
export function skillSelectionFromUv(u:number,v:number,w:number,h:number,selected:number,count:number):number|null{
  if(![u,v,w,h].every(Number.isFinite)||u<0||u>1||v<0||v>1||w<=0||h<=0)return null;
  const x=(u-.5)*w,y=(v-.5)*h,L=SKILL_LAYOUT;
  if(x<L.left||x>L.right)return null;
  const win=skillWindow(selected,count);
  for(let i=0;i<win.count;i++)if(Math.abs(y-skillRowY(i))<=L.rowHeight/2)return win.start+i;
  return null;
}
export function skillLevelFraction(level:number){return Number.isFinite(level)?Math.max(0,Math.min(100,level))/100:0;}
export type SkillBarRect={x:number;y:number;width:number;height:number;z:number;kind:'track'|'fill'|'active'};
/** Actual filled length is exactly percentage×track width. One batched geometry
 * can render these rectangles, replacing ten per-row segment submissions. */
export function skillBarRects(levels:readonly number[],start:number,selected:number):SkillBarRect[]{
  const L=SKILL_LAYOUT,rects:SkillBarRect[]=[];
  levels.forEach((level,i)=>{
    const y=skillRowY(i),width=L.barWidth*skillLevelFraction(level);
    rects.push({x:L.barLeft,y,width:L.barWidth,height:L.barHeight,z:0,kind:'track'});
    if(width>0)rects.push({x:L.barLeft,y,width,height:L.barHeight,z:.004,kind:i+start===selected?'active':'fill'});
  });
  return rects;
}
