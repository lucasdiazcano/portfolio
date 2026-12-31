/* eslint-disable @typescript-eslint/no-require-imports -- projection reference fixture */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),THREE=require('three');
const src=path.join(__dirname,'../../src/app/[locale]/components/3d/effects/rainStreak.ts'),mod={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(src,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:mod,exports:mod.exports});
const {RAIN_STREAK:c,rainVertex,rainFragment}=mod.exports;
const project=(camera,v,w,h)=>{const p=v.clone().project(camera);return new THREE.Vector2(p.x*w/2,p.y*h/2)};
function shape(camera,head,velocity,w,h,dpr){
 const tail=head.clone().add(new THREE.Vector3(0,velocity*c.shutter,0)),a=project(camera,head,w,h),b=project(camera,tail,w,h),delta=b.clone().sub(a),full=delta.length(),axis=full>1e-4?delta.clone().normalize():new THREE.Vector2(0,1),depth=-head.clone().applyMatrix4(camera.matrixWorldInverse).z;
 const d=c.diameter*Math.abs(camera.projectionMatrix.elements[5])*h/(2*Math.max(depth,.05)),width=Math.max(.85*dpr,Math.min(2.2*dpr,d)),len=Math.min(full,Math.max(0,c.maxCssPixels*dpr-width-2)),size=Math.ceil(Math.min(c.maxCssPixels*dpr,len+width+2)),energy=Math.min(1,d/width)*Math.min(1,d/(len+width));return{a,b,axis,full,len,size,width,energy,center:a.clone().addScaledVector(axis,len/2)};
}
test('project actual velocity direction, shutter scaling, distance and perspective invariants',()=>{
 for(const [w,h,dpr] of [[1000,700,1],[780,1688,2],[320,640,1]]){
  const cam=new THREE.PerspectiveCamera(45,w/h,.1,5000);cam.position.set(0,1,12);cam.lookAt(0,0,0);cam.updateMatrixWorld();
  for(const head of [new THREE.Vector3(0,0,0),new THREE.Vector3(3,-1,2),new THREE.Vector3(-2,2,-3)]){
   const s=shape(cam,head,8,w,h,dpr),f=shape(cam,head,15,w,h,dpr);
   assert.ok(f.full>s.full);assert.ok(s.axis.dot(s.b.clone().sub(s.a).normalize())>1-1e-12);assert.ok(s.center.distanceTo(s.a.clone().add(s.b).multiplyScalar(.5))<1e-10);
   for(const a of [s,f]){assert.ok(a.size>=1&&a.size<=c.maxCssPixels*dpr);assert.ok(a.energy>=0&&a.energy<=1);assert.ok(a.width>=.85*dpr)}
   assert.ok(f.energy<=s.energy+1e-12);
  }
  const near=shape(cam,new THREE.Vector3(0,0,5),12,w,h,dpr),far=shape(cam,new THREE.Vector3(0,0,-8),12,w,h,dpr);assert.ok(near.full>far.full);
 }
});
test('shader uses actual projected velocity, soft capsule discard and no square edge or texture',()=>{
 assert.match(rainVertex,/position\+vec3\(0\.,aVelocity\*uShutter\*uIntensity,0\.\)/);assert.match(rainVertex,/tail\.xy\/tail\.w-head\.xy\/head\.w/);assert.match(rainFragment,/distanceToSegment/);assert.match(rainFragment,/if\(alpha<\.002\)discard/);assert.doesNotMatch(rainFragment,/sampler2D|texture2D/);assert.match(rainVertex,/diamPx\/max\(vLength\+width/);
});
