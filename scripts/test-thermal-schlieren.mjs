import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {SCHLIEREN,DEFAULT,thermalPoint,detector,projectKnife,srgb,witness,schlierenRaster} from '../src/features/observable/thermalSchlieren.ts';
const near=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b}`);
test('finite LOS Gaussian exact oracle, directions and fixed intensity controls',()=>{
 const p=thermalPoint(SCHLIEREN.sx,0,20);near(p.ax*1e6,36.72248325198735,1e-10);near(p.ay,0);
 near(thermalPoint(0,SCHLIEREN.sy,20).ay*1e6,19.095691291033422,1e-10);
 near(thermalPoint(0,0,20).temperature,40);near(thermalPoint(0,0,20).ax,0);
 near(witness(20,50,.5,'x').plus,.8672248325198735);near(witness(20,50,.5,'x').minus,.13277516748012652);
 near(witness(20,50,.5,'minus-x').plus,.13277516748012652);near(witness(-10,50,.5,'x').plus,.29693368125799335);
 assert.equal(witness(30,50,.5,'x').plus,1);assert.equal(witness(30,50,.5,'x').minus,0);
 near(witness(20,100,.5,'x').plus,.6836124162599368);near(srgb(.5),.7353569830524495);
 for(const cut of [.25,.5,.75])for(const slit of [50,100,200]){
  near(witness(0,slit,cut,'x').plus,1-cut);
  assert.equal(witness(20,slit,cut,'open').plus,1);near(witness(20,slit,cut,'open').alpha,p.ax);
  for(let i=0;i<=100;i++){const a=(i-50)*1e-6;near(detector(a,slit,cut,'x')+detector(-a,slit,1-cut,'minus-x'),1)}
 }
 assert.throws(()=>thermalPoint(0,0,31),RangeError);assert.throws(()=>thermalPoint(0,0,NaN),RangeError);
});
test('independent finite optical path quadrature and thermodynamic invariants',()=>{
 const {T0,P,R,K,sx,sy,sz,length,J}=SCHLIEREN;
 const N=32000,h=length/N;let sum=0;
 for(let i=0;i<N;i++){const z=-length/2+(i+.5)*h;sum+=Math.exp(-z*z/(2*sz*sz))*h}
 near(sum,J,3e-12);
 const rho=P/(R*T0),n=1+K*rho;
 for(const d of [-10,0,10,20,30])for(const [x,y] of [[0,0],[sx,0],[0,sy],[-sx*.3,sy*.8],[.04,-.02]]){
  const G=Math.exp(-.5*((x/sx)**2+(y/sy)**2)),a=d/(T0+d),q=K*rho*a*G*sum/n;
  const p=thermalPoint(x,y,d);near(p.ax,q*x/sx**2,1e-13);near(p.ay,q*y/sy**2,1e-13);
  near((rho*(1-a*G))*R*(p.temperature+273.15),P,1e-9);
  near(thermalPoint(-x,y,d).ax,-p.ax);near(thermalPoint(x,-y,d).ay,-p.ay);
 }
});
test('optimized actual raster equals direct oracle and no-gradient/open uniform',()=>{
 const n=SCHLIEREN.size;let worst=0;
 for(const kind of ['optical','thermal'])for(const d of [-10,0,10,20,30])for(const knife of ['x','minus-x','y','minus-y','open']){
  const a=schlierenRaster(kind,d,50,.5,knife),b=schlierenRaster(kind,d,50,.5,knife,undefined,true);assert.equal(a.length,n*n*4);
  for(let i=0;i<a.length;i++)worst=Math.max(worst,Math.abs(a[i]-b[i]));
 }
 assert(worst<=1);console.log('maximum optimized/direct display code',worst);
 const a=schlierenRaster('optical',0,50,.5,'x'),b=schlierenRaster('optical',20,50,.5,'open');
 for(let i=0;i<a.length;i++)assert.equal(a[i],i%4===3?255:188);
 assert(b.every(x=>x===255));
 const h=schlierenRaster('optical',20,50,.5,'x'),r=schlierenRaster('optical',20,50,.5,'minus-x');
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)assert.equal(h[4*(j*n+i)],r[4*(j*n+n-1-i)]);
 near(projectKnife(0,1,'minus-y'),-1);
});
test('static no-JS PNG exact pixels from same kernel',()=>{
 const n=SCHLIEREN.size;
 for(const kind of ['thermal','optical']){
  const png=readFileSync(new URL('../public/observable/schlieren/'+kind+'.png',import.meta.url));
  assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n);assert.equal(png[24],8);assert.equal(png[25],2);
  const len=png.readUInt32BE(33);assert.equal(png.toString('ascii',37,41),'IDAT');
  const raw=inflateSync(png.subarray(41,41+len)),rgba=schlierenRaster(kind,DEFAULT.delta,DEFAULT.slit,DEFAULT.cut,DEFAULT.knife);
  for(let y=0;y<n;y++){assert.equal(raw[y*(3*n+1)],0);for(let x=0;x<n;x++)for(let c=0;c<3;c++)assert.equal(raw[y*(3*n+1)+1+3*x+c],rgba[(y*n+x)*4+c])}
 }
});
test('isolated warm raster timings, not a frame-rate promise',()=>{
 const bytes=new Uint8ClampedArray(SCHLIEREN.size**2*4);for(let i=0;i<5;i++){schlierenRaster('optical',20,50,.5,'x',bytes);schlierenRaster('optical',20,50,.5,'x',bytes,true)}
 const times=[[],[]];for(let i=0;i<18;i++)for(const ref of [false,true]){const t=performance.now();schlierenRaster('optical',i-5,50,.5,'x',bytes,ref);times[+ref].push(performance.now()-t)}
 const med=a=>a.sort((x,y)=>x-y)[a.length>>1];console.log('median warm CPU raster ms',times.map(med));
});
