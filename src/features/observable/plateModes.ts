/** Isotropic, simply-supported square Kirchhoff–Love thin plate, SI. */
export const PLATE={L:.2,h:.001,E:69e9,nu:.33,rho:2700,A:50e-6} as const;
export const PLATE_PAIRS=[[1,2],[2,3],[3,5],[4,7]] as const;
export type PlatePair=typeof PLATE_PAIRS[number];
export const PLATE_RIGIDITY=PLATE.E*PLATE.h**3/(12*(1-PLATE.nu**2));
export function plateOmega(pair:PlatePair){return Math.sqrt(PLATE_RIGIDITY/(PLATE.rho*PLATE.h))*(Math.PI/PLATE.L)**2*(pair[0]**2+pair[1]**2);}
export function plateEnergy(pair:PlatePair){const w=plateOmega(pair);return PLATE.rho*PLATE.h*w*w*PLATE.A**2*PLATE.L**2/8;}
/** Orthogonal pair mixed with a unit coefficient vector. Coordinates in meters;
 * returns dimensionless modal field and derivatives in m^-1 / m^-2. */
export function plateMode(pair:PlatePair,beta:number,x:number,y:number){
 const [m,n]=pair,k=Math.PI/PLATE.L,a=m*k,b=n*k,c=Math.cos(beta),s=Math.sin(beta),sx=Math.sin(a*x),sy=Math.sin(b*y),tx=Math.sin(b*x),ty=Math.sin(a*y),cx=Math.cos(a*x),cy=Math.cos(b*y),ux=Math.cos(b*x),uy=Math.cos(a*y),p=c*sx*sy,q=s*tx*ty;
 return {value:p+q,dx:c*a*cx*sy+s*b*ux*ty,dy:c*b*sx*cy+s*a*tx*uy,dxx:-a*a*p-b*b*q,dyy:-b*b*p-a*a*q,dxy:c*a*b*cx*cy+s*a*b*ux*uy};
}
export type PlatePose={pair:PlatePair;betaDeg:number;phaseDeg:number;amplification:1|25|50};
export type PlateVec=readonly[number,number,number];
export const normalize=(v:PlateVec):PlateVec=>{const l=Math.hypot(...v);return [v[0]/l,v[1]/l,v[2]/l]};
export const platePoint=(p:PlateVec,d:PlateVec,t:number):PlateVec=>[p[0]+d[0]*t,p[1]+d[1]*t,p[2]+d[2]*t];
/** Conservative |grad w · d_xy| ≤ amplitude * k (m+n)(|dx|+|dy|).
 * Ray monotonicity under the actual camera is checked before the bracketed Newton solve. */
export function plateRay(p:PlateVec,d:PlateVec,pose:PlatePose){
 const angle=pose.betaDeg*Math.PI/180,scale=PLATE.A*pose.amplification*Math.cos(pose.phaseDeg*Math.PI/180),[m,n]=pose.pair;
 const derivativeBound=Math.abs(scale)*(Math.PI/PLATE.L)*(m+n)*(Math.abs(d[0])+Math.abs(d[1]));
 if(!(d[2]<0&&Math.abs(d[2])>derivativeBound))throw new RangeError('Plate ray is not monotonic');
 const t0=-p[2]/d[2],delta=Math.SQRT2*Math.abs(scale)/Math.abs(d[2]),lo0=t0-delta,hi0=t0+delta;let lo=lo0,hi=hi0,t=t0;
 if(delta>1e-15){for(let i=0;i<7;i++){const q=platePoint(p,d,t),f=plateMode(pose.pair,angle,q[0],q[1]),res=q[2]-scale*f.value;if(Math.abs(res)<1e-10)break;if(res>0)lo=t;else hi=t;const der=d[2]-scale*(f.dx*d[0]+f.dy*d[1]),next=t-res/der;t=next>lo&&next<hi?next:(lo+hi)/2;}}
 const q=platePoint(p,d,t);if(q[0]<0||q[0]>PLATE.L||q[1]<0||q[1]>PLATE.L)return null;const f=plateMode(pose.pair,angle,q[0],q[1]);
 return {point:q,normal:normalize([-scale*f.dx,-scale*f.dy,1]),residual:q[2]-scale*f.value};
}
