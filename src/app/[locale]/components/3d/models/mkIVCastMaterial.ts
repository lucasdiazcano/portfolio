import {BufferAttribute, type BufferGeometry, type MeshStandardMaterial} from 'three';
import {wearExposure,WEAR_ATTRIBUTE} from './pipBoyGeometry';
import {withEnamelWear} from './pipBoyWear';
/** Add accepted enamel coverage only to cast part's exposed edges. Material tag
 * 0 is painted exterior; 1/2 are dark optical insert/inner lining or flange. */
export function castWearGeometry<T extends BufferGeometry>(g:T,kind:'cuff'|'shell'|'hood'|'bay'):T{const p=g.attributes.position,n=g.attributes.normal,tags=g.attributes.aMkIVSurface,out=new Float32Array(p.count);for(let i=0;i<p.count;i++){if(tags&&tags.getX(i)!==0)continue;let strength=.50;if(kind==='cuff')strength=Math.abs(p.getX(i))>1.84?.55:0;if(kind==='hood')strength=p.getZ(i)>.72?.52:.30;out[i]=wearExposure([n.getX(i),n.getY(i),n.getZ(i)],strength);}g.setAttribute(WEAR_ATTRIBUTE,new BufferAttribute(out,1));return g;}
/** Reuse the proven linear physically mixed paint/steel wear, add only restrained
 * footprint-filtered tool texture on cast tag0 (not liner, dark optical insert or glass). */
export function withMkIVCastMaterial(material:MeshStandardMaterial){withEnamelWear(material);const previous=material.onBeforeCompile;material.onBeforeCompile=(shader,renderer)=>{previous.call(material,shader,renderer);shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float aMkIVSurface; varying float vMkIVSurface;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMkIVSurface=aMkIVSurface;');shader.fragmentShader=shader.fragmentShader.replaceAll('p*7.4','p*11.2').replaceAll('footprint*7.4','footprint*11.2').replaceAll('p*34.','p*52.').replaceAll('footprint*34.','footprint*52.').replace('#include <common>','#include <common>\nvarying float vMkIVSurface;').replace('float pipCoverage=pipWearCoverage();',`vec3 castP=vPipWear.xyz; vec3 castFw=fwidth(castP);float castFoot=max(castFw.x,max(castFw.y,castFw.z));
 if(vMkIVSurface<.5){float castBroad=pipWearNoise(castP*4.8);float castFine=.5;float castFineFoot=castFoot*41.;if(castFineFoot<1.1)castFine=mix(pipWearNoise(castP*41.),.5,smoothstep(.35,1.1,castFineFoot));diffuseColor.rgb*=1.+(castBroad-.5)*.045+(castFine-.5)*.055;roughnessFactor=clamp(roughnessFactor+(castFine-.5)*.075,.25,.95);}
 else if(vMkIVSurface<1.5){roughnessFactor=.9;metalnessFactor=0.;}
 else {roughnessFactor=.52;metalnessFactor=.82;}
 float pipCoverage=pipWearCoverage();`);};material.customProgramCacheKey=()=> 'mkiv-cast-r182-v2';return material;}
