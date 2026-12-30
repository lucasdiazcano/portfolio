/** Hydrostatic equilibrium in a rigid circular cylinder, SI except explicit display units. */
export const ROTATING_WATER={radius:.05,meanDepth:.015,wallHeight:.055,g:9.81,index:1.333} as const;
export const ROTATING_RPM=[0,100,146.524925,180,220] as const;
export type RotatingState=Readonly<{rpm:number;omega:number;A:number;B:number;dryRadius:number;rim:number;center:number;volume:number}>;
const {radius:R,meanDepth:H,g:G}=ROTATING_WATER;
export const ROTATING_CRITICAL=60/(2*Math.PI)*Math.sqrt(4*G*H/R**2);
export function rotatingState(rpm:number):RotatingState{
 if(!Number.isFinite(rpm)||rpm<0||rpm>220)throw new RangeError('RPM outside exhibit');
 const omega=rpm*2*Math.PI/60,A=omega*omega/(2*G),dryRadius=rpm>ROTATING_CRITICAL?Math.sqrt(Math.max(0,R*R-2*R*Math.sqrt(G*H)/omega)):0,B=dryRadius>0?-A*dryRadius**2:H-A*R*R/2;
 const rim=A*R*R+B,center=Math.max(0,B),volume=dryRadius?Math.PI*A*(R*R-dryRadius**2)**2/2:Math.PI*R*R*(B+A*R*R/2);
 return {rpm,omega,A,B,dryRadius,rim,center,volume};
}
export function waterHeight(q:RotatingState,r:number){return Math.max(0,q.A*r*r+q.B);}
export type Vec3=readonly [number,number,number];
const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const unit=(a:Vec3):Vec3=>{const l=Math.hypot(...a);return [a[0]/l,a[1]/l,a[2]/l]};
export const add=(a:Vec3,b:Vec3,t:number):Vec3=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
export function surfaceNormal(q:RotatingState,p:Vec3):Vec3{return unit([-2*q.A*p[0],-2*q.A*p[1],1]);}
/** First physically air-to-water crossing of the paraboloid above the bottom inside the cylinder. */
export function waterHit(q:RotatingState,p:Vec3,d:Vec3,maxDistance:number):number|null{
 const a=-q.A*(d[0]**2+d[1]**2),b=d[2]-2*q.A*(p[0]*d[0]+p[1]*d[1]),c=p[2]-q.A*(p[0]**2+p[1]**2)-q.B;
 let roots:number[];
 if(Math.abs(a)<1e-12)roots=Math.abs(b)<1e-12?[]:[-c/b];
 else{const disc=b*b-4*a*c;if(disc<0)return null;const k=-.5*(b+Math.sign(b||1)*Math.sqrt(disc));roots=k===0?[-b/(2*a)]:[k/a,c/k];}
 for(const t of roots.sort((x,y)=>x-y)){if(t<0||t>maxDistance)continue;const h=add(p,d,t);if(h[2]>1e-9&&Math.hypot(h[0],h[1])<=R+1e-10&&dot(d,surfaceNormal(q,h))<0)return t;}
 return null;
}
/** Air-to-water dielectric refraction, unpolarized reflected power, fixed lossless index. */
export function waterRefraction(d:Vec3,n:Vec3,index=ROTATING_WATER.index){
 const ci=Math.max(0,Math.min(1,-dot(d,n))),eta=1/index,ct=Math.sqrt(Math.max(0,1-eta*eta*(1-ci*ci))),rs=(ci-index*ct)/(ci+index*ct),rp=(index*ci-ct)/(index*ci+ct);
 return {direction:add([eta*d[0],eta*d[1],eta*d[2]],n,eta*ci-ct),reflectance:(rs*rs+rp*rp)/2,reflection:add(d,n,2*ci)};
}
