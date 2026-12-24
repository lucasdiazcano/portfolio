import assert from 'node:assert/strict';
import {test} from 'node:test';
import {lensBench,lensControls,lensSurfaces,traceBenchRay,benchMetrics} from '../src/features/observable/lensBench.ts';
test('sphere surfaces satisfy exact sag and positive thickness',()=>{
 for(let h=0;h<=15;h+=.1){const [x,z]=lensSurfaces(h);assert.ok(Math.abs((x-45)**2+h*h-45**2)<1e-8);assert.ok(Math.abs((z+35)**2+h*h-45**2)<1e-8);assert.ok(z>x)}
});
test('Snell tangential invariant at both boundaries, upper and lower rays',()=>{
 const unit=([x,y])=>{const l=Math.hypot(x,y);return [x/l,y/l]};
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
 for(let h=-15;h<=15;h+=.3){const r=traceBenchRay(h,48),a=[1,0],b=unit([r.exit[0]-r.entry[0],r.exit[1]-r.entry[1]]),c=unit([r.end[0]-r.exit[0],r.end[1]-r.exit[1]]);const n1=[(r.entry[0]-45)/45,r.entry[1]/45],n2=[(r.exit[0]+35)/45,r.exit[1]/45];assert.ok(Math.abs(cross(a,n1)-lensBench.index*cross(b,n1))<1e-9);assert.ok(Math.abs(lensBench.index*cross(b,n2)-cross(c,n2))<1e-9)}
});
test('paraxial back focal distance independently matches thick optical transfer',()=>{
 const {radius:R,index:n,thickness:t}=lensBench;
 const phi=(n-1)/R, A=1-t/n*phi,C=-phi*(2-t/n*phi),back=-A/C;
 assert.ok(Math.abs(traceBenchRay(.001,48).axisFocus-back)<1e-6);
});
test('best plane is true least squares; smaller stop reduces spherical aberration',()=>{
 for(const a of [3,6,12,15]){const v=benchMetrics(a,48);const b=benchMetrics(a,v.best);assert.ok(b.rms<benchMetrics(a,v.best-.1).rms);assert.ok(b.rms<benchMetrics(a,v.best+.1).rms);assert.ok(v.marginal<v.paraxial);assert.ok(v.spots.length===48)}
 assert.ok(benchMetrics(3,benchMetrics(3,48).best).rms < .02*benchMetrics(15,benchMetrics(15,48).best).rms);
});
test('sensor points agree with meridional ray radius, invalid controls fail closed',()=>{
 const v=benchMetrics(12,48);for(let i=0;i<v.rays.length;i++)assert.ok(Math.abs(Math.hypot(v.spots[i].y,v.spots[i].z)-Math.abs(v.rays[i].end[1]))<1e-10);
 assert.throws(()=>lensControls(NaN,48));assert.throws(()=>traceBenchRay(16,48));assert.throws(()=>traceBenchRay(1,Infinity));
 assert.deepEqual(lensControls(100,0),{aperture:15,sensor:30});
});
