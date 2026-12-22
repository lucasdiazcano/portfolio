import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import { OPTICS_FRESNEL } from '../../../src/features/observable/matter/optics/core/fresnel.glsl.ts';

// Use the same browser variables as the capture lab. Runs the shipped GLSL
// primitive, not a JavaScript reimplementation of its instruction sequence.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.OBS_BROWSER_BINARY,
  args: ['--no-sandbox','--no-zygote','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
});
const cases = [[0,1,1.5],[25,1,1.5],[55,1,1.5],[30,1.5,1],[45,1.5,1],[75,1.5,1],[25,1,1]];
try {
  const page = await browser.newPage();
  const pixels = await page.evaluate(({source,cases}) => {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const gl = c.getContext('webgl2', {antialias:false,premultipliedAlpha:false});
    if (!gl) throw Error('WebGL2 unavailable');
    const p = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, `#version 300 es
        void main() { vec2 xy=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
        gl_Position=vec4(xy*2.-1.,0.,1.); }`],
      [gl.FRAGMENT_SHADER, `#version 300 es
        precision highp float;
        uniform vec2 uInput;
        out vec4 pixel;
        ${source}
        void main() {
          float theta=uInput.x, eta=uInput.y;
          float f=hgFresnel(cos(theta),eta);
          vec3 d=refract(vec3(sin(theta),0.,-cos(theta)),vec3(0.,0.,1.),eta);
          pixel=vec4(f,abs(d.x),length(d)>.5?1.:0.,1.);
        }`],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.disable(gl.DITHER);
    const loc = gl.getUniformLocation(p, 'uInput');
    return cases.map(([deg,n1,n2]) => {
      gl.uniform2f(loc,deg*Math.PI/180,n1/n2);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const px = new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      if (gl.getError() !== gl.NO_ERROR) throw Error('readback failed');
      return Array.from(px, n => n/255);
    });
  }, {source:OPTICS_FRESNEL,cases});

  for (const [[deg,n1,n2],[r,sinT,visible]] of cases.map((c,i) => [c,pixels[i]])) {
    const i = deg*Math.PI/180;
    const s = n1/n2*Math.sin(i);
    const t = Math.asin(Math.min(1,s));
    // Angle-form Fresnel equations supply an independent numerical reference.
    const expected = s>1 ? 1 : n1===n2 ? 0 : deg===0 ? ((n1-n2)/(n1+n2))**2 :
      .5*((Math.sin(i-t)/Math.sin(i+t))**2+(Math.tan(i-t)/Math.tan(i+t))**2);
    assert.ok(Math.abs(r-expected)<1.1/255,`wrong reflectance at ${deg}° (${n1}→${n2}): ${r} vs ${expected}`);
    assert.equal(visible,s>1?0:1);
    assert.ok(Math.abs(sinT-(s>1?0:s))<1.1/255);
  }
  console.log(`${cases.length} GPU Fresnel, Snell and total-internal-reflection cases passed`);
} finally { await browser.close(); }
