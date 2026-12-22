export const NEBULA_DUST_DESKTOP = 5600;
export const NEBULA_DUST_MOBILE = 2100;
export const NEBULA_FIELD_SIZE = 48;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));

export function nebulaRandom(seed:number) {
  return () => {
    seed=(seed+0x6d2b79f5)>>>0;
    let h=Math.imul(seed^(seed>>>15),seed|1);
    h^=h+Math.imul(h^(h>>>7),h|61);
    return ((h^(h>>>14))>>>0)/4294967296;
  };
}

/** Small periodic, deterministic route-local 3-D atlas (432 KiB).
 * Both gas and dust sample it; no new dependency, GPU bake, or network.
 */
export function bakeNebulaAtlas(size=NEBULA_FIELD_SIZE,seed=0x9c417b2d) {
  const random=nebulaRandom(seed);
  const fields=[4,8,16,32].map(n=>Float32Array.from({length:n*n*n},random));
  const output=new Uint8Array(size*size*size*4);
  const sample=(field:Float32Array,n:number,x:number,y:number,z:number)=>{
    x*=n;y*=n;z*=n;
    const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),mask=n-1;
    const curve=(v:number)=>v*v*(3-2*v);
    const a=curve(x-xi),b=curve(y-yi),c=curve(z-zi);
    const i0=xi&mask,j0=yi&mask,k0=zi&mask;
    const i1=(xi+1)&mask,j1=(yi+1)&mask,k1=(zi+1)&mask;
    const j00=(k0*n+j0)*n,j10=(k0*n+j1)*n,j01=(k1*n+j0)*n,j11=(k1*n+j1)*n;
    return mix(mix(mix(field[j00+i0],field[j00+i1],a),mix(field[j10+i0],field[j10+i1],a),b),
      mix(mix(field[j01+i0],field[j01+i1],a),mix(field[j11+i0],field[j11+i1],a),b),c);
  };
  const byte=(v:number)=>Math.round(clamp(v,0,1)*255);
  for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size,v=(y+.5)/size,w=(z+.5)/size;
    const a=sample(fields[0],4,u,v,w),b=sample(fields[1],8,u,v,w);
    const c=sample(fields[2],16,u,v,w),d=sample(fields[3],32,u,v,w);
    const i=((z*size+y)*size+x)*4;
    output[i]=byte(.60*a+.26*b+.10*c+.04*d);
    output[i+1]=byte(.57*b+.31*c+.12*d);
    output[i+2]=byte(.58*c+.42*d);
    output[i+3]=byte(.65*a+.35*c);
  }
  return output;
}

/** Bounded budget; scales down with existing render-field feedback. */
export function nebulaBudget(compact:boolean,quality:number) {
  const q=clamp(Number.isFinite(quality)?quality:1,.56,1);
  return {steps:compact?14:(q<.80?18:26),
    particles:Math.round((compact?NEBULA_DUST_MOBILE:NEBULA_DUST_DESKTOP)*q)};
}
