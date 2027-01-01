import test from 'node:test';
import assert from 'node:assert/strict';
import {solveLeg,UPPER_LEG,LOWER_LEG} from './gait';

function oldSolve(x:number,y:number,z:number){
 const requested=Math.hypot(x,y,z);
 const distance=Math.max(.02,Math.min(UPPER_LEG+LOWER_LEG-.0001,requested));
 const dx=requested>0?x/requested:0,dy=requested>0?y/requested:-1,dz=requested>0?z/requested:0;
 let bx=-dz*dx,by=-dz*dy,bz=1-dz*dz;
 const bendLength=Math.hypot(bx,by,bz);
 if(bendLength<.0001){bx=0;by=1;bz=0;}else{bx/=bendLength;by/=bendLength;bz/=bendLength;}
 const along=(UPPER_LEG**2-LOWER_LEG**2+distance**2)/(2*distance);
 const bend=Math.sqrt(Math.max(0,UPPER_LEG**2-along**2));
 return {knee:[dx*along+bx*bend,dy*along+by*bend,dz*along+bz*bend],ankle:[dx*distance,dy*distance,dz*distance]};
}
test('metric IK defaults exactly reproduce existing avatar solve',()=>{
 for(let x=-.4;x<=.401;x+=.1)for(let y=-1;y<=.001;y+=.125)for(let z=-1;z<=1.001;z+=.125){
  assert.deepEqual(solveLeg(x,y,z),oldSolve(x,y,z));
 }
 assert.deepEqual(solveLeg(0,0,0),oldSolve(0,0,0));
});
test('calibrated measured bone lengths maintain both segment invariants',()=>{
 const cases=[[.46,.43],[.52,.34],[.37,.47]];
 for(const [upper,lower] of cases)for(let x=-.4;x<=.401;x+=.1)for(let y=-1;y<=.001;y+=.125)for(let z=-1;z<=1.001;z+=.125){
  const {knee,ankle}=solveLeg(x,y,z,upper,lower);
  assert.ok(Math.abs(Math.hypot(...knee)-upper)<1e-8);
  assert.ok(Math.abs(Math.hypot(...ankle.map((a,i)=>a-knee[i]))-lower)<1e-8);
  assert.ok(Math.hypot(...ankle)>=Math.abs(upper-lower));
  assert.ok(Math.hypot(...ankle)<=upper+lower);
 }
});
