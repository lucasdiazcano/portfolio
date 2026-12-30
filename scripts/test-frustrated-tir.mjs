import {registerHooks} from 'node:module';
import {test} from 'node:test';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,n){return n(s==='./sceneLinearLightMix'?s+'.ts':s,c)}});
const {FTIR,FTIR_WAVELENGTHS,FTIR_WIDTH:W,FTIR_HEIGHT:H,frustratedTir,opticalField,signedField,fieldColor,ftirRaster}=await import('../src/features/observable/frustratedTir.ts');
const close=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<=tol,`${a} != ${b}`);
const complexClose=(a,b,tol=1e-10)=>{close(a[0],b[0],tol);close(a[1],b[1],tol)};
test('exact TE/TM transmission, complex field, conserved power and boundary continuity',()=>{
 const oracle=[['s',100,.676437340118],['p',100,.842567142735],['s',500,.0256107999327],['p',500,.063044827427]];
 for(const [p,d,T]of oracle)close(frustratedTir(550,45,d,p).T,T);
 for(const [p,r,t,E,H,T] of [['s',[.553300407608,-.620873713770],[.414578708406,.369457690443],[.908798391307,-.116107984322],[.421879963403,.485094047045],.308374490491],['p',[-.130754049681,.670732530411],[.716593845032,.139694353510],[.732366456434,.374268237509],[1.80977289569,-.520236876812],.533021251140]]){
  const state=frustratedTir(550,45,200,p);complexClose(state.r,r);complexClose(state.t,t);complexClose(opticalField(state,100).E,E);complexClose(opticalField(state,100).H,H);close(state.T,T)
 }
 for(const p of ['s','p'])for(const lambda of FTIR_WAVELENGTHS)for(let theta=42;theta<=75;theta+=.5){
  let prev=1;
  for(let d=0;d<=800;d+=20){
   const s=frustratedTir(lambda,theta,d,p);close(s.T+s.R,1);assert(s.T<=prev+1e-14);prev=s.T;
   if(d===0){assert.equal(s.T,1);assert.equal(s.R,0)}
   for(const z of [-500,-.01,0,d/3,d*2/3,d,d+.01,1300]){
    const {E,H}=opticalField(s,z);close((E[0]*H[0]+E[1]*H[1])/s.Y,s.T,1e-10);
   }
   for(const z of [0,d]){
    const a=opticalField(s,z-1e-7),b=opticalField(s,z+1e-7);
    complexClose(a.E,b.E,1e-7);complexClose(a.H,b.H,1e-7)
   }
  }
 }
 close(FTIR.critical,41.8103148958);close(frustratedTir(550,45,200,'s').penetration,247.586986943,1e-9);
 for(const args of [[550,41,100,'s'],[550,76,100,'s'],[550,45,-5,'s'],[550,45,900,'s'],[500,45,100,'s'],[550,45,100,'z']])assert.throws(()=>frustratedTir(...args),RangeError)
});
test('full native field raster matches direct complex oracle and phase reversal',()=>{
 const out=new Uint8ClampedArray(W*H*4),inverse=new Uint8ClampedArray(out.length);
 for(const [p,d,lambda,angle] of [['s',0,550,45],['s',200,550,45],['p',100,450,42],['p',800,650,75]]){
  const state=frustratedTir(lambda,angle,d,p);ftirRaster(state,.3,out);ftirRaster(state,.3+Math.PI,inverse);
  let max=0,changed=0;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const z=FTIR.zMin+(FTIR.zMax-FTIR.zMin)*(i+.5)/W,x=FTIR.xHalf*(1-2*(j+.5)/H),v=signedField(state,z,x,.3),ref=fieldColor(v),neg=fieldColor(-v),k=(j*W+i)*4;
   for(let c=0;c<3;c++){const e=Math.abs(out[k+c]-ref[c]);max=Math.max(max,e,Math.abs(inverse[k+c]-neg[c]));if(e)changed++}
   assert.equal(out[k+3],255);
  }
  assert(max<=1,`palette error ${max}`);console.log({p,d,lambda,angle,max,changed})
 }
});
