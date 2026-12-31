import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { FontLoader, TextGeometry } from 'three-stdlib';
import { Box3, Vector3, SRGBColorSpace, NoColorSpace } from 'three';
import { enamelPixels, createEnamelTextures, ENAMEL_SIZE } from '../src/app/[locale]/components/3d/models/pipBoyEnamel.ts';
import { createRoundedPanelGeometry, createKnurlGeometry, createPanelBatchGeometry, PIPBOY_PANEL_BATCHES } from '../src/app/[locale]/components/3d/models/pipBoyGeometry.ts';
import { MKIV_LAYOUT } from '../src/app/[locale]/components/3d/models/mkIVLayout.ts';
import { crtTransmission, CRT_VIEW_HEIGHT, crtViewWidth } from '../src/app/[locale]/components/3d/ui/pipBoyScreen.ts';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const a=enamelPixels(), b=enamelPixels(), different=enamelPixels(256,17);
assert.deepEqual(a,b); assert.notEqual(hash(a.albedo),hash(different.albedo));
const extrema=(data,channel)=>{let min=255,max=0;for(let i=channel;i<data.length;i+=4){min=Math.min(min,data[i]);max=Math.max(max,data[i]);}return [min,max];};
assert.equal(a.albedo.byteLength, ENAMEL_SIZE**2*4);
assert.deepEqual(extrema(a.albedo,3),[255,255]);assert.deepEqual(extrema(a.surface,3),[255,255]);
for(let c=0;c<3;c++){const [min,max]=extrema(a.albedo,c);assert.ok(min>=88&&max<=148);}
const rough=extrema(a.surface,1);assert.ok(rough[0]>=100 && rough[1]<=180);
const tex=createEnamelTextures();assert.equal(tex.map.colorSpace,SRGBColorSpace);assert.equal(tex.surface.colorSpace,NoColorSpace);assert.ok(tex.map.generateMipmaps&&tex.surface.generateMipmaps);tex.dispose();

const dims=[[4.2,2.8,.48,.14],[4.02,2.58,.18,.085],[4,2.64,.16,.07],[4,.15,.49,.06],
 [3.72,.12,.12,.035],[.11,2.3,.12,.035],[3.72,.032,.042,.009],[.032,2.46,.042,.009],
 [.3,2.5,.5,.075],[.238,1.72,.035,.015],[.225,.07,.064,.019],
 [3.5,.40,.16,.075],[.035,.29,.035,.01]];
let maxBoxError=0,panelTriangles=0;
for(const [x,y,z,r] of dims){
  const g=createRoundedPanelGeometry([x,y,z],r), p=g.attributes.position, n=g.attributes.normal;
  g.computeBoundingBox();const size=g.boundingBox.getSize(new Vector3());
  maxBoxError=Math.max(maxBoxError,Math.abs(size.x-x),Math.abs(size.y-y),Math.abs(size.z-z));
  for(let i=0;i<p.count;i++){assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);}
  panelTriangles=p.count/3;assert.equal(panelTriangles,r<=.025?108:300);g.dispose();
}
assert.ok(maxBoxError<3e-7);
let batchCount=0,partCount=0,batchTriangles=0,maxBatchPosition=0,maxBatchNormal=0,maxBatchUv=0;
for(const specs of Object.values(PIPBOY_PANEL_BATCHES)){
 const batch=createPanelBatchGeometry(specs), bp=batch.attributes.position,bn=batch.attributes.normal,bu=batch.attributes.uv;
 let offset=0;
 for(const spec of specs){
  const g=createRoundedPanelGeometry(spec.size,spec.radius),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
  const [rx,ry,rz]=spec.rotation??[0,0,0];assert.equal(ry,0);assert.equal(rz,0);
  const c=Math.cos(rx),s=Math.sin(rx),[tx,ty,tz]=spec.at;
  for(let i=0;i<p.count;i++){
   const j=offset+i,x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
   maxBatchPosition=Math.max(maxBatchPosition,Math.abs(bp.getX(j)-(x+tx)),Math.abs(bp.getY(j)-(c*y-s*z+ty)),Math.abs(bp.getZ(j)-(s*y+c*z+tz)));
   maxBatchNormal=Math.max(maxBatchNormal,Math.abs(bn.getX(j)-nx),Math.abs(bn.getY(j)-(c*ny-s*nz)),Math.abs(bn.getZ(j)-(s*ny+c*nz)));
   maxBatchUv=Math.max(maxBatchUv,Math.abs(bu.getX(j)-u.getX(i)),Math.abs(bu.getY(j)-u.getY(i)));
  }
  offset+=p.count;partCount++;g.dispose();
 }
 assert.equal(bp.count,offset);batchTriangles+=bp.count/3;batchCount++;batch.dispose();
}
assert.equal(partCount,17);assert.equal(batchCount,5);
assert.ok(maxBatchPosition<3e-7&&maxBatchNormal<1e-7&&maxBatchUv===0);
const k=createKnurlGeometry(),p=k.attributes.position;
let minRadius=Infinity,maxRadius=0;
for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i));if(r>1e-6){minRadius=Math.min(minRadius,r);maxRadius=Math.max(maxRadius,r);}}
assert.ok(maxRadius-minRadius>.015);k.dispose();

let min=1,max=0,meanError=0;
for(let j=0;j<=100;j++){
  let sum=0;for(let i=0;i<1024;i++){const t=crtTransmission(i/1024,j/50);min=Math.min(min,t);max=Math.max(max,t);sum+=t;}
  meanError=Math.max(meanError,Math.abs(sum/1024-.96));
}
assert.ok(min>=.92-1e-14 && max<=1+1e-14 && meanError<1e-12);
const font=new FontLoader().parse(JSON.parse(fs.readFileSync(new URL('../public/fonts/helvetiker_regular.typeface.json',import.meta.url),'utf8')));
const shapes=font.generateShapes('Lucas Diaz Cano',.095);
const distToSegment=(p,a,b)=>{const v=b.clone().sub(a),d=v.lengthSq();const t=d?Math.max(0,Math.min(1,p.clone().sub(a).dot(v)/d)):0;return p.distanceTo(a.clone().addScaledVector(v,t));};
let outlineError=0;
for(const shape of shapes){
 const fine=shape.extractPoints(16),coarse=shape.extractPoints(4);
 const curves=[fine.shape,...fine.holes],targets=[coarse.shape,...coarse.holes];
 for(let j=0;j<curves.length;j++)for(const point of curves[j]){
  const path=targets[j];let best=Infinity;
  for(let i=0;i<path.length;i++)best=Math.min(best,distToSegment(point,path[i],path[(i+1)%path.length]));
  outlineError=Math.max(outlineError,best);
 }
}
assert.ok(outlineError<.001);
const logoTris=n=>{const g=new TextGeometry('Lucas Diaz Cano',{font,size:.095,height:.018,bevelEnabled:true,bevelSize:.004,bevelThickness:.003,bevelSegments:2,curveSegments:n});const t=(g.index?.count??g.attributes.position.count)/3;g.dispose();return t;};
const logoBefore=logoTris(8),logoAfter=logoTris(4);assert.ok(logoAfter<logoBefore*.6);
const oldHeight=10*Math.tan(50*Math.PI/360);
const uiScale=oldHeight/CRT_VIEW_HEIGHT;
// Preserve the historical gain on its original 4.06-high virtual aperture.
// Mk IV deliberately uses 4.18 high with the narrower real physical ratio;
// assert the actual map and all existing/new UI extents, not the obsolete gain.
assert.ok(oldHeight/4.06>1.14&&oldHeight/4.06<1.16);
assert.equal(CRT_VIEW_HEIGHT,4.18);
const physical=MKIV_LAYOUT.screen,virtualWidth=crtViewWidth(physical.width,physical.height);
assert.ok(Math.abs(virtualWidth/CRT_VIEW_HEIGHT-physical.width/physical.height)<1e-12);
assert.ok(virtualWidth/2>=3.02&&CRT_VIEW_HEIGHT/2>1.94);
assert.ok(uiScale>1.11&&uiScale<1.12);
console.log(JSON.stringify({textureSize:ENAMEL_SIZE,baseHash:hash(a.albedo),surfaceHash:hash(a.surface),albedoRanges:[0,1,2].map(c=>extrema(a.albedo,c)),roughnessRange:rough,mapBytes:a.albedo.byteLength+a.surface.byteLength,baseColorSpace:'srgb',surfaceColorSpace:'linear data',panels:dims.length,panelTriangles,maxBoxError,partCount,batchCount,batchTriangles,maxBatchPosition,maxBatchNormal,maxBatchUv,logoBefore,logoAfter,logoOutlineMaxError:outlineError,knurlRadius:[minRadius,maxRadius],crtRange:[min,max],crtMeanError:meanError,uiScale,virtualWidth}));
