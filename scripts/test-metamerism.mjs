import assert from 'node:assert/strict';
import {metamerReading,integrateXYZ,illuminantWhite,reflectances,wavelengthsNm,cssRGB,deltaE76,labFromXYZ,reference} from '../src/features/observable/metamerism.ts';
const close=(a,b,e=1e-10)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
const flatten=x=>x.flat(Infinity);
assert.equal(wavelengthsNm.length,471);
assert.equal(wavelengthsNm[0],360);assert.equal(wavelengthsNm.at(-1),830);
assert.ok(reflectances.every(r=>r.every(x=>x>=0&&x<=1)));
assert.ok(Math.max(...reflectances[0].map((x,i)=>Math.abs(x-reflectances[1][i])))>.7);
for(const id of ['D65','A']){
 const r=metamerReading(id),ref=reference[id];
 close(r.white[1],1);
 for(const [actual,expected] of [[r.xyz,ref.xyz],[r.labs,ref.lab],[r.rgb,ref.rgbLinear]])flatten(actual).forEach((v,i)=>close(v,flatten(expected)[i],1e-9));
 close(r.deltaE,ref.deltaE76,1e-9);
 const black=integrateXYZ(wavelengthsNm.map(()=>0),id);
 assert.deepEqual(black,[0,0,0]);
 const rgb=r.rgb.flat();assert.ok(rgb.every(x=>x>=0&&x<=1));
 assert.ok(r.rgb.every(x=>cssRGB(x).startsWith('rgb(')));
 assert.equal(deltaE76(labFromXYZ(r.white,r.white),[100,0,0]),0);
}
assert.ok(metamerReading('D65').deltaE<1e-9);
assert.ok(metamerReading('A').deltaE>35);
assert.throws(()=>integrateXYZ([1],'D65'));
assert.throws(()=>integrateXYZ(wavelengthsNm.map(()=>NaN),'A'));
assert.throws(()=>integrateXYZ(wavelengthsNm.map(()=>1.1),'A'));
console.log('PASS: all 471 spectral samples bounded; XYZ, Lab, adapted RGB agree with independent Python references under both illuminants; no gamut clipping in pair');
