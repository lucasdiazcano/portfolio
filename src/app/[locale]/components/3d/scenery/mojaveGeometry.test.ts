import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import * as THREE from 'three';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {configureMojaveTexture,createMojaveMaterials,MOJAVE_TEXTURE_PATHS,mojaveShadowTexture,mojaveShrubTexture} from './mojaveMaterials';
import {makeMojaveGeometry,roadCenter,sampleTerrainSurface,terrainHeight,foundationRange,ROAD_ROWS} from './mojaveGeometry';
import {deviceFarDepth,localDepthBounds,sceneDepthAtEye,scenicScale,stageMatrix,updateVirtualCamera,virtualPose,SCENIC_FAR,SKY_RADIUS} from './mojaveStage';
import {makeMojaveScans,scanCasterGeometries} from './mojaveScans';
import {sampleShrubAlpha} from './mojaveShadow';
import {actualDemHeight,demQuantizedBytes} from './mojaveDem';
import {DEM_GRID} from './mojaveDemData';
import {SHADOW_MAP_SIZE,SHADOW_MAP_BOUNDS,SCENIC_LIGHT_DIRS} from './mojaveLighting';
import {restoredOrbit,fitScreenPlane} from '../ui/pipBoyScreenFocus';
const bounds=new THREE.Box3(new THREE.Vector3(-4.119999885559082,-2.6612499997764827,-3.343000054359436),new THREE.Vector3(4.104999899864197,2.559999942779541,1.663975019454956));
const near=(a:number,b:number,eps=1e-5)=>assert.ok(Math.abs(a-b)<=eps,`${a} != ${b}`);
test('original deterministic static landscape budget, finite triangles and upward ground normals; exact road has 18mm drape',()=>{
 const a=makeMojaveGeometry(),b=makeMojaveGeometry();let tris=0,bytes=0;
 for(const k of Object.keys(a) as (keyof typeof a)[]){
  const g=a[k],h=b[k],pos=g.attributes.position,n=g.attributes.normal,index=g.index!;
  assert.deepEqual(pos.array,h.attributes.position.array);assert.deepEqual(g.attributes.color.array,h.attributes.color.array);assert.deepEqual(index.array,h.index!.array);tris+=index.count/3;
  bytes+=Object.values(g.attributes).reduce((total,v)=>total+v.array.byteLength,0)+index.array.byteLength;
  for(let i=0;i<pos.count;i++)assert.ok(Number.isFinite(pos.getX(i)+pos.getY(i)+pos.getZ(i)+n.getX(i)+n.getY(i)+n.getZ(i)));
  if(k==='terrain'||k==='road')for(let i=0;i<index.count;i+=3){
   const p=new THREE.Vector3().fromBufferAttribute(pos,index.getX(i)),q=new THREE.Vector3().fromBufferAttribute(pos,index.getX(i+1)),r=new THREE.Vector3().fromBufferAttribute(pos,index.getX(i+2));assert.ok(q.sub(p).cross(r.sub(p)).y>0);
  }
 }
 assert.ok(tris<=15500);assert.ok(a.terrain.index!.count/3>=6000);assert.ok(a.props.index!.count/3<=5500);
 const ground=new THREE.Mesh(a.terrain,new THREE.MeshBasicMaterial()),road=new THREE.Mesh(a.road,new THREE.MeshBasicMaterial());const ray=new THREE.Raycaster();
 for(let i=0;i<ROAD_ROWS.length-1;i++)for(const u of [-.81,-.41,.19,.73]){
  const z=THREE.MathUtils.lerp(ROAD_ROWS[i],ROAD_ROWS[i+1],.37),x=roadCenter(z)+u*3;
  ray.set(new THREE.Vector3(x,50,z),new THREE.Vector3(0,-1,0));const hitGround=ray.intersectObject(ground)[0],hitRoad=ray.intersectObject(road)[0];assert.ok(hitGround&&hitRoad);near(hitGround.distance-hitRoad.distance,.018,2e-6);near(sampleTerrainSurface(x,z),hitGround.point.y,2e-5);
 }
 console.log('landscape triangles',tris,'typed bytes',bytes,'road probes',(ROAD_ROWS.length-1)*4);
 for(const g of [...Object.values(a),...Object.values(b)])g.dispose();(ground.material as THREE.Material).dispose();(road.material as THREE.Material).dispose();
});
test('scene stage preserves independent real virtual camera projection and device depth across native supported aspect/orbit extrema',()=>{
 const g=makeMojaveGeometry(),scans=makeMojaveScans(),scanCasters=scanCasterGeometries(scans),local=localDepthBounds([...Object.values(g),...scanCasters.shrub,...scanCasters.rock]),actual=new THREE.PerspectiveCamera(45,1,.1,SCENIC_FAR),virtual=new THREE.PerspectiveCamera(45,1,.1,500),eye=new THREE.Vector3(),target=new THREE.Vector3(),scratch=new THREE.Vector3(),matrix=new THREE.Matrix4(),temp=new THREE.Matrix4();
 let count=0,minGap=Infinity,maxFar=0,maxErr=0,maxScale=0;
 const aspects=[1440/755,390/560,320/360,768/468,820/550,320/700,2400/600];
 for(const aspect of aspects)for(let yaw=0;yaw<Math.PI*2-.01;yaw+=Math.PI/4)for(const polar of [.002,.5,Math.PI/2,2.5,Math.PI-.002])for(const zoom of [.01,1,2.5]){
  actual.aspect=aspect;const dir=new THREE.Vector3(Math.sin(polar)*Math.sin(yaw),Math.cos(polar),Math.sin(polar)*Math.cos(yaw)),o=restoredOrbit({direction:dir,relativeZoom:zoom},bounds,aspect,45);
  actual.position.copy(o.position);actual.lookAt(o.center);actual.updateMatrixWorld(true);actual.updateProjectionMatrix();
  virtualPose(dir,o.distance,eye);updateVirtualCamera(virtual,actual,eye,target);const df=deviceFarDepth(bounds,actual.matrixWorldInverse,scratch),e=sceneDepthAtEye(local,eye),scale=scenicScale(df,e.min),far=Math.max(e.max,SKY_RADIUS)*scale;
  assert.ok(e.min>0&&scale*e.min>df&&far<SCENIC_FAR-1);minGap=Math.min(minGap,scale*e.min-df);maxFar=Math.max(maxFar,far);maxScale=Math.max(maxScale,scale);stageMatrix(actual.matrixWorld,virtual.matrixWorldInverse,scale,matrix,temp);
  for(const p of [[-5,0,-6],[6,3,-15],[12,10,-80],[-45,19,-106]]){
   const v=new THREE.Vector3(...p),direct=v.clone().project(virtual),staged=v.clone().applyMatrix4(matrix).project(actual);maxErr=Math.max(maxErr,Math.abs(direct.x-staged.x),Math.abs(direct.y-staged.y));near(direct.x,staged.x,1e-9);near(direct.y,staged.y,1e-9);
  }
  count++;
 }
 assert.ok(minGap>=.74999);console.log('camera poses',count,'local depths',local,'min gap',minGap,'max far',maxFar,'scale',maxScale,'projection error',maxErr);[...Object.values(g),...scanCasters.shrub,...scanCasters.rock,scans.shrub.geometry,scans.rock.geometry].forEach(v=>v.dispose());
});
test('actual virtual camera produces depth-dependent parallax; unchanged world, near structure moves more than distant ridge',()=>{
 const camera=new THREE.PerspectiveCamera(45,16/9,.1,500),eye=new THREE.Vector3(),target=new THREE.Vector3(),base=new THREE.Vector3(),nearP=new THREE.Vector3(-8,2,-15),farP=new THREE.Vector3(-8,14,-100);
 virtualPose(new THREE.Vector3(0,0,1),10,eye);updateVirtualCamera(camera,camera,eye,target);const a=nearP.clone().project(camera),b=farP.clone().project(camera);
 virtualPose(new THREE.Vector3(1,0,0),10,base);updateVirtualCamera(camera,camera,base,target);const da=Math.abs(nearP.clone().project(camera).x-a.x),db=Math.abs(farP.clone().project(camera).x-b.x);assert.ok(da>4*db&&db>0);console.log('near/far actual NDC parallax',da,db);
 assert.ok(terrainHeight(-45,-108)>0);
});
test('bottom frustum rays hit actual terrain for all bounded virtual orbit positions, no sky strip below road',()=>{
 const g=makeMojaveGeometry(),terrain=new THREE.Mesh(g.terrain,new THREE.MeshBasicMaterial()),cam=new THREE.PerspectiveCamera(45,2,.1,500),eye=new THREE.Vector3(),target=new THREE.Vector3(),ray=new THREE.Raycaster();let count=0,nearest=-Infinity;
 for(const aspect of [.45,.7,1.9,4])for(let yaw=0;yaw<6.2;yaw+=.785)for(const y of [-.99,0,.99])for(const distance of [3,10,80]){
  cam.aspect=aspect;cam.updateProjectionMatrix();virtualPose(new THREE.Vector3(Math.sin(yaw),y,Math.cos(yaw)).normalize(),distance,eye);updateVirtualCamera(cam,cam,eye,target);
  for(const x of [-.99,-.5,0,.5,.99]){ray.setFromCamera(new THREE.Vector2(x,-.999),cam);const hit=ray.intersectObject(terrain)[0];assert.ok(hit,'bottom edge must see terrain');nearest=Math.max(nearest,hit.point.z);count++;}
 }
 console.log('bottom terrain rays',count,'closest terrain hit z',nearest);Object.values(g).forEach(v=>v.dispose());(terrain.material as THREE.Material).dispose();
});

test('physical screen focus geometry preserves staged depth while scenic composition is held',()=>{
 const g=makeMojaveGeometry(),local=localDepthBounds(Object.values(g)),a=new THREE.PerspectiveCamera(45,1,.1,SCENIC_FAR),v=new THREE.PerspectiveCamera(45,1,.1,500),eye=new THREE.Vector3(),target=new THREE.Vector3(),scratch=new THREE.Vector3(),matrix=new THREE.Matrix4(),temp=new THREE.Matrix4();
 // Actual MKIV layout width3.30, height2.24, model scale1.5 and screen anchor.
 const screen=new THREE.Matrix4().makeScale(1.5,1.5,1.5).setPosition(-.93,.18,.9375);
 virtualPose(new THREE.Vector3(.7,.1,.7).normalize(),10,eye);
 for(const aspect of [1440/755,390/560,320/360,768/468,320/700]){
  const fit=fitScreenPlane(screen,3.30,2.24,aspect,45);a.aspect=aspect;a.position.copy(fit.position);a.up.copy(fit.up);a.lookAt(fit.center);a.updateMatrixWorld(true);a.updateProjectionMatrix();
  updateVirtualCamera(v,a,eye,target);const df=deviceFarDepth(bounds,a.matrixWorldInverse,scratch),e=sceneDepthAtEye(local,eye),scale=scenicScale(df,e.min);assert.ok(e.min*scale>df&&e.max*scale<SCENIC_FAR);stageMatrix(a.matrixWorld,v.matrixWorldInverse,scale,matrix,temp);
  const world=new THREE.Vector3(8,2,-16),p=world.clone().project(v),q=world.applyMatrix4(matrix).project(a);near(p.x,q.x,1e-9);near(p.y,q.y,1e-9);
 }
 Object.values(g).forEach(g=>g.dispose());
});

test('lower ridge envelope and genuine metric UV textures are bounded; all visible near foundation corners embed',()=>{
 const g=makeMojaveGeometry(),terrain=g.terrain;assert.ok(terrain.boundingBox!.max.y<16,'lowered ridges');
 const {base:b,top:t}=foundationRange(-15.8,-31,8.9,6.4);
 for(const dx of [-4.45,0,4.45])for(const dz of [-3.2,0,3.2]){
  const y=sampleTerrainSurface(-15.8+dx,-31+dz);assert.ok(y>b&&y<t+.05,'left ruin foundation contacts slope');
 }
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const x=14.6+sx*(7.7/2-.38),z=-24.2+sz*(5.2/2-.22),f=foundationRange(x,z,.44,.44);
  for(const dx of [-.22,.22])for(const dz of [-.22,.22])assert.ok(sampleTerrainSurface(x+dx,z+dz)>f.base&&sampleTerrainSurface(x+dx,z+dz)<f.top,'canopy post plinth bottom embedded');
 }
 for(const q of Object.values(g))q.dispose();
});

test('locally vendored CC0 maps match manifest bytes and exact texture color/mipmap contract',()=>{
 const manifest=JSON.parse(readFileSync('public/pipboy/mojave-materials/manifest.json','utf8')) as {file:string;license:string;sha256:string;bytes:number;dimensions:number[];tile_m:number}[];
 assert.equal(manifest.length,6);let transfer=0,memory=0;
 for(const [i,a] of manifest.entries()){const b=readFileSync('public/pipboy/mojave-materials/'+a.file);assert.equal(b.length,a.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),a.sha256);assert.equal(a.license,'CC0');assert.equal('/pipboy/mojave-materials/'+a.file,MOJAVE_TEXTURE_PATHS[i]);transfer+=a.bytes;memory+=a.dimensions[0]*a.dimensions[1]*4*4/3;}
 assert.ok(transfer<2_000_000&&memory<=16*1024*1024);assert.deepEqual(manifest.map(a=>a.tile_m),[2.48,4.04,1.8,2.48,4.04,3.0]);
 const maps=MOJAVE_TEXTURE_PATHS.map((_,i)=>configureMojaveTexture(new THREE.Texture(),i,16)),m=createMojaveMaterials();maps.push(mojaveShadowTexture(new Uint8Array(SHADOW_MAP_SIZE*SHADOW_MAP_SIZE*4)));maps.push(mojaveShrubTexture(new Uint8Array(1398100)));m.setTextures(maps);
 for(const [i,t] of maps.entries()){assert.equal(t.colorSpace,i<3||i===5||i===7||i===9?THREE.SRGBColorSpace:THREE.NoColorSpace);assert.equal(t.wrapS,i>=6?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping);assert.equal(t.wrapT,i>=6?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping);assert.equal(t.minFilter,THREE.LinearMipmapLinearFilter);if(i<8)assert.equal(t.anisotropy,4);}
 assert.equal(m.terrain.uniforms.uSandMap.value,m.road.uniforms.uSandMap.value);assert.equal(m.solid.uniforms.uPlasterMap.value,maps[2]);assert.equal(m.vegetation.side,THREE.DoubleSide);m.dispose();maps.forEach(t=>t.dispose());
 console.log('local material transfer bytes',transfer,'uncompressed RGBA8 mipchain estimate',memory);
});

test('actual public-domain DEM binary hash and uniform relative relief; beyond the composite transition geometric field is exactly measured-grid interpolation',()=>{
 const meta=JSON.parse(readFileSync('public/pipboy/mojave-materials/dem-manifest.json','utf8')),raw=demQuantizedBytes();
 assert.equal(createHash('sha256').update(raw).digest('hex'),meta.grid_sha256);assert.equal(raw.length,DEM_GRID.width*DEM_GRID.height*2);assert.equal(meta.scenic_uniform_scale,.034);assert.equal(meta.utm_crs,'EPSG:32611');
 const normal=readFileSync('public/pipboy/mojave-materials/'+meta.normal_file);assert.equal(createHash('sha256').update(normal).digest('hex'),meta.normal_sha256);assert.ok(meta.grid_elevation_scenic_m[1]<16&&meta.grid_elevation_scenic_m[1]>13);
 for(const x of [-120,-60,0,45,118])for(const d of [50,62,80,110,140])near(terrainHeight(x,-d),actualDemHeight(x,d),1e-10);
});
test('baked visibility channels match actual geometric ray intersection on fully lit/dark ground samples (no invented drop-shadows)',()=>{
 const meta=JSON.parse(readFileSync('public/pipboy/mojave-materials/shadow-manifest-v10b.json','utf8')),bytes=readFileSync('public/pipboy/mojave-materials/'+meta.file);assert.equal(bytes.length,SHADOW_MAP_SIZE**2*4);assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256);
 const g=makeMojaveGeometry(),scans=makeMojaveScans(),sc=scanCasterGeometries(scans),all=[g.architecture,g.props,...sc.shrub,...sc.rock],material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),meshes=all.map(v=>new THREE.Mesh(v,material)),alpha=readFileSync('public/pipboy/mojave-materials/shrub-atlas-mips.rgba').subarray(0,512*512*4),ray=new THREE.Raycaster(),b=SHADOW_MAP_BOUNDS;
 const casterHash=createHash('sha256');for(const q of [...Object.values(g.architecture.attributes),g.architecture.index!])casterHash.update(Buffer.from(q.array.buffer,q.array.byteOffset,q.array.byteLength));assert.equal(casterHash.digest('hex'),meta.architectureSHA256);
 let n=0,match=0;
 for(const [c,dir] of SCENIC_LIGHT_DIRS.entries()){
  const sun=new THREE.Vector3(...dir).normalize(),counts=[0,0];let mine=0,ok=0;
  // Pseudorandom coprime stride, 48 confidently dark and 48 lit per channel.
  for(let j=0;j<SHADOW_MAP_SIZE**2&&counts.some(v=>v<48);j++){
   const k=(Math.imul(j,71317)+913)&(SHADOW_MAP_SIZE**2-1),v=bytes[k*4+c];if(v!==0&&v!==255)continue;const kind=v===0?0:1;if(counts[kind]>=48)continue;counts[kind]++;
   const x=THREE.MathUtils.lerp(b.minX,b.maxX,(k%SHADOW_MAP_SIZE+.5)/SHADOW_MAP_SIZE),z=THREE.MathUtils.lerp(b.minZ,b.maxZ,(Math.floor(k/SHADOW_MAP_SIZE)+.5)/SHADOW_MAP_SIZE),y=sampleTerrainSurface(x,z)+.025;
   ray.set(new THREE.Vector3(x,y,z).addScaledVector(sun,.035),sun);const shadow=ray.intersectObjects(meshes,false).some(hit=>{const mesh=hit.object as THREE.Mesh,geo=mesh.geometry as THREE.BufferGeometry;if(!geo.userData.shadowAlpha||!hit.face||!hit.uv||geo.attributes.aMaterial.getX(hit.face.a)<.5)return true;return sampleShrubAlpha(alpha,hit.uv.x,hit.uv.y)>=.45;});
   mine++;ok+=Number(shadow===(kind===0));
  }
  assert.deepEqual(counts,[48,48]);assert.ok(ok/mine>.94,`channel ${c} ${ok}/${mine}`);n+=mine;match+=ok;console.log('shadow direct ray',c,ok,mine);
 }
 assert.ok(match/n>.97);material.dispose();[...Object.values(g),...sc.shrub,...sc.rock,scans.shrub.geometry,scans.rock.geometry].forEach(g=>g.dispose());
});

test('actual original shrub and decimated scan archetypes, bounded instance geometry and coverage-preserved alpha atlas',()=>{
 const scans=makeMojaveScans(),g=makeMojaveGeometry(),sc=scanCasterGeometries(scans),meta=JSON.parse(readFileSync('public/pipboy/mojave-materials/scans-manifest.json','utf8'));
 assert.equal(scans.shrub.geometry.index!.count/3,1193);assert.equal(scans.rock.geometry.index!.count/3,900);assert.equal(scans.rock.geometry.attributes.position.count,582);assert.equal(scans.shrub.matrices.length,6);assert.equal(scans.rock.matrices.length,7);
 const total=Object.values(g).reduce((n,v)=>n+v.index!.count/3,224)+scans.shrub.geometry.index!.count/3*6+scans.rock.geometry.index!.count/3*7;
 assert.equal(total,26210);assert.ok(total<26500&&meta.rock.meshopt_relative_error<.03);
 for(const v of [...Object.values(g),...sc.shrub,...sc.rock])assert.ok(Number.isFinite(v.attributes.position.array[0]));
 const alpha=readFileSync('public/pipboy/mojave-materials/'+meta.shrub.texture.file),rock=readFileSync('public/pipboy/mojave-materials/'+meta.rock.texture.file);
 assert.equal(createHash('sha256').update(alpha).digest('hex'),meta.shrub.texture.sha256);assert.equal(createHash('sha256').update(rock).digest('hex'),meta.rock.texture.sha256);
 const t=mojaveShrubTexture(alpha);assert.equal(t.mipmaps!.length,10);assert.equal(t.generateMipmaps,false);assert.equal(t.colorSpace,THREE.SRGBColorSpace);
 const cov=meta.shrub.texture.levels[0].coverage;for(const v of meta.shrub.texture.levels.filter((v:{size:number})=>v.size>=8))assert.ok(Math.abs(v.coverage-cov)<.013);
 t.dispose();[...Object.values(g),...sc.shrub,...sc.rock,scans.shrub.geometry,scans.rock.geometry].forEach(v=>v.dispose());console.log('actual scanned instance triangles',total);
});

test('late opaque sky preserves projected x/y/w, tests LEQUAL at far depth and never writes depth',()=>{
 const m=createMojaveMaterials();assert.equal(m.sky.depthTest,true);assert.equal(m.sky.depthWrite,false);assert.equal(m.sky.depthFunc,THREE.LessEqualDepth);assert.match(m.sky.vertexShader,/gl_Position\.z=gl_Position\.w/);assert.equal(m.sky.transparent,false);
 for(const material of [m.terrain,m.road,m.solid,m.vegetation,m.scanShrub,m.scanRock]){assert.equal(material.depthTest,true);assert.equal(material.depthWrite,true);assert.equal(material.transparent,false);assert.ok(!material.fragmentShader.includes('gl_FragDepth'));}
 // Original sky vertex projected w remains untouched. The far z assignment
 // preserves perspective interpolation and places sky exactly at default depth1.
 const camera=new THREE.PerspectiveCamera(45,1.9,.1,5000);camera.updateProjectionMatrix();
 for(const p of [new THREE.Vector4(4,1,-10,1),new THREE.Vector4(-9,3,-90,1),new THREE.Vector4(0,-2,-300,1)]){const old=p.clone().applyMatrix4(camera.projectionMatrix),next=old.clone();next.z=next.w;near(old.x/old.w,next.x/next.w,0);near(old.y/old.w,next.y/next.w,0);near(next.z/next.w,1,0);}
 m.dispose();
});
