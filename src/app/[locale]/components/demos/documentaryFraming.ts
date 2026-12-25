/** Integer-pixel extraction from the published documentary's 960×540 reference stills. */
export const STILL = {width:960,height:540} as const;
export const RATIOS = {'9:16':[9,16],'4:5':[4,5],'1:1':[1,1],'16:9':[16,9]} as const;
export type Ratio=keyof typeof RATIOS;
export type Crop={x:number;y:number;width:number;height:number};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function frameCrop(ratio:Ratio,centerX:number,centerY:number):Crop{
 if(!Object.hasOwn(RATIOS,ratio)||!Number.isFinite(centerX)||!Number.isFinite(centerY))throw Error('Invalid framing');
 const [rx,ry]=RATIOS[ratio];
 const scale=Math.floor(Math.min(STILL.width/rx,STILL.height/ry));
 const width=rx*scale,height=ry*scale;
 return {x:clamp(Math.round(centerX-width/2),0,STILL.width-width),y:clamp(Math.round(centerY-height/2),0,STILL.height-height),width,height};
}
export function areaKept(crop:Crop){return crop.width*crop.height/(STILL.width*STILL.height)*100;}


export type Region=Readonly<Crop & {id:string; label:readonly [string,string]}>;
const region=(id:string,label:readonly [string,string],x:number,y:number,width:number,height:number):Region=>({id,label,x,y,width,height});
/** Human-annotated editorial motifs in the exact published 960×540 stills.
 * These rectangles are not a neural saliency output or a semantic segmentation. */
export const SUBJECTS:Readonly<Record<string,readonly Region[]>>={
 mist:[region('road',['Road and vanishing point','Camino y punto de fuga'],322,291,253,141),region('tree',['Leaning tree','Árbol inclinado'],286,47,114,292)],
 refraction:[region('glass',['Glass','Copa'],400,93,155,299),region('caustic',['Caustic / shadow','Cáustica / sombra'],553,213,184,211)],
 retina:[region('disc',['Optic disc','Disco óptico'],373,177,90,91),region('retina',['Retinal field','Campo retiniano'],320,75,320,318)],
 shadow:[region('a',['Tile A','Casilla A'],264,293,108,44),region('b',['Tile B','Casilla B'],480,250,107,44),region('cylinder',['Cylinder / shadow','Cilindro / sombra'],649,95,89,101)],
 continuity:[region('orb',['Moving sphere','Esfera móvil'],201,217,94,94),region('screen',['Occluder','Oclusor'],386,157,198,214)],
 forest:[region('fixation',['Fixation marker','Punto de fijación'],366,259,97,96),region('sun',['Rays of light','Rayos de luz'],560,150,214,238)],
 matter:[region('cloud',['Cloud','Nube'],83,174,210,138),region('liquid',['Liquid','Líquido'],411,184,138,114),region('crystal',['Crystal','Cristal'],722,194,122,106)],
 eye:[region('iris',['Iris','Iris'],305,124,387,309),region('pupil',['Pupil','Pupila'],424,224,135,135)],
};
const overlap=(a:number,sizeA:number,b:number,sizeB:number)=>Math.max(0,Math.min(a+sizeA,b+sizeB)-Math.max(a,b));
export function regionCoverage(crop:Crop,subject:Region):number{
 return overlap(crop.x,crop.width,subject.x,subject.width)*overlap(crop.y,crop.height,subject.y,subject.height)/(subject.width*subject.height);
}
export function meanCoverage(crop:Crop,subjects:readonly Region[]):number{
 return subjects.length?subjects.reduce((total,r)=>total+regionCoverage(crop,r),0)/subjects.length:1;
}
/** Exact bounded crop optimizer: area intersection is piecewise bilinear in the crop origin.
 * Maxima occur at the integer breakpoints where crop edges align with region edges.
 * Add the preferred centered origin to achieve a deterministic tie break on plateaus. */
export function bestSubjectCrop(ratio:Ratio,subjects:readonly Region[]):Crop{
 const preferred=frameCrop(ratio,STILL.width/2,STILL.height/2),{width,height}=preferred;
 const axis=(position:'x'|'y',extent:'width'|'height',size:number,limit:number,origin:number)=>{
  const candidates=[0,limit-size,origin];
  for(const r of subjects)for(const edge of [r[position],r[position]+r[extent]])candidates.push(clamp(edge,0,limit-size),clamp(edge-size,0,limit-size));
  return [...new Set(candidates)].sort((a,b)=>a-b);
 };
 const xs=axis('x','width',width,STILL.width,preferred.x),ys=axis('y','height',height,STILL.height,preferred.y);
 let best=preferred,bestScore=meanCoverage(preferred,subjects),bestDistance=0;
 for(const x of xs)for(const y of ys){
  const c={x,y,width,height},score=meanCoverage(c,subjects),distance=(x-preferred.x)**2+(y-preferred.y)**2;
  if(score>bestScore+1e-12 || (Math.abs(score-bestScore)<=1e-12&&distance<bestDistance)) {best=c;bestScore=score;bestDistance=distance;}
 }
 return best;
}
/** Centered, uniformly scaled still inside the requested integer output. No synthesized pixels. */
export function fullFramePlacement(output:Pick<Crop,'width'|'height'>):Crop{
 const scale=Math.min(output.width/STILL.width,output.height/STILL.height);
 const width=Math.max(1,Math.round(STILL.width*scale)),height=Math.max(1,Math.round(STILL.height*scale));
 return {x:Math.floor((output.width-width)/2),y:Math.floor((output.height-height)/2),width,height};
}
