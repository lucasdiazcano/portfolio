import { BoxGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, RingGeometry, TorusGeometry, Vector2, Vector3, type BufferGeometry, type Material } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { benchMetrics, lensBench, lensControls, lensLines, lensSurfaces, spectralBench, traceBenchRay, type LensControls } from './lensBench';
import type { ProceduralExhibit } from './proceduralExhibits';

// Independent physical demonstration, not internals inferred from the GLB.
export function createLensOpticalExhibit():ProceduralExhibit{
  const root=new Group(),geometries=new Set<BufferGeometry>(),materials=new Set<Material>();
  const g=<T extends BufferGeometry>(geo:T)=>{geometries.add(geo);return geo;};
  const m=<T extends Material>(mat:T)=>{materials.add(mat);return mat;};
  const scale=.065, X=(x:number)=>(x-18)*scale, P=(x:number,y=0,z=0)=>new Vector3(X(x),y*scale,z*scale);
  const dark=m(new MeshStandardMaterial({color:'#182632',metalness:.77,roughness:.35,side:DoubleSide}));
  const alloy=m(new MeshStandardMaterial({color:'#728391',metalness:.88,roughness:.29,side:DoubleSide}));
  const brass=m(new MeshStandardMaterial({color:'#9b7447',metalness:.77,roughness:.32,side:DoubleSide}));
  const board=m(new MeshStandardMaterial({color:'#24515a',metalness:.48,roughness:.46}));
  const black=m(new MeshStandardMaterial({color:'#0c151d',metalness:.25,roughness:.63}));
  const glass=m(new MeshPhysicalMaterial({color:'#b0e5fc',metalness:0,roughness:.035,transparent:true,transmission:0,opacity:.42,thickness:.6,depthWrite:false,ior:lensBench.index,envMapIntensity:2.1,clearcoat:.65,clearcoatRoughness:.07}));
  const rayMat=m(new MeshBasicMaterial({color:'#ffffff',toneMapped:false,transparent:true,opacity:.83,depthWrite:false}));
  const hitMat=m(new MeshBasicMaterial({color:'#ffffff',toneMapped:false}));
  const box=(parent:Group,w:number,h:number,d:number,pos:Vector3,mat:Material)=>{const o=new Mesh(g(new RoundedBoxGeometry(w*scale,h*scale,d*scale,2,Math.min(w,h,d)*scale*.16)),mat);o.position.copy(pos);parent.add(o);return o;};
  const ring=(x:number,inner:number,outer:number,mat:Material,start=0,len=Math.PI*2)=>{
    const o=new Mesh(g(new RingGeometry(inner*scale,outer*scale,64,1,start,len)),mat);
    o.rotation.y=Math.PI/2;o.position.copy(P(x));root.add(o);return o;
  };
  const torus=(x:number,r:number,tube:number,mat:Material)=>{
    const o=new Mesh(g(new TorusGeometry(r*scale,tube*scale,8,64)),mat);o.rotation.y=Math.PI/2;o.position.copy(P(x));root.add(o);return o;
  };
  // Real lens revolved from two spherical surfaces, coincident with optical model.
  const vertices:Vector2[]=[];
  for(let i=0;i<=32;i++){const h=lensBench.clearRadius*i/32;vertices.push(new Vector2(h*scale,lensSurfaces(h)[0]*scale));}
  for(let i=32;i>=0;i--){const h=lensBench.clearRadius*i/32;vertices.push(new Vector2(h*scale,lensSurfaces(h)[1]*scale));}
  const lens=new Mesh(g(new LatheGeometry(vertices,80)),glass);
  lens.rotation.z=-Math.PI/2;lens.position.copy(P(0));lens.renderOrder=3;root.add(lens);
  // Open lower half of a machined barrel; lens remains visible from the front and side.
  const shell=new Mesh(g(new CylinderGeometry(18*scale,18*scale,23*scale,64,1,true,0,Math.PI)),dark);
  shell.rotation.z=-Math.PI/2;shell.position.copy(P(3));root.add(shell);
  // Thick lower cutaway shell with a visible machined lip and saddle.
  const innerShell=new Mesh(g(new CylinderGeometry(16.6*scale,16.6*scale,23*scale,64,1,true,0,Math.PI)),black);
  innerShell.rotation.z=-Math.PI/2;innerShell.position.copy(P(3));root.add(innerShell);
  for(const z of [-17.3,17.3])box(root,23,1.1,1.5,P(3,0,z),alloy);
  for(const x of [-7,10]){box(root,3.7,5,7,P(x,-16.5,0),dark);box(root,6,1.2,16,P(x,-19,0),alloy);}
  torus(0,15.5,.65,alloy);torus(10,15.5,.65,alloy);torus(-7,18,.55,brass);
  ring(-7,15.3,18.1,alloy);ring(13,15.3,18.1,alloy);
  // Repeated machining detail batched rather than one draw for every feature.
  const ribs=new InstancedMesh(g(new BoxGeometry(1.25*scale,1.3*scale,3.2*scale)),dark,24);
  const dummy=new Object3D();
  for(let i=0;i<24;i++){const a=Math.PI+i/23*Math.PI;dummy.position.copy(P(-3,18*Math.sin(a),18*Math.cos(a)));dummy.rotation.set(a,0,0);dummy.updateMatrix();ribs.setMatrixAt(i,dummy.matrix);}root.add(ribs);
  // Adjustable idealized circular iris, a separate aperture stop just before the glass.
  const iris=new Group();iris.position.copy(P(-.6));root.add(iris);
  const irisMat=m(new MeshStandardMaterial({color:'#3b4750',metalness:.83,roughness:.48,side:DoubleSide}));
  const irisG=g(new RingGeometry(3*scale,15*scale,64));const irisMesh=new Mesh(irisG,irisMat);irisMesh.rotation.y=Math.PI/2;iris.add(irisMesh);
  const irisPos=irisG.getAttribute('position');
  // Rails & sensor carrier, metallic fasteners and pixel plane.
  box(root,105,3.5,37,P(20,-21,0),dark);box(root,105,.7,35,P(20,-18.9,0),alloy);
  for(const z of [-15,15]){box(root,103,1.7,2,P(20,-17.6,z),brass);}
  const sensor=new Group();root.add(sensor);
  box(sensor,2,27,34,new Vector3(),dark);box(sensor,.8,24,30,new Vector3(-1.2*scale,0,0),board);
  box(sensor,.65,18,24,new Vector3(-1.75*scale,0,0),brass);
  const plate=new Mesh(g(new PlaneGeometry(22*scale,16*scale)),m(new MeshPhysicalMaterial({color:'#374d74',metalness:.32,roughness:.23,clearcoat:1,side:DoubleSide})));
  plate.rotation.y=-Math.PI/2;plate.position.x=-2.12*scale;sensor.add(plate);
  // Sensor sampling grid only as a non-metrological visual surface reference.
  const pixelGrid=new InstancedMesh(g(new BoxGeometry(.035*scale,.22*scale,2.0*scale)),alloy,32);
  for(let i=0;i<32;i++){dummy.position.set(-2.16*scale,(-7.6+(i%16)*1.0)*scale,((i<16)?-7:7)*scale);dummy.rotation.set(0,0,0);dummy.updateMatrix();pixelGrid.setMatrixAt(i,dummy.matrix);}sensor.add(pixelGrid);
  box(root,3.2,34,35,P(lensBench.source-1.6,0,0),black);
  const emitter=new Mesh(g(new CylinderGeometry(15*scale,15*scale,.26*scale,64)),m(new MeshStandardMaterial({color:'#163b52',emissive:'#0b3048',emissiveIntensity:.75,metalness:.5,roughness:.4})));
  emitter.rotation.z=-Math.PI/2;emitter.position.copy(P(lensBench.source-.1));root.add(emitter);
  ring(lensBench.source+.06,15.1,16.6,alloy);
  // Four recessed housing bolts, drawn together.
  const boltGeo=g(new CylinderGeometry(.78*scale,.78*scale,.62*scale,8));
  const bolts=new InstancedMesh(boltGeo,brass,4);
  for(let i=0;i<4;i++){
    const y=i%2===0?-15:15,z=i<2?-15:15;
    dummy.position.copy(P(lensBench.source+.24,y,z));dummy.rotation.set(0,0,-Math.PI/2);dummy.updateMatrix();bolts.setMatrixAt(i,dummy.matrix);
  }
  // Only emitter's four instances are fixed; sensor screws follow the sensor group.
  root.add(bolts);
  const sensorBolts=new InstancedMesh(boltGeo,brass,4);
  for(let i=0;i<4;i++){dummy.position.set(-2.22*scale,(i%2===0?-11:11)*scale,(i<2?-14:14)*scale);dummy.updateMatrix();sensorBolts.setMatrixAt(i,dummy.matrix);}sensor.add(sensorBolts);
  box(sensor,6.5,3.4,29,new Vector3(1.5*scale,-16.5*scale,0),alloy);
  // 13 rays in the visible section, 3 segments each; each path bends only at the spherical interfaces.
  const rays=new InstancedMesh(g(new CylinderGeometry(.013,.013,1,8,1)),rayMat,117);
  rays.instanceMatrix.setUsage(DynamicDrawUsage);rays.frustumCulled=false;rays.renderOrder=4;root.add(rays);
  const spots=new InstancedMesh(g(new CylinderGeometry(.020,.020,.013,12)),hitMat,144);
  spots.instanceMatrix.setUsage(DynamicDrawUsage);spots.frustumCulled=false;root.add(spots);
  const matrix=new Matrix4(),quat=new Quaternion(),v=new Vector3(),mid=new Vector3(),s=new Vector3(),up=new Vector3(0,1,0);
  function segment(a:Vector3,b:Vector3,index:number){v.subVectors(b,a);const l=v.length();quat.setFromUnitVectors(up,v.normalize());mid.addVectors(a,b).multiplyScalar(.5);s.set(1,l,1);matrix.compose(mid,quat,s);rays.setMatrixAt(index,matrix);}
  let last='',disposed=false;
  const set=(c:LensControls)=>{
    if(disposed)return;
    const {aperture,sensor:distance}=lensControls(c.aperture,c.sensor);
    const spectral=c.spectral===true;const tag=aperture+':'+distance+':'+spectral;if(tag===last)return;last=tag;
    sensor.position.copy(P(lensBench.thickness+distance+2.16));
    // RingGeometry uses two consecutive rings; alter only inner ring, leave outer fixed.
    for(let i=0;i<irisPos.count;i++){const x=irisPos.getX(i),y=irisPos.getY(i),r=Math.hypot(x,y);if(i<=64){const a=Math.atan2(y,x),d=aperture*scale;irisPos.setXYZ(i,Math.cos(a)*d,Math.sin(a)*d,0);}else if(r===0){irisPos.setXYZ(i,0,15*scale,0);}}
    irisPos.needsUpdate=true;
    const bands=spectral?lensLines:[{index:lensBench.index,color:'#86ddff'}];
    rays.count=bands.length*39;
    for(const [band,line] of bands.entries()){
      const tint=new Color(line.color),az=spectral?(band-1)*Math.PI/5:0;
      for(let i=0;i<13;i++){
        const ray=traceBenchRay(aperture*(i-6)/6,distance,line.index);
        // Rotational symmetry: each band is sampled in a distinct meridional plane.
        const path=[ray.start,ray.entry,ray.exit,ray.end].map(([x,y])=>P(x,y*Math.cos(az),y*Math.sin(az)));
        for(let j=0;j<3;j++){const idx=band*39+i*3+j;segment(path[j],path[j+1],idx);rays.setColorAt(idx,tint);}
      }
    }
    rays.instanceMatrix.needsUpdate=true;if(rays.instanceColor)rays.instanceColor.needsUpdate=true;
    const impacts=spectral?spectralBench(aperture,distance).spots:benchMetrics(aperture,distance).spots.map(p=>({...p,color:'#f4cb88'}));
    spots.count=impacts.length;
    impacts.forEach((p,i)=>{dummy.position.copy(P(lensBench.thickness+distance-.03,p.y,p.z));dummy.rotation.set(0,0,Math.PI/2);dummy.updateMatrix();spots.setMatrixAt(i,dummy.matrix);spots.setColorAt(i,new Color(p.color));});
    spots.instanceMatrix.needsUpdate=true;if(spots.instanceColor)spots.instanceColor.needsUpdate=true;
  };
  set({aperture:12,sensor:48});
  return {root,parts:[],update:()=>{},setLensControls:set,dispose:()=>{if(disposed)return;disposed=true;geometries.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());ribs.dispose();rays.dispose();pixelGrid.dispose();spots.dispose();bolts.dispose();sensorBolts.dispose();}};
}
