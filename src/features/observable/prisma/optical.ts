import { BufferGeometry, Float32BufferAttribute, LatheGeometry, Vector2 } from 'three';

/** A closed, internally open optical frame. Its outer and inner outlines
 * form independent superellipses; a rounded cross section gives real bevels.
 * Angles live around z so the diamond window faces the viewer. */
export function opticalPortal(width: number, height: number, window: number, depth: number, roll: number, yaw: number, q: number, exponent = 1.78) {
  const around = q ? 136 : 82;
  const bevel = q ? 18 : 12;
  const xyz: number[] = [], uv: number[] = [], idx: number[] = [];
  const pow = (x: number, e: number) => Math.sign(x) * Math.pow(Math.abs(x), e);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let a = 0; a <= around; a++) {
    const u = a / around * Math.PI * 2;
    const x = width * pow(Math.cos(u), exponent);
    const y = height * pow(Math.sin(u), exponent);
    const axis = Math.abs(Math.sin(u));
    for (let b = 0; b <= bevel; b++) {
      const v = b / bevel * Math.PI * 2;
      const radial = (1+window+(1-window)*Math.cos(v))*.5;
      const xx = x * radial;
      const yy = y * radial;
      const zz = depth * (.28+.72*(1-axis * axis)) * Math.sin(v)
        + .055*Math.sin(u*2)*radial;
      const x2 = xx*cr-yy*sr, y2=xx*sr+yy*cr;
      xyz.push(x2*cy+zz*sy,y2,zz*cy-x2*sy);
      uv.push(a/around,b/bevel);
      const k=a*(bevel+1)+b;
      if (a<around && b<bevel) idx.push(k,k+bevel+1,k+1,k+bevel+1,k+bevel+2,k+1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const normal=g.getAttribute('normal');
  // Average only the duplicated UV seams so a moving reflection has no join.
  const weld=(a:number,b:number)=>{
    const x=normal.getX(a)+normal.getX(b),y=normal.getY(a)+normal.getY(b),z=normal.getZ(a)+normal.getZ(b);
    const l=Math.hypot(x,y,z)||1;
    normal.setXYZ(a,x/l,y/l,z/l); normal.setXYZ(b,x/l,y/l,z/l);
  };
  for (let b=0;b<=bevel;b++) weld(b,around*(bevel+1)+b);
  for (let a=0;a<=around;a++) weld(a*(bevel+1),a*(bevel+1)+bevel);
  return g;
}

export function optical(index: number, q: number): BufferGeometry[] {
  switch(index){
    case 0: { // A tall lens cathedral with discrete clear-air gaps.
      const front=opticalPortal(.74,1.36,.72,.16,0,0,q);
      front.translate(0,0,.20);
      const back=opticalPortal(.67,1.27,.76,.085,0,0,q);
      back.translate(0,0,-.22);
      const frame=opticalPortal(.53,1.03,.76,.075,0,.19,q,1.58);
      return [front,back,frame];
    }
    case 1: {
      const mouth=opticalPortal(.82,1.36,.54,.21,0,0,q,1.65);
      const second=opticalPortal(.59,1.15,.73,.08,.17,.49,q,1.71);
      const third=opticalPortal(.46,.85,.78,.073,-.18,-.45,q,1);
      return [mouth, second, third];
    }
    case 2: { // Separate optical planes with an asymmetric split and a clear center.
      const outer=opticalPortal(.70,1.38,.83,.10,0,.24,q,1.96);
      const inner=opticalPortal(.54,1.26,.78,.086,.055,-.39,q,1.90);
      inner.translate(-.075,.012,-.13);
      const sliver=opticalPortal(.38,1.19,.87,.052,-.075,.77,q,1.86);
      sliver.translate(.11,-.02,.175);
      return [outer,inner,sliver];
    }
    default: {
      const rings:BufferGeometry[]=[];
      for(let i=0;i<4;i++){
        const f=opticalPortal(.62-.07*i,1.29-.145*i,.82,.084,.12*(i-1.5),.301*(i-1.5),q,1.47+i*.12);
        f.translate(0,0,-.27+i*.18);
        rings.push(f);
      }
      return rings;
    }
  }
}

export function spindleGeometry(q: number) {
  const points = [[0,-1.26],[.028,-1.16],[.044,-.80],[.063,-.37],
    [.104,-.21],[.15,-.12],[.167,-.06],[.167,.065],[.15,.12],[.104,.21],
    [.065,.37],[.045,.80],[.028,1.16],[0,1.26]].map(([x,y])=>new Vector2(x,y));
  return new LatheGeometry(points,q ? 44 : 24);
}
