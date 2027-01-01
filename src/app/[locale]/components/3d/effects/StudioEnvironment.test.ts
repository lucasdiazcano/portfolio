import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root='src/app/[locale]/components/3d/';
test('studio reflection restore is local, event-driven, and retains exact existing environment settings',()=>{
 const s=readFileSync(root+'effects/StudioEnvironment.tsx','utf8'),p=readFileSync(root+'ui/Scene3DContent.tsx','utf8');
 assert.match(s,/get\('studioEnvironment'\)!=='original'/);assert.match(s,/if\(!gl\.getContext\(\)\.isContextLost\(\)\)setGeneration\(n=>n\+1\)/);
 assert.match(s,/canvas.addEventListener\('webglcontextrestored',restored\)/);assert.match(s,/canvas.removeEventListener\('webglcontextrestored',restored\)/);
 assert.match(s,/<Environment frames=\{1\} resolution=\{128\} background=\{false\} environmentIntensity=\{intensity\}>/);
 assert.match(s,/if\(generation>0\)invalidate\(\)/);assert.match(s,/scene\.environment\.uuid/);assert.match(s,/<StudioCaptureChildren generation=\{generation\}>\{children\}<\/StudioCaptureChildren>/);assert.match(s,/Number.isSafeInteger\(generation\)/);assert.doesNotMatch(s,/key=\{generation\}/);assert.doesNotMatch(s,/useFrame\(|requestAnimationFrame\(|setInterval\(|gl\.render\(/);
 assert.equal((p.match(/<StudioEnvironment intensity=\{envIntensity\}>/g)||[]).length,1);assert.equal((p.match(/<Lightformer form="rect"/g)||[]).length,3);
 for(const source of ['intensity={2.8} position={[0, 5, 5]} scale={[7, 3, 1]}','intensity={1.5} position={[-5, 1, 3]} scale={[2, 6, 1]}','intensity={1.0} position={[5, 2, -4]} scale={[3, 5, 1]}'])assert.ok(p.includes(source));
 assert.match(p,/timeIndex === 3 \? 0\.43 : timeIndex === 0 \? 0\.75 : timeIndex === 2 \? 0\.65 : 1\.0/);
});
