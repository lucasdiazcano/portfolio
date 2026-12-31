/* eslint-disable @typescript-eslint/no-require-imports -- isolated source contract witness */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),THREE=require('three');
const root=path.resolve(__dirname,'../..'),src=path.join(root,'src/app/[locale]/components/3d/effects/Rain.tsx');
const configFile=path.join(root,'src/app/[locale]/components/3d/config/screenConfig.ts');
const compile=p=>ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
function load(file,imports){const mod={exports:{}};vm.runInNewContext(compile(file),{module:mod,exports:mod.exports,require:id=>{assert.ok(id in imports,'unexpected import '+id);return imports[id]},Float32Array,Math});return mod.exports;}
const {RAIN_CONFIG}=load(configFile,{'../models/mkIVLayout':{MKIV_LAYOUT:{screen:{}}}});
function specimen(){
 const refs=[],memos=[];let r=0,m=0,frame;
 const React={useEffect(){},useRef(v){return refs[r++]??=( {current:v});},useMemo(fn){return memos[m++]??=fn();}};
 const JSX={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
 const shader=load(path.join(path.dirname(src),'rainStreak.ts'),{});
 const {default:Rain}=load(src,{'react':React,'react/jsx-runtime':JSX,'@react-three/fiber':{useFrame:f=>frame=f,useThree:f=>f({gl:{domElement:{width:1000,height:700},getPixelRatio:()=>1}})},three:THREE,'../config':{RAIN_CONFIG},'./rainStreak':shader});
 const render=intensity=>{r=0;m=0;return Rain({intensity})};
 const initial=render(0),g=initial.props.children[0],a=g.props.children[0],geom=new THREE.BufferGeometry(),attr=new THREE.BufferAttribute(...a.props.args);
 attr.setUsage(a.props.usage);geom.setAttribute('position',attr);geom.boundingBox=g.props.boundingBox;geom.boundingSphere=g.props.boundingSphere;g.props.ref.current=geom;const mat=initial.props.children[1];mat.props.ref.current=new THREE.ShaderMaterial({uniforms:mat.props.uniforms,vertexShader:mat.props.vertexShader,fragmentShader:mat.props.fragmentShader,transparent:true,depthTest:true,depthWrite:false});
 return {initial,render,geom,attr,step:delta=>frame(null,delta)};
}
test('dry initial tree still declares one attached dynamic position buffer; no dry updates',()=>{
 const s=specimen(),g=s.initial.props.children[0],a=g.props.children[0];
 assert.equal(s.initial.type,'points');assert.equal(s.initial.props.visible,false);assert.equal(a.type,'bufferAttribute');assert.equal(a.props.attach,'attributes-position');assert.equal(s.attr.count,RAIN_CONFIG.count);assert.equal(s.attr.usage,THREE.DynamicDrawUsage);
 const copy=s.attr.array.slice(),version=s.attr.version;for(let i=0;i<10;i++)s.step(.016);assert.equal(s.attr.version,version);assert.deepEqual(s.attr.array,copy);
 s.geom.dispose();
});
test('actual component update callback reuses positions over repeated on/off cycles, keeps all particles in conservative bounds',()=>{
 const s=specimen(),array=s.attr.array,vec=new THREE.Vector3();let version=s.attr.version;
 for(let k=0;k<3;k++){
  const t=s.render(1);assert.equal(t.props.visible,true);assert.equal(t.props.children[0].props.children[0].props.args[0],array);
  const material=t.props.children[1].props.ref.current;assert.equal(material.depthTest,true);assert.equal(material.depthWrite,false);assert.equal(material.transparent,true);
  for(let i=0;i<100;i++){s.step(.1);version++;assert.equal(s.attr.version,version);}
  for(let i=0;i<s.attr.count;i++){vec.fromBufferAttribute(s.attr,i);assert.ok(s.geom.boundingBox.containsPoint(vec));assert.ok(s.geom.boundingSphere.containsPoint(vec));vec.y+=RAIN_CONFIG.velocityMax*.014;assert.ok(s.geom.boundingBox.containsPoint(vec));}
  const dry=s.render(0),copy=array.slice();assert.equal(dry.props.visible,false);s.step(.4);assert.equal(s.attr.version,version);assert.deepEqual(array,copy);
 }
 s.geom.dispose();
});

test('local seeded initial state and equal timesteps reproduce positions exactly',()=>{
 const a=specimen(),b=specimen();assert.deepEqual(a.attr.array,b.attr.array);
 a.render(1);b.render(1);for(let i=0;i<120;i++){a.step(.033);b.step(.033);}
 assert.deepEqual(a.attr.array,b.attr.array);a.geom.dispose();b.geom.dispose();
});

test('continuous overshoot preserves full-height occupancy during slow software frames',()=>{
 const s=specimen(),deltas=[.25,.4,.27,.5,.32];s.render(1);
 for(let step=0;step<100;step++){
  s.step(deltas[step%deltas.length]);
  const bins=Array(10).fill(0);
  for(let i=0;i<s.attr.count;i++){const y=s.attr.array[i*3+1];assert.ok(y>=-6&&y<=6);bins[Math.min(9,Math.floor((y+6)/1.2))]++;}
  assert.ok(bins.every(n=>n>=95&&n<=205),JSON.stringify(bins));
 }
 s.geom.dispose();
});
