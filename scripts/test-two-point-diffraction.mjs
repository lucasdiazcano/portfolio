import {test} from 'node:test';
import assert from 'node:assert/strict';
import {J1_ZERO,SPARROW_RATIO,besselJ1,airyIntensity,pairIntensity,pairMetrics,rayleighRadius,radialTable,tableIntensity} from '../src/features/observable/twoPointDiffraction.ts';
test('Bessel integral and exact Airy/Rayleigh/Sparrow values against independent SciPy oracle',()=>{
 const oracle=[[0,0],[.1,.049937526036242],[1,.44005058574493355],[2,.5767248077568734],[5,-.3275791375914652],[10,.0434727461688616],[30,-.11875106261662294],[80,-.05605729667571255]];
 for(const [x,y] of oracle)assert(Math.abs(besselJ1(x)-y)<2e-12,`J1(${x})=${besselJ1(x)}`);
 assert(airyIntensity(J1_ZERO)<1e-28);assert.equal(airyIntensity(0),1);
 assert(Math.abs(rayleighRadius(587.6,45.25021054064726,3)-5.404971943625312)<1e-12);
 const r=1.351242985906328;
 assert.equal(pairIntensity(0,0,0,r),2);assert(Math.abs(pairMetrics(r,r).middle-.735031662423275)<2e-12);
 assert(Math.abs(pairMetrics(r,r).contrast-.264968337576725)<2e-10);
 assert(pairMetrics(.5*r,r).belowSparrow);assert(!pairMetrics(r,r).belowSparrow);
 assert(Math.abs(SPARROW_RATIO-.776566889)<1e-8);
 const h=1e-3*r;
 for(const d of [.75*r,.80*r]){const curvature=(pairIntensity(h,0,d,r)+pairIntensity(-h,0,d,r)-2*pairIntensity(0,0,d,r))/(h*h);assert.equal(curvature>0,d>.78*r)}
});
test('fixed display LUT matches analytic radial PSF and preserves symmetry',()=>{
 for(const r of [1.0809943887250626,5.404971943625312]){
 const table=radialTable(r);
 let error=0;
 for(let i=0;i<3000;i++){const x=21.7*(i+.3)/3000;error=Math.max(error,Math.abs(tableIntensity(table,x)-airyIntensity(J1_ZERO*x/r)))}
 assert(error<.00009,error);
 for(const d of [0,r,12])assert(Math.abs(pairIntensity(1,2,d,r)-pairIntensity(-1,-2,d,r))<1e-14);
 }
});
