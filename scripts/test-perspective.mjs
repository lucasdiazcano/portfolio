import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {FOCALS,MARKERS,horizontalFov,cameraDistance,projectedWidth,projectionRatio,subjectExtent} from '../src/features/observable/perspective.ts';
const data=JSON.parse(readFileSync(new URL('../src/features/observable/generated/perspective.json',import.meta.url)));
const close=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,`${a} != ${b}`);
test('pinhole dolly axis, reference plane fixed, native projections and same-camera focal control',()=>{
 const {sensor_mm:S,ref_plane_width_m:W,width:X,marker_diameter_m:d,marker_depth_m:z,states}=data;
 assert.equal(S,36);assert.equal(data.mesh_count,29);
 close(horizontalFov(24,S),73.73979529168804);close(horizontalFov(50,S),39.597752709049864);close(horizontalFov(85,S),23.913168185754352);
 let rear=0,near=Infinity;
 for(const f of FOCALS){
  const row=states[f],D=cameraDistance(f,S,W);close(row.distanceM,D,1e-12);
  const screenWidth=X*d/W;
  for(const m of MARKERS){
   const actual=row.mark[m],ref=projectedWidth(f,S,X,d,D,z[m]);
   close(actual.width,ref,.004);close(actual.center[2],D-z[m],1e-5);
   close(actual.width/row.mark.Plane.width,projectionRatio(D,z[m]),.0002);
   assert(actual.center[0]-actual.width/2>=0&&actual.center[0]+actual.width/2<=data.width);
   assert(actual.center[1]-actual.width/2>=0&&actual.center[1]+actual.width/2<=data.height);
   const fixed=projectedWidth(f,S,X,d,states[24].distanceM,z[m]);
   close(fixed/projectedWidth(24,S,X,d,states[24].distanceM,z[m]),f/24,1e-12);
  }
  assert(row.mark.Rear.width>rear&&row.mark.Near.width<near);rear=row.mark.Rear.width;near=row.mark.Near.width;
  close(row.mark.Plane.width,screenWidth,.004);
  for(const value of subjectExtent(row))assert(value>0);
 }
 assert(subjectExtent(states[24])[0]!==subjectExtent(states[85])[0]);
 const bytes=readFileSync(new URL('../public/observable/spatial.glb',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),data.asset_sha256);
});

test('native evidence manifest and assets have exact matching hashes, nine subpixel face controls',()=>{
 const published=readFileSync(new URL('../public/observable/perspective/metrics.json',import.meta.url));
 const built=readFileSync(new URL('../src/features/observable/generated/perspective.json',import.meta.url));
 assert.deepEqual(published,built);assert.equal(data.width,960);assert.equal(data.height,640);
 assert.equal(data.samples,96);assert.equal(data.dof,false);assert.equal(data.motion_blur,false);
 for(const f of FOCALS){
  const image=readFileSync(new URL(`../public/observable/perspective/${f}.webp`,import.meta.url));
  assert.equal(createHash('sha256').update(image).digest('hex'),data.image_sha256[f]);
  for(const m of MARKERS){
   const metric=data.face_mask_metrics[f][m];
   close(metric.areaEquivalentDiameterPx-data.states[f].mark[m].width,metric.diameterErrorPx,1e-10);
   assert(Math.abs(metric.diameterErrorPx)<1&&metric.centroidErrorPx.every(v=>Math.abs(v)<1));
  }
 }
});
