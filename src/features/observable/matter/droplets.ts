import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Group, InstancedMesh, Mesh, MeshPhysicalMaterial, Object3D, Points, ShaderMaterial, SphereGeometry,
  Vector3,
} from 'three';
import { seededMatter, smoothMatter } from './cycle';

export function createMatterDroplets(origin=new Vector3(.22,.12,0)){
  const root=new Group();
  const rng=seededMatter(0xa442d3);
  const count=116, dustCount=540;
  const specs=Array.from({length:dustCount},(_,i)=>{
    const angle=rng()*Math.PI*2;
    return {x:Math.cos(angle),y:Math.sin(angle),lift:(rng()-.38)*1.45,z:(rng()-.5)*1.1,
      speed:.26+rng()*.68,lag:rng()*.57,grain:i<count?.018+Math.pow(rng(),2)*.07:.009+rng()*.026,
      wave:rng()*7,hot:rng()>.53};
  });
  const sphere=new SphereGeometry(1,10,7);
  const water=new MeshPhysicalMaterial({color:'#d0f0ff',metalness:.37,roughness:.14,clearcoat:.92,
    clearcoatRoughness:.085,ior:1.43,iridescence:.66,iridescenceThicknessRange:[112,276],
    emissive:'#18103a',emissiveIntensity:.18});
  const bits=new InstancedMesh(sphere,water,count);
  bits.instanceMatrix.setUsage(DynamicDrawUsage);bits.frustumCulled=false;
  root.add(bits);
  for(let i=0;i<count;i++)bits.setColorAt(i,new Color(specs[i].hot?'#e6aeb7':'#a7dcee'));
  const pos=new Float32BufferAttribute(new Float32Array(dustCount*3),3).setUsage(DynamicDrawUsage);
  const geo=new BufferGeometry();
  geo.setAttribute('position',pos);
  geo.setAttribute('aSize',new Float32BufferAttribute(specs.map(x=>x.grain),1));
  geo.setAttribute('aHot',new Float32BufferAttribute(specs.map(x=>Number(x.hot)),1));
  const m=new ShaderMaterial({
    transparent:true,depthWrite:false,blending:AdditiveBlending,
    uniforms:{uFade:{value:0},uViewport:{value:540}},
    vertexShader:`attribute float aHot; attribute float aSize; varying float hot;
      uniform float uViewport;
      void main(){hot=aHot;vec4 p=modelViewMatrix*vec4(position,1.);
      gl_PointSize=clamp(aSize*uViewport/max(1.,-p.z),1.,5.);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float hot;uniform float uFade;
      void main(){float r=length(gl_PointCoord-.5);float a=pow(max(0.,1.-2.*r),1.07)*uFade;
      if(a<.008)discard;
      gl_FragColor=vec4(mix(vec3(.12,.86,1.),vec3(1.,.43,.17),hot),a);
      #include <colorspace_fragment>
      }`,
  });
  const dust=new Points(geo,m);dust.frustumCulled=false;
  root.add(dust);
  // Temporary liquid ligaments connect individual beads to the moving film
  // lip. The centerline pinches and is removed only after the bead detaches.
  const strands=5, runs=13, data=new Float32BufferAttribute(new Float32Array(strands*runs*18),3).setUsage(DynamicDrawUsage);
  const linksGeo=new BufferGeometry();linksGeo.setAttribute('position',data);
  const linksMat=new MeshPhysicalMaterial({color:'#a7b5d8',metalness:.28,roughness:.18,
    clearcoat:.87,iridescence:.64,emissive:'#161131',emissiveIntensity:.35,
    transparent:true,depthWrite:false,side:DoubleSide});
  const links=new Mesh(linksGeo,linksMat);links.frustumCulled=false;links.renderOrder=5;
  root.add(links);
  const tips=Array.from({length:strands},()=>new Vector3());
  function stretchStrands(t:number,tear:number){
    const strandFade=smoothMatter((t-2.67)/.25)*(1-smoothMatter((t-3.78)/.70));
    links.visible=strandFade>.01;
    if(!links.visible)return;
    linksMat.opacity=.86*strandFade;
    const r=.02+1.48*tear*tear*(3-2*tear);
    let o=0;
    for(let j=0;j<strands;j++){
      const angle=2.43+j*.33;
      const x0=origin.x+Math.cos(angle)*1.11*r,y0=origin.y+Math.sin(angle)*.83*r;
      const tip=tips[j], bow=.12*Math.sin(j*2.45+t*1.8);
      function at(i:number,side:number){
        const u=i/runs,env=Math.sin(Math.PI*u);
        const pinch=.003+.018*env*strandFade;
        data.setXYZ(o++,x0+(tip.x-x0)*u+bow*env,
          y0+(tip.y-y0)*u-env*.10+side*pinch,
          .023+(tip.z-.023)*u-env*.18);
      }
      for(let i=0;i<runs;i++){at(i,-1);at(i,1);at(i+1,-1);at(i,1);at(i+1,1);at(i+1,-1);}
    }
    data.needsUpdate=true;linksGeo.computeVertexNormals();
  }
  const tmp=new Object3D();
  function update(t:number,amount:number,granulize:number,quality:0|1,viewport:number,tear:number){
    root.visible=amount>.003;
    if(!root.visible)return;
    const active=quality?count:68;
    const grains=quality?dustCount:250;
    bits.count=active;geo.setDrawRange(0,grains);
    const since=Math.max(0,t-2.53);
    const shed=.15+.85*smoothMatter(since*.36);
    const rotation=.29*since;
    const fade=Math.sqrt(amount);
    bits.visible=granulize<.985;
    dust.visible=granulize>.035;
    m.uniforms.uFade.value=amount*granulize*.8;
    m.uniforms.uViewport.value=viewport;
    for(let i=0;i<(dust.visible?Math.max(active,grains):active);i++){
      const p=specs[i];
      const local=Math.max(0,since-p.lag);
      const dist=p.speed*Math.tanh(local*.74)*shed;
      const x=origin.x+(p.x*.80-.31)*dist*1.39+p.x*shed*.16+Math.sin(rotation+p.wave)*dist*.33;
      const y=origin.y+p.y*(dist*.77+shed*.085)+p.lift*Math.sin(local*.59)*.39-local*.112+Math.sin(p.x*1.8)*dist*.24;
      const z=origin.z+p.z*dist*.87+Math.cos(rotation+p.wave)*dist*.23;
      if(i<strands)tips[i].set(x,y,z);
      if(dust.visible && i<grains)pos.setXYZ(i,x+Math.sin(p.wave+local)*granulize*.23,y+.18*granulize,z);
      if(bits.visible&&i<active){
        const born=smoothMatter(local/.32);
        const radius=p.grain*fade*born*(1-.93*granulize);
        tmp.position.set(x,y,z);tmp.scale.set(radius,radius*(1.1+.46*(1-born)),radius);
        tmp.rotation.z=p.wave+local*.26;tmp.updateMatrix();bits.setMatrixAt(i,tmp.matrix);
      }
    }
    if(bits.visible)bits.instanceMatrix.needsUpdate=true;
    if(dust.visible)pos.needsUpdate=true;
    stretchStrands(t,tear);
  }
  return {root,update,dispose(){sphere.dispose();water.dispose();geo.dispose();m.dispose();linksGeo.dispose();linksMat.dispose();}};
}
