import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(s==='./sceneLinearLightMix'?s+'.ts':s,c)}});
const {FTIR,FTIR_WIDTH:W,FTIR_HEIGHT:H,frustratedTir,signedField,fieldColor,ftirRaster}=await import('../src/features/observable/frustratedTir.ts');
const p=new Uint8ClampedArray(W*H*4),q=new Uint8ClampedArray(p.length),state=frustratedTir(550,45,200,'s');
function direct(){for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const v=signedField(state,FTIR.zMin+(FTIR.zMax-FTIR.zMin)*(i+.5)/W,FTIR.xHalf*(1-2*(j+.5)/H),.3),a=fieldColor(v),k=(j*W+i)*4;
 p[k]=a[0];p[k+1]=a[1];p[k+2]=a[2];p[k+3]=255
}}
function separable(){ftirRaster(state,.3,q)}
for(let i=0;i<4;i++){direct();separable()}
const t1=[],t2=[];
for(let n=0;n<30;n++)for(const [f,arr] of n%2?[[direct,t1],[separable,t2]]:[[separable,t2],[direct,t1]]){const t=performance.now();f();arr.push(performance.now()-t)}
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
let max=0,changed=0;for(let i=0;i<p.length;i++){const d=Math.abs(p[i]-q[i]);if(d)changed++;max=Math.max(max,d)}
console.log(JSON.stringify({directMedianMs:median(t1),separableMedianMs:median(t2),speedup:median(t1)/median(t2),max,changed,channels:p.length}));
