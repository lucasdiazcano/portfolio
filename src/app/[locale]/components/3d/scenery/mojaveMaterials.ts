// Local-space lighting and aerial perspective: no scene-wide light/fog changes.
import * as THREE from 'three';
import {SCENIC_LIGHT_DIRS,SHADOW_MAP_SIZE} from './mojaveLighting';
import {atmosphereGLSL} from './mojaveAtmosphere';
import {cloudVolumeGLSL,CLOUD_STEPS,CLOUD_MOBILE_STEPS,makeEmptyCloudVolumeTexture,type CloudVolumeBounds} from './mojaveCloudVolume';
const PRESETS=[
 {h:'#e2b99a',top:'#62829f',fog:'#bfab9a',sun:'#ffcca3',ambient:'#8d9ba8',gain:1.12,fill:.58,dir:SCENIC_LIGHT_DIRS[0]},
 {h:'#bfc9c7',top:'#326fa9',fog:'#9eacb8',sun:'#ffe1b5',ambient:'#9db6d5',gain:1.62,fill:.30,dir:SCENIC_LIGHT_DIRS[1]},
 {h:'#daa27f',top:'#64698f',fog:'#ba908e',sun:'#ffad76',ambient:'#8d93bc',gain:1.24,fill:.48,dir:SCENIC_LIGHT_DIRS[2]},
 {h:'#344551',top:'#0c1628',fog:'#303e4c',sun:'#adbded',ambient:'#7185ae',gain:.27,fill:.28,dir:SCENIC_LIGHT_DIRS[3]},
] as const;
export const getMojaveAtmosphereDayTop=()=>PRESETS[1].top;
const vertex=`
attribute float aMaterial;varying float vMaterial;varying vec3 vWorld;varying vec3 vN;varying vec3 vAlbedo;varying vec2 vRoad;
void main(){
 vec4 p=vec4(position,1.);vec3 n=normal;
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
 #endif
 vWorld=p.xyz;vN=normalize(n);vAlbedo=color;vRoad=uv;vMaterial=aMaterial;gl_Position=projectionMatrix*modelViewMatrix*p;
}
`;
const functions=`
float h2(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb2(vec2 p){return .57*noise2(p)+.28*noise2(p*2.09)+.15*noise2(p*4.25);}
`;
const surfaceFragment=`
varying float vMaterial;varying vec3 vWorld;varying vec3 vN;varying vec3 vAlbedo;varying vec2 vRoad;
uniform vec3 uEye,uFog,uSun,uAmbient,uSunDir;uniform float uGain,uFill,uRoad,uTerrain,uRain,uTime,uScanType;uniform sampler2D uSandMap,uRoadMap,uPlasterMap,uSandNormal,uRoadNormal,uRockMap,uDemNormal,uShadowMap,uShrubMap,uScanRockMap;
${functions}
${atmosphereGLSL}
vec3 mappedNormal(vec3 n,vec3 nm,float gain){
 vec3 t=normalize(vec3(1.,0.,0.)-n*n.x);vec3 bit=cross(n,t);
 nm=normalize(vec3(nm.xy*gain,max(.14,nm.z)));
 return normalize(t*nm.x+bit*nm.y+n*nm.z);
}
vec3 sandAlbedo(vec2 p,vec3 tint){
 vec3 tex=texture2D(uSandMap,vec2(p.x,-p.y)/2.48).rgb;
 float lum=dot(tex,vec3(.2126,.7152,.0722));
 tex=mix(tex,vec3(lum),.28);tex*=mix(vec3(1.),tint*2.4,.18);
 return tex;
}
vec3 terrainNormal(vec3 n,vec2 p){
 float d=-p.y;vec2 uv=vec2((p.x+145.)/290.,1.-(d-28.)/112.);
 vec3 realN=normalize(texture2D(uDemNormal,clamp(uv,0.,1.)).rgb*2.-1.);
 return normalize(mix(n,realN,smoothstep(42.,54.,d)));
}
vec3 terrainAlbedo(vec3 pos,vec3 n,vec3 tint){
 vec2 p=pos.xz;float d=-p.y,horizon=smoothstep(25.,52.,d);
 vec3 sand=sandAlbedo(p,tint),ridge=tint*.82;
 if(horizon>.001){
   vec3 w=pow(abs(n),vec3(4.));w/=max(dot(w,vec3(1.)),.001);
   vec3 r1=texture2D(uRockMap,pos.zy/3.).rgb,r2=texture2D(uRockMap,vec2(pos.x,-pos.z)/3.).rgb,r3=texture2D(uRockMap,pos.xy/3.).rgb;
   vec3 rock=r1*w.x+r2*w.y+r3*w.z;
   float rocky=smoothstep(.025,.38,1.-n.y);
   ridge=mix(ridge,rock*vec3(.76,.80,.86),.42+.50*rocky);
   ridge=mix(ridge,vec3(.19,.22,.27),smoothstep(48.,138.,d)*.47);
 }
 return mix(sand,ridge,horizon);
}
#ifdef MOJAVE_ROAD_DISTRESS
// Coverage of a metric crack interval over one projected pixel. Thin cracks
// conserve approximate coverage instead of expanding into thick black lines.
float crackCoverage(float signedDistance,float halfWidth){
 float aa=max(.5*fwidth(signedDistance),.001);
 return clamp((min(halfWidth,signedDistance+aa)-max(-halfWidth,signedDistance-aa))/(2.*aa),0.,1.);
}
float crackSegment(float x,float a,float b){
 return smoothstep(a,a+.12,x)*(1.-smoothstep(b-.12,b,x));
}
float roadCrack(vec2 uv){
 float x=uv.x,d=-uv.y;
 float a=crackCoverage(d-6.5-.075*sin(x*2.7)-.025*sin(x*8.2),.0065)*crackSegment(x,-2.5,.8);
 float b=crackCoverage(d-14.1-.105*sin(x*2.2+.9)-.037*sin(x*7.7),.0095)*crackSegment(x,-.55,2.75);
 float c=crackCoverage(d-23.3-.09*sin(x*3.5-1.1)-.035*sin(x*10.1),.0075)*crackSegment(x,-2.75,1.85);
 float e=crackCoverage(d-31.7-.06*sin(x*2.1+.3),.006)*crackSegment(x,-1.25,2.6);
 // Discontinuous longitudinal edge cracking near unsupported shoulders.
 float l=crackCoverage(x+2.68-.07*sin(d*1.8)-.025*sin(d*7.4),.008)*max(crackSegment(d,4.1,7.9),crackSegment(d,18.9,22.6));
 float r=crackCoverage(x-2.71+.083*sin(d*1.5+.5)+.031*sin(d*6.7),.007)*max(crackSegment(d,9.6,12.4),crackSegment(d,24.7,28.3));
 return max(max(max(a,b),max(c,e)),max(l,r));
}
#endif
float groundVisibility(vec2 p){
 vec2 uv=vec2((p.x+28.)/56.,(p.y+48.)/45.2);
 if(min(uv.x,uv.y)<=0.||max(uv.x,uv.y)>=1.)return 1.;
 vec4 v=texture2D(uShadowMap,uv);
 float g=uTime<.5?v.r:uTime<1.5?v.g:uTime<2.5?v.b:v.a;
 float edge=smoothstep(0.,.045,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
 return mix(1.,g,edge);
}
void main(){
 vec3 base=vAlbedo;vec3 n=normalize(gl_FrontFacing?vN:-vN);vec2 p=vWorld.xz;
 float sheetMetal=0.,sheetRough=.75;
 if(uScanType>.5){
  if(uScanType<1.5){vec4 leaf=texture2D(uShrubMap,vRoad);if(vMaterial>.5&&leaf.a<.45)discard;base=leaf.rgb*vec3(.93,.92,.84);}
  else base=texture2D(uScanRockMap,vRoad).rgb;
 }
 if(uTerrain>.5){
  float horizon=smoothstep(25.,52.,-p.y);n=terrainNormal(n,p);base=terrainAlbedo(vWorld,n,vAlbedo);
  if(horizon<.999){vec3 nm=texture2D(uSandNormal,vec2(p.x,-p.y)/2.48).xyz*2.-1.;n=mappedNormal(n,nm,(1.-horizon)*.65);}
 }
 if(uRoad>.5){
  vec3 asp=texture2D(uRoadMap,vec2(p.x,-p.y)/4.04).rgb;
  float wear=fb2(p*.39),edge=smoothstep(2.48,3.11,abs(vRoad.x)+(noise2(p*.85)-.5)*.28);
  #ifdef MOJAVE_ROAD_DISTRESS
  // Existing single road mesh is physically clipped at the authored broken
  // edge. Its scalar carries the actual remaining lateral clearance.
  edge=1.-smoothstep(.018,.095,vMaterial);
  #endif
  // Real photogrammetric aggregate and wear; no stylized giant Voronoi fissures.
  asp*=.78+.26*wear;
  float mark=(1.-smoothstep(.035,.064,abs(vRoad.x)))*smoothstep(.08,.14,fract(-vRoad.y/9.))*(1.-smoothstep(.52,.60,fract(-vRoad.y/9.)));
  base=mix(asp,vec3(.48,.40,.20),mark*.52*smoothstep(.36,.81,wear));float edgeLine=(1.-smoothstep(.025,.065,abs(abs(vRoad.x)-2.69)))*smoothstep(.44,.78,wear);base=mix(base,vec3(.43,.40,.33),edgeLine*.30);
  #ifdef MOJAVE_ROAD_DISTRESS
  float ravel=(1.-smoothstep(.075,.36,vMaterial))*(.30+.36*wear);
  vec3 aggregate=texture2D(uRockMap,vec2(p.x,-p.y)/3.).rgb;
  base=mix(base,aggregate*vec3(.94,.91,.85),ravel);
  base*=1.-roadCrack(vRoad)*.58;
  #endif
  float fade=max(edge,smoothstep(25.,36.,-p.y));base=mix(base,terrainAlbedo(vWorld,terrainNormal(n,p),vAlbedo),fade);
  vec3 an=texture2D(uRoadNormal,vec2(p.x,-p.y)/4.04).xyz*2.-1.,sn=texture2D(uSandNormal,vec2(p.x,-p.y)/2.48).xyz*2.-1.;
  n=mappedNormal(n,normalize(mix(an,sn,fade)),.70);
  base*=1.-uRain*.24;
 }
 if(uScanType<.5&&uRoad<.5&&uTerrain<.5){
  if(vMaterial>3.5){
   // Oxidation clusters follow the corrugated fold and gravity runoff, while
   // intact zinc/steel responds to the same real directional key as the world.
   vec2 m=vec2(vWorld.x,-vWorld.z);
   float oxide=smoothstep(.44,.76,.68*fb2(m*.77)+.32*noise2(vec2(m.x*3.3,m.y*.62)));
   base=mix(vec3(.35,.33,.29),vec3(.29,.135,.065),oxide);
   base*=mix(.91,1.08,noise2(m*4.));
   sheetMetal=mix(.72,.06,oxide);sheetRough=mix(.38,.84,oxide);
  }else if(vMaterial>2.5){
   // Exposed structural CMU: 40cm × 20cm staggered courses, ~12mm
   // mortar seam; analytic derivative coverage prevents distance alias.
   vec2 m=abs(n.z)>abs(n.x)?vec2(vWorld.x,vWorld.y):vec2(vWorld.z,vWorld.y);
   if(abs(n.y)>.5)m=vec2(vWorld.x,-vWorld.z);
   vec2 cell=vec2(m.x/.40,m.y/.20);
   cell.x+=.5*mod(floor(cell.y),2.);
   vec2 uv=fract(cell),dist=min(uv,1.-uv)*vec2(.40,.20);
   vec2 aa=max(fwidth(m)*.8,vec2(.001));
   float mortar=max(1.-smoothstep(.006-aa.x,.006+aa.x,dist.x),1.-smoothstep(.006-aa.y,.006+aa.y,dist.y));
   vec3 stone=texture2D(uPlasterMap,m/1.8).rgb;
   float lum=dot(stone,vec3(.2126,.7152,.0722));
   float block=mix(.84,1.13,h2(floor(cell)));
   vec3 masonry=vAlbedo*mix(.82,1.24,sqrt(max(lum,0.)))*block;
   base=mix(masonry,vec3(.24,.225,.195),mortar*.78);
   if(abs(n.y)>.5)base=masonry; // mortar courses are wall construction, not tiled slabs
  }else if(vMaterial>1.5){
   vec2 m=abs(n.y)>.5?vec2(vWorld.x,-vWorld.z):vec2(vWorld.x+vWorld.z*.71,vWorld.y);
   float oxidation=smoothstep(.33,.72,.78*fb2(m*1.7)+.22*noise2(m*14.));
   base=mix(vec3(.18,.17,.15),vec3(.29,.15,.075),oxidation);base*=.84+.30*noise2(m*7.);
  }else if(vMaterial>.5){
   vec2 wallUv=abs(n.z)>abs(n.x)?vec2(vWorld.x,vWorld.y):vec2(vWorld.z,vWorld.y);
   if(abs(n.y)>.5)wallUv=vec2(vWorld.x,-vWorld.z);
   wallUv/=1.8;
   vec3 plaster=texture2D(uPlasterMap,wallUv).rgb;
   base=plaster*mix(vec3(1.),vAlbedo*2.4,.24);
   // Darkening near actual base/jamb surfaces and roof underside (illustrative AO).
   base*=.74+.26*smoothstep(.12,.75,vWorld.y);
  }else{
   vec2 m=vec2(vWorld.x+vWorld.z*.37,vWorld.y+vWorld.z*.31);
   float coarse=fb2(m*3.2),band=noise2(m*12.);
   base*=.77+.29*coarse+.09*(band-.5);
  }
 }
 float ndl=max(dot(n,uSunDir),0.);if(uScanType>.5&&uScanType<1.5&&vMaterial>.5)ndl=max(ndl,.16*max(-dot(n,uSunDir),0.));
 if(uTerrain>.5||uRoad>.5){float direct=groundVisibility(p);ndl*=direct;base*=.92+.08*direct;}
 float hemisphere=.55+.45*max(n.y,0.);
 vec3 rgb=base*(uAmbient*uFill*hemisphere+uSun*uGain*ndl);
 if(sheetMetal>0.){
   // Energy-aware local GGX lobe for actual thin sheet, not a global light.
   vec3 view=normalize(uEye-vWorld),halfV=normalize(view+uSunDir);
   float nv=max(dot(n,view),.001),nh=max(dot(n,halfV),0.),vh=max(dot(view,halfV),0.);
   float alpha=sheetRough*sheetRough,a2=alpha*alpha,den=nh*nh*(a2-1.)+1.;
   float D=a2/max(3.14159265*den*den,.0001),k=(sheetRough+1.)*(sheetRough+1.)*.125;
   float G=(nv/(nv*(1.-k)+k))*(ndl/(ndl*(1.-k)+k));
   vec3 F0=mix(vec3(.04),base,sheetMetal),F=F0+(1.-F0)*pow(1.-vh,5.);
   vec3 spec=D*G*F/max(4.*nv*ndl,.0001);
   rgb=(base*(1.-sheetMetal)+F0*sheetMetal)*(uAmbient*uFill*hemisphere);
   rgb+=base*(1.-sheetMetal)*uSun*uGain*ndl;
   rgb+=uSun*uGain*ndl*spec*3.14159265;
 }

 float distance=length(vWorld-uEye);float haze=1.-exp(-max(0.,distance-14.)*(.0085+uRain*.006));haze*=.89;
 #ifdef MOJAVE_ATMOSPHERE
 vec3 artistHaze=mix(rgb,uFog,haze);
 if(uAtmosphereMode>.5&&uTime<2.5)rgb=mix(atmAerial(rgb,artistHaze,vWorld,uEye,uSunDir),artistHaze,clamp(uRain,0.,1.));
 else rgb=artistHaze;
 #else
 rgb=mix(rgb,uFog,haze);
 #endif
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
const skyVertex=`varying vec3 vRay;void main(){vRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`;
const skyFragment=`
varying vec3 vRay;uniform vec3 uHorizon,uTop,uSun,uSunDir;uniform float uNight,uRain;
#ifdef MOJAVE_ATMOSPHERE
uniform float uTime;
#endif
${functions}
${atmosphereGLSL}
${cloudVolumeGLSL}
void main(){vec3 d=normalize(vRay);float h=max(0.,d.y);vec3 rgb=mix(uHorizon,uTop,pow(smoothstep(-.03,.65,d.y),.64));float sd=max(0.,dot(d,uSunDir));
 float glow=pow(sd,24.)*.16+pow(sd,180.)*.12;float disc=smoothstep(.99972,.99991,sd);rgb+=uSun*(glow+disc*1.7)*(1.-uRain*.75)*(1.-uNight*.83);
 #ifdef MOJAVE_ATMOSPHERE
 // The omitted ground radiance would create an artificial dark below-horizon
 // strip. Retain original below and transition only across the shallow upper
 // horizon band; no hard replacement seam or per-time exposure changes.
 if(uAtmosphereMode>.5&&uTime<2.5&&d.y>0.)rgb=mix(rgb,atmSky(d,uSunDir,uTime),smoothstep(0.,.06,d.y)*(1.-clamp(uRain,0.,1.)));
 #endif
 // Distant atmospheric wisps and a faint irregular starfield; no image.
 vec2 uv=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));float clouds=fb2(vec2(uv.x*2.8,uv.y*11.)+vec2(1.3,2.7));
 float veil=smoothstep(.39,.70,clouds)*smoothstep(.02,.12,h)*(1.-smoothstep(.55,.85,h));
 vec3 cloudTone=mix(vec3(.35,.41,.48),vec3(.78,.77,.70),smoothstep(.41,.71,clouds));
 vec3 artistCloud=mix(rgb,cloudTone,veil*.42*(1.-uNight*.8));
 #if defined(MOJAVE_CLOUD_VOLUME) && defined(MOJAVE_ATMOSPHERE)
 if(uAtmosphereMode>.5&&uCloudMode>.5&&uTime<2.5&&uRain<1.&&d.y>0.)rgb=mix(artistCloud,cloudVolumeSky(d,uSunDir,rgb),1.-clamp(uRain,0.,1.));
 else rgb=artistCloud;
 #else
 rgb=artistCloud;
 #endif
 vec2 cell=uv*vec2(260.,210.);float starSeed=h2(floor(cell));float star=(1.-smoothstep(.05,.16,length(fract(cell)-.5)))*step(.994,starSeed)*smoothstep(.0,.2,h);
 rgb+=vec3(.65,.72,.94)*star*uNight*.85;rgb=mix(rgb,rgb*.53+vec3(.075,.08,.10),uRain*.43);
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function createMojaveMaterials(physicalAtmosphere=false,volumeClouds=false,roadDistress=false){
 volumeClouds=volumeClouds&&physicalAtmosphere;
 const color=(hex:string)=>({value:new THREE.Color(hex)}),dir={value:new THREE.Vector3()},eye={value:new THREE.Vector3()},rain={value:0};
 const blank=(normal:boolean)=>{const t=new THREE.DataTexture(new Uint8Array(normal?[128,128,255,255]:[128,128,128,255]),1,1);t.needsUpdate=true;return t;};
 const defaults=[blank(false),blank(false),blank(false),blank(true),blank(true),blank(false),blank(true),blank(false),blank(false),blank(false)];
 const tex={uSandMap:{value:defaults[0] as THREE.Texture},uRoadMap:{value:defaults[1] as THREE.Texture},uPlasterMap:{value:defaults[2] as THREE.Texture},uSandNormal:{value:defaults[3] as THREE.Texture},uRoadNormal:{value:defaults[4] as THREE.Texture},uRockMap:{value:defaults[5] as THREE.Texture},uDemNormal:{value:defaults[6] as THREE.Texture},uShadowMap:{value:defaults[7] as THREE.Texture},uShrubMap:{value:defaults[8] as THREE.Texture},uScanRockMap:{value:defaults[9] as THREE.Texture}};
 const common={...tex,uEye:eye,uFog:color(PRESETS[1].fog),uSun:color(PRESETS[1].sun),uAmbient:color(PRESETS[1].ambient),uSunDir:dir,uGain:{value:1},uFill:{value:1},uTime:{value:1},uRain:rain};
 const atmosphereDefault=physicalAtmosphere?new THREE.DataTexture(new Uint16Array([0,0,0,15360]),1,1,THREE.RGBAFormat,THREE.HalfFloatType):null;
 if(atmosphereDefault)atmosphereDefault.needsUpdate=true;
 const atmosphereUniforms:Record<string,THREE.IUniform>=atmosphereDefault?{uAtmosphereMap:{value:atmosphereDefault as THREE.Texture},uAtmosphereScale:{value:1},uAtmosphereMode:{value:0}}:{};

 const material=(road:number,terrain:number,doubleSide=false,scanType=0)=>new THREE.ShaderMaterial({side:doubleSide?THREE.DoubleSide:THREE.FrontSide,vertexShader:vertex,fragmentShader:surfaceFragment,vertexColors:true,defines:{...(physicalAtmosphere?{MOJAVE_ATMOSPHERE:1}:{}),...(roadDistress&&road?{MOJAVE_ROAD_DISTRESS:1}:{})},uniforms:{...common,...atmosphereUniforms,uRoad:{value:road},uTerrain:{value:terrain},uScanType:{value:scanType}}});
 const cloudDefault=volumeClouds?makeEmptyCloudVolumeTexture():null;
 const cloudUniforms:Record<string,THREE.IUniform>=cloudDefault?{uCloudVolume:{value:cloudDefault as THREE.Texture},uCloudEye:eye,uCloudSteps:{value:CLOUD_STEPS},uCloudMode:{value:0},uCloudMin0:{value:new THREE.Vector3()},uCloudMax0:{value:new THREE.Vector3()},uCloudMin1:{value:new THREE.Vector3()},uCloudMax1:{value:new THREE.Vector3()}}:{};
 const uSky={uHorizon:color(PRESETS[1].h),uTop:color(PRESETS[1].top),uSun:common.uSun,uSunDir:dir,uNight:{value:0},uRain:rain,uTime:common.uTime,...atmosphereUniforms,...cloudUniforms};
 const sky=new THREE.ShaderMaterial({vertexShader:skyVertex,fragmentShader:skyFragment,defines:physicalAtmosphere?{MOJAVE_ATMOSPHERE:1,...(volumeClouds?{MOJAVE_CLOUD_VOLUME:1}:{})}:{},uniforms:uSky,side:THREE.BackSide,depthWrite:false,depthTest:true,depthFunc:THREE.LessEqualDepth});
 const terrain=material(0,1),road=material(1,0),solid=material(0,0),vegetation=material(0,0,true),scanShrub=material(0,0,true,1),scanRock=material(0,0,false,2);
 function setTime(i:number){const p=PRESETS[Math.max(0,Math.min(3,i))];common.uFog.value.set(p.fog);common.uSun.value.set(p.sun);common.uAmbient.value.set(p.ambient);dir.value.set(p.dir[0],p.dir[1],p.dir[2]).normalize();common.uGain.value=p.gain;common.uFill.value=p.fill;common.uTime.value=i;uSky.uHorizon.value.set(p.h);uSky.uTop.value.set(p.top);uSky.uNight.value=i===3?1:0;}
 setTime(1);
 return {terrain,road,solid,vegetation,scanShrub,scanRock,sky,eye:eye.value,setAtmosphere(t:THREE.Texture,scale:number){if(atmosphereUniforms.uAtmosphereMap){atmosphereUniforms.uAtmosphereMap.value=t;atmosphereUniforms.uAtmosphereScale.value=scale;atmosphereUniforms.uAtmosphereMode.value=1;}},setRain(value:number){rain.value=value;},
  setCloudVolume(t:THREE.Texture,bounds:CloudVolumeBounds[]){if(cloudUniforms.uCloudVolume){cloudUniforms.uCloudVolume.value=t;cloudUniforms.uCloudMin0.value.set(...bounds[0].min);cloudUniforms.uCloudMax0.value.set(...bounds[0].max);cloudUniforms.uCloudMin1.value.set(...bounds[1].min);cloudUniforms.uCloudMax1.value.set(...bounds[1].max);cloudUniforms.uCloudMode.value=1;}},
  clearCloudVolume(){if(cloudUniforms.uCloudVolume){cloudUniforms.uCloudMode.value=0;cloudUniforms.uCloudVolume.value=cloudDefault;}},
  setCloudQuality(width:number){if(cloudUniforms.uCloudSteps)cloudUniforms.uCloudSteps.value=width<600?CLOUD_MOBILE_STEPS:CLOUD_STEPS;},
  setTextures(textures:THREE.Texture[]){tex.uSandMap.value=textures[0];tex.uRoadMap.value=textures[1];tex.uPlasterMap.value=textures[2];tex.uSandNormal.value=textures[3];tex.uRoadNormal.value=textures[4];tex.uRockMap.value=textures[5];tex.uDemNormal.value=textures[6];tex.uScanRockMap.value=textures[7];tex.uShadowMap.value=textures[8];tex.uShrubMap.value=textures[9];},setTime,
  dispose(){terrain.dispose();road.dispose();solid.dispose();vegetation.dispose();scanShrub.dispose();scanRock.dispose();sky.dispose();defaults.forEach(t=>t.dispose());atmosphereDefault?.dispose();cloudDefault?.dispose();}};
}

export const MOJAVE_TEXTURE_PATHS=['sand-albedo.webp','road-albedo.webp','plaster-albedo.webp','sand-normal.webp','road-normal.webp','rock-albedo.webp','providence-dem-normal.webp','scan-rock-albedo.webp'].map(file=>'/pipboy/mojave-materials/'+file);
/** Local files only; albedo decoded exactly once by Three's sRGB internal texture
 * format. Normal maps are non-color linear, OpenGL orientation. */
export function configureMojaveTexture(t:THREE.Texture,index:number,anisotropy:number){
 t.colorSpace=index<3||index===5||index===7?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=index>=6?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=Math.max(1,Math.min(4,anisotropy));t.needsUpdate=true;return t;
}

export const MOJAVE_SHADOW_PATH='/pipboy/mojave-materials/object-visibility-v10b.rgba';
export function mojaveShadowTexture(bytes:Uint8Array){
 if(bytes.length!==SHADOW_MAP_SIZE*SHADOW_MAP_SIZE*4)throw new Error('Invalid scenic visibility map');
 const t=new THREE.DataTexture(bytes,SHADOW_MAP_SIZE,SHADOW_MAP_SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
 t.colorSpace=THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}

export const MOJAVE_SHRUB_PATH='/pipboy/mojave-materials/shrub-atlas-mips.rgba';
export function mojaveShrubTexture(bytes:Uint8Array){
 const mips:Array<{data:Uint8Array;width:number;height:number}>=[];let offset=0;
 for(let size=512;size>=1;size/=2){const count=size*size*4;mips.push({data:bytes.subarray(offset,offset+count),width:size,height:size});offset+=count;}
 if(offset!==bytes.length)throw new Error('Invalid coverage-preserving shrub atlas');
 const t=new THREE.DataTexture(mips[0].data,512,512,THREE.RGBAFormat,THREE.UnsignedByteType);
 t.mipmaps=mips;t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
