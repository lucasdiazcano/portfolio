
/** A deterministic 3D streakline witness, not a Navier–Stokes solve.
 * Independent jets emit massless Lagrangian samples from a fixed pool.
 * The samples are advanced by a prescribed 3D updraft and tilted swirl
 * (midpoint RK2); age-dependent optical weights are not conservative mass.
 * Vortex/curl approximation reference: Brochu & Bridson, Animating Smoke
 * as a Surface, https://www.cs.ubc.ca/~rbridson/docs/brochu-sca09-smoke.pdf
 */
export const VEIL_POOL_Y = -.66;

export type VeilJet = {
  x: number;
  z: number;
  /** Nominal world-space y coordinate of the uppermost row. */
  height: number;
  phase: number;
  twist: number;
};

export function createVeilMotion(jets: readonly VeilJet[], rows: number): {
  /** Borrowed result buffer, updated in place on the next sample. */
  sample(time: number): Float32Array;
  dispose(): void;
} {
  if (!Number.isInteger(rows) || rows < 2 || rows > 96 || jets.length > 64) {
    throw new RangeError('Too many samples for violet streaklines');
  }
  const prepared = jets.map((j, i) => {
    if (![j.x,j.z,j.height,j.phase,j.twist].every(Number.isFinite)) throw new RangeError('Nonfinite jet');
    const x = Math.max(-.92, Math.min(.92,j.x)), z = Math.max(-.66, Math.min(.66,j.z));
    const span = Math.max(.10, Math.min(1.53,j.height - VEIL_POOL_Y));
    const p = j.phase, t = Math.max(-2, Math.min(2,j.twist));
    return {
      x,z,span,p,t,
      life: 2.55 + .53 * Math.sin(p * .67 + i * .36),
      hz: .85 + .36 * Math.sin(p + 1.5 * i) + .12*Math.abs(t),
      bendX: Math.sin(p * .83 + i * .59), bendZ: Math.cos(p * .81 - i * .52),
      ringX: Math.cos(p * 1.13), ringZ: Math.sin(p * 1.17),
      hand: Math.sin(p + i * 1.71) < 0 ? -1 : 1,
    };
  });
  type Jet = (typeof prepared)[number];
  const poseHz = 16;
  let A = new Float32Array(jets.length * rows * 4), B = A.slice(), C = A.slice();
  let aTick = -1, bTick = -1;
  let done = false;
  const vel = new Float64Array(3);
  const smooth = (n: number) => {
    const t = Math.max(0, Math.min(1,n));
    return t*t*(3-2*t);
  };
  const bound = (v: number,p: number,b: number) => v*p<=0 ? v : v*smooth((b-Math.abs(p))/.20);
  function flow(j: Jet, x: number, y: number, z: number, time: number) {
    const u = (y-VEIL_POOL_Y)/j.span;
    const skirt = smooth((u-.045)/.27), cap = smooth((u-.42)/.49);
    const a=time*j.hz+j.p, b=time*(j.hz*1.57)+j.p*1.33;
    const cx=j.x+.19*Math.sin(a)*skirt, cz=j.z+.14*Math.cos(b*.81)*skirt;
    const rx=x-cx, rz=z-cz;
    const ringLevel=.57+.15*Math.sin(a*.82 + .57);
    const ry=u-ringLevel;
    const ring=1/(1+3.8*(rx*rx+rz*rz)+5.8*ry*ry);
    const rot=j.hand*(.47+.33*Math.sin(b)+.13*j.t)*ring;
    const roll=.48*ring*skirt*(.63+.37*Math.sin(a+u*3.16));
    const lift=j.span/j.life * (1.03+.14*Math.sin(a-.6)+.075*Math.sin(b+u*3)) * (1-.22*cap);
    // Flow rotates around slanted axes and cap entrainment bends the jets
    // independently. The boundary taper only controls these massless tracers.
    const shearX=(.24*Math.sin(a+.3)+.085*j.bendX)*skirt;
    const shearZ=(.18*Math.cos(b+.37)+.07*j.bendZ)*skirt;
    const vx=shearX - rot*rz + roll*j.ringZ*ry + .080*cap*j.bendX;
    const vz=shearZ + rot*rx - roll*j.ringX*ry + .066*cap*j.bendZ;
    const vy=lift + roll*(rx*j.ringZ-rz*j.ringX)*j.span*.34;
    vel[0]=bound(vx,x,.94);vel[1]=Math.max(.035*lift,vy);vel[2]=bound(vz,z,.69);
  }
  function pose(at: number, out: Float32Array) {
    for(let k=0; k<prepared.length; k++){
      const j=prepared[k];
      for(let r=0;r<rows;r++){
        const u=r/(rows-1), idx=4*(k*rows+r);
        const age=u*j.life, emitted=at-age;
        let x=j.x,y=VEIL_POOL_Y,z=j.z;
        if(r>0){
          const count=Math.ceil(age/.142);
          const dt=age/count;
          for(let i=0;i<count;i++){
            const time=emitted+i*dt;
            flow(j,x,y,z,time);
            flow(j,x+.5*dt*vel[0],y+.5*dt*vel[1],z+.5*dt*vel[2],time+.5*dt);
            x+=dt*vel[0];y+=dt*vel[1];z+=dt*vel[2];
          }
        }
        const feed=.58+.28*Math.sin(emitted*j.hz*1.7 + j.p*1.45)+.11*Math.sin(emitted*3.3+j.p*2);
        // Optical weighting only: both staggered injection and transport alter
        // silhouette while the root remains in contact with the bath.
        const thick=Math.min(1,Math.max(.04,.24 + .67*feed + .12*Math.sin(5.8*u-j.p+at*.88)));
        out[idx]=x;out[idx+1]=y;out[idx+2]=z;out[idx+3]=thick;
      }
    }
  }
  return {
    sample(time) {
      if(done) throw new Error('Violet transport is disposed');
      if(!Number.isFinite(time)) throw new RangeError('Nonfinite streakline time');
      const t=Math.max(0,time)*poseHz;
      const lo=Math.floor(t), hi=lo+1, mix=t-lo;
      if(lo===bTick){const old=A;A=B;B=old;aTick=bTick;bTick=-1;}
      if(lo!==aTick){pose(lo/poseHz,A);aTick=lo;}
      if(hi!==bTick){pose(hi/poseHz,B);bTick=hi;}
      for(let i=0;i<C.length;i++)C[i]=A[i]+(B[i]-A[i])*mix;
      return C;
    },
    dispose(){
      A=new Float32Array(0);B=A;C=A;done=true;
    },
  };
}
