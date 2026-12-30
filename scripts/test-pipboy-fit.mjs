import assert from 'node:assert/strict';
import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { fitPipBoyDistance } from '../src/app/[locale]/components/3d/ui/pipBoyCameraFit.ts';

let state=4871;
const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
let worst=0, tight=0;
for(let i=0;i<1000;i++){
  const center=new Vector3(...Array.from({length:3},()=>20*(rand()-.5)));
  const half=new Vector3(...Array.from({length:3},()=>.05+4*rand()));
  const box=new Box3(center.clone().sub(half),center.clone().add(half));
  const direction=new Vector3(2*rand()-1,2*rand()-1,2*rand()-1).normalize();
  const aspect=.25+3*rand(), fov=25+40*rand();
  const dist=fitPipBoyDistance(box,direction,new Vector3(0,1,0),aspect,fov);
  const camera=new PerspectiveCamera(fov,aspect,.001,1000);
  camera.position.copy(center).addScaledVector(direction,dist);
  camera.lookAt(center);camera.updateMatrixWorld(true);
  let max=0;
  for(const x of [box.min.x,box.max.x])
    for(const y of [box.min.y,box.max.y])
      for(const z of [box.min.z,box.max.z]){
        const point=new Vector3(x,y,z).project(camera);
        max=Math.max(max,Math.abs(point.x),Math.abs(point.y));
        assert.ok(point.z>=-1 && point.z<=1);
      }
  assert.ok(max<=.88+1e-10);
  worst=Math.max(worst,max);tight=Math.max(tight,Math.abs(max-.88));
}
const actual=new Box3(new Vector3(-3.9,-3.1,-.8),new Vector3(3.9,3.1,.8));
const front=new Vector3(0,0,1), up=new Vector3(0,1,0);
assert.ok(fitPipBoyDistance(actual,front,up,390/690,45)>8);
assert.ok(fitPipBoyDistance(actual,front,up,1440/700,45)<fitPipBoyDistance(actual,front,up,390/690,45));
assert.throws(()=>fitPipBoyDistance(new Box3(),front,up,1,45));
console.log(JSON.stringify({cases:1000,projectedCorners:8000,maxNdc:worst,maxTightError:tight}));
