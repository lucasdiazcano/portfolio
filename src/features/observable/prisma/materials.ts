import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalMaterial, RepeatWrapping, type MeshPhysicalMaterialParameters } from 'three';
export const PHASE_MATERIAL_NAMES = [
  'Optical crystal','Sapphire','Clear diamond','Dispersive glass','Brushed titanium','Polished steel',
  'Blue anodized aluminum','Metallized ceramic','Dark chrome','Black zirconia','Tungsten','Polished carbide',
  'Simulated mercury','Iridescent metal','Simulated gallium','Satin platinum','Carbon fiber','Photonic glass',
  'Optical thin-film','Layered dielectric',
] as const;
type Finish = MeshPhysicalMaterialParameters;
const glass: readonly Finish[]=[
  {color:'#dfedff',ior:1.48,thickness:.58,roughness:.075,attenuationColor:'#77a2e3',attenuationDistance:2.5,transmission:.94},
  {color:'#c4deff',ior:1.76,thickness:.81,roughness:.095,attenuationColor:'#2457b6',attenuationDistance:1.1,transmission:.91},
  {color:'#f2f8ff',ior:2.32,thickness:.39,roughness:.058,attenuationColor:'#cad9f7',attenuationDistance:6,transmission:.96},
  {color:'#e1ebff',ior:1.59,thickness:.73,roughness:.072,attenuationColor:'#96acff',attenuationDistance:3,transmission:.94,dispersion:.34},
];
const opaque:readonly Finish[]=[
  {color:'#86aada',ior:1.48,metalness:.54,roughness:.125,clearcoat:.92,clearcoatRoughness:.09},
  {color:'#164ca4',ior:1.76,metalness:.52,roughness:.13,clearcoat:.94,clearcoatRoughness:.09},
  {color:'#b8cff0',ior:2.32,metalness:.50,roughness:.08,clearcoat:.77,clearcoatRoughness:.085},
  {color:'#6e85bd',ior:1.59,metalness:.46,roughness:.135,clearcoat:.75,iridescence:.31,iridescenceThicknessRange:[185,275]},
  {color:'#8b9aac',metalness:.92,roughness:.32,anisotropy:.67,anisotropyRotation:1.57},
  {color:'#abb5c1',metalness:.99,roughness:.105,clearcoat:.32,clearcoatRoughness:.10},
  {color:'#3869bf',metalness:.78,roughness:.235,anisotropy:.27,clearcoat:.81,clearcoatRoughness:.18},
  {color:'#768da4',metalness:.44,roughness:.30,ior:1.57,clearcoat:.68,clearcoatRoughness:.21},
  {color:'#536384',metalness:.94,roughness:.24,clearcoat:.45,clearcoatRoughness:.17},
  {color:'#273651',metalness:.06,roughness:.277,ior:2.15,clearcoat:.58,clearcoatRoughness:.18},
  {color:'#5a6374',metalness:.97,roughness:.385,anisotropy:.28,anisotropyRotation:.3},
  {color:'#737c8a',metalness:.62,roughness:.185,ior:1.75,clearcoat:.62,clearcoatRoughness:.135},
  {color:'#c1d5e9',metalness:1,roughness:.073,clearcoat:.34,clearcoatRoughness:.078},
  {color:'#869bc0',metalness:.86,roughness:.172,iridescence:.74,iridescenceIOR:1.36,iridescenceThicknessRange:[175,290]},
  {color:'#8eaad4',metalness:.94,roughness:.126,clearcoat:.48,ior:1.61},
  {color:'#b3becb',metalness:.95,roughness:.35,anisotropy:.49,anisotropyRotation:1.13},
  {color:'#303d52',metalness:.16,roughness:.32,anisotropy:.36,clearcoat:.79,clearcoatRoughness:.155},
  {color:'#4478ce',metalness:.26,roughness:.195,ior:1.64,clearcoat:.87,iridescence:.56,iridescenceThicknessRange:[158,276],emissive:'#082751',emissiveIntensity:.13},
  {color:'#65759f',metalness:.32,roughness:.155,ior:1.61,iridescence:.72,iridescenceIOR:1.47,iridescenceThicknessRange:[228,335],clearcoat:.55},
  {color:'#5082c1',metalness:.17,roughness:.23,ior:1.54,clearcoat:.94,clearcoatRoughness:.125,iridescence:.24,iridescenceThicknessRange:[150,215]},
];
function weave(){
  const n=32, values=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=x/8,b=y/8,s=(Math.floor(a)+Math.floor(b))%2===0;
    const u=s?a:b,v=s?b:a;
    const value=Math.round(44+148*Math.pow(Math.sin(Math.PI*(u%1)),1.8)*(.76+.24*Math.sin(Math.PI*(v%1)))+Math.sin(u*12*Math.PI)*15);
    const i=(y*n+x)*4;
    values[i]=values[i+1]=values[i+2]=value;values[i+3]=255;
  }
  const t=new DataTexture(values,n,n);t.name='Procedural carbon weave';
  t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(3,3);t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}
export function createPhaseMaterial(i:number,role:number,transmit:boolean,hasUv=true){
  if(!opaque[i])i=0;
  let f= role===1?{color:i%3===1?'#7fa5ec':'#c0d4ed',metalness:.9,roughness:.16,clearcoat:.37}
    :role===2?{color:i%3?'#234c9b':'#20385c',ior:1.74,metalness:.62,roughness:.17,clearcoat:.82}
    :role===3?{color:'#87a9d8',metalness:.82,roughness:.20,clearcoat:.38,emissive:'#13305f',emissiveIntensity:.18}
    :(transmit && glass[i] ? glass[i] : opaque[i]);
  if(!hasUv && f.anisotropy)f={...f,anisotropy:0};
  if(role===0&&i===16&&hasUv){const map=weave();f={...f,bumpMap:map,roughnessMap:map,bumpScale:.014};}
  return new MeshPhysicalMaterial({name:PHASE_MATERIAL_NAMES[i],opacity:1,...f});
}
export function releasePhaseMaterial(m:MeshPhysicalMaterial){
  m.bumpMap?.dispose();
  m.dispose();
}
