import { CircleGeometry, Group, Mesh } from 'three';
import { createVeilAppearance } from './veilAppearance';
import { VEIL_POOL_Y } from './veilMotion';
import { createVeilSurface } from './veilSurface';

export function createPigmentVeil() {
  const root=new Group();
  root.name='Matter / advected pigment films';
  root.visible=false;
  const appearance=createVeilAppearance();
  const surface=[null,null] as (ReturnType<typeof createVeilSurface>|null)[];
  const poolGeometry=new CircleGeometry(1,64);
  const pool=new Mesh(poolGeometry,appearance.pool);
  pool.name='Magenta source pool';
  pool.position.set(0,VEIL_POOL_Y-.006,0);
  pool.rotation.x=-Math.PI*.5;
  pool.scale.set(1.04,.62,1);
  pool.renderOrder=13;
  root.add(pool);
  let films:Mesh|null=null,disposed=false;
  return {
    root,
    update(time:number,amount:number,quality:0|1){
      if(disposed)return;
      root.visible=amount>.002;
      if(!root.visible)return;
      const field=surface[quality]??(surface[quality]=createVeilSurface(quality));
      if(!films){
        films=new Mesh(field.geometry,appearance.surface);
        films.name='Travelling violet streak sheets and caps';
        films.frustumCulled=false;
        films.renderOrder=14;
        root.add(films);
      }
      if(films.geometry!==field.geometry)films.geometry=field.geometry;
      field.update(time);
      appearance.update(time,amount,quality);
    },
    dispose(){
      if(disposed)return;
      disposed=true;root.visible=false;root.clear();
      for(const field of surface)field?.dispose();
      appearance.dispose();poolGeometry.dispose();films=null;
    },
  };
}
